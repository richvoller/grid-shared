import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { computeScanVisibility } from '@/lib/utils/visibility';
import dns from 'node:dns';

// Fix for Node.js 18+ undici fetch IPv6 timeout issues with Supabase
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

export async function GET() {
  try {
    let grids;
    let error;
    let retries = 3;

    while (retries > 0) {
      const result = await supabase
        .from('grids')
        .select('*')
        .order('created_at', { ascending: false });

      grids = result.data;
      error = result.error;

      if (!error || !error.message.includes('fetch failed')) {
        break;
      }

      console.warn(`Supabase fetch failed on grids list, retrying... (${retries - 1} attempts left)`);
      retries--;
      if (retries > 0) {
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    if (error) {
      console.error('Supabase error fetching grids:', error);
      throw new Error(`Database error: ${error.message}`);
    }

    // Fetch the latest scan for each grid + recompute CTR-weighted visibility
    // on the fly so old scans (stored under the legacy formula) display the
    // new score without needing a backfill migration.
    const gridsWithScans = await Promise.all(
      (grids || []).map(async (grid) => {
        // Prefer the most recent COMPLETED scan — pending/failed scans have
        // no results so recompute would yield nothing.
        const { data: latestScan } = await supabase
          .from('scans')
          .select('id, status, visibility_score, completed_at')
          .eq('grid_id', grid.id)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!latestScan) {
          return { ...grid, latest_scan: null };
        }

        // Recompute visibility for the target business across all keywords.
        const { data: results } = await supabase
          .from('scan_results')
          .select('rankings, keyword')
          .eq('scan_id', latestScan.id);

        const recomputed = computeScanVisibility(results, {
          placeId: grid.place_id,
          name: grid.name,
        });

        return {
          ...grid,
          latest_scan: {
            ...latestScan,
            visibility_score: recomputed ?? latestScan.visibility_score ?? null,
          },
        };
      })
    );

    return NextResponse.json({ grids: gridsWithScans });

  } catch (error: unknown) {
    console.error('Grids fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch grids';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Missing grid ID' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('grids')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Supabase error deleting grid:', error);
      throw new Error(`Database error: ${error.message}`);
    }

    return NextResponse.json({ success: true, message: 'Grid deleted successfully' });

  } catch (error: unknown) {
    console.error('Grid deletion error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to delete grid';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      name, 
      placeId, 
      keywords, 
      gridSize, 
      pointSpacing, 
      schedule, 
      center, 
      points 
    } = body;

    if (!name || !keywords || !keywords.length || !points || !points.length) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    // Insert grid into database with retry mechanism
    let grid;
    let error;
    let retries = 3;

    while (retries > 0) {
      const result = await supabase
        .from('grids')
        .insert({
          name,
          place_id: placeId,
          keywords,
          grid_size: gridSize,
          radius_meters: pointSpacing,
          center_lat: center.lat,
          center_lng: center.lng,
          points,
          schedule,
          settings: { pointSpacing }
        })
        .select()
        .single();

      grid = result.data;
      error = result.error;

      if (!error || !error.message.includes('fetch failed')) {
        break;
      }
      
      console.warn(`Supabase fetch failed on insert, retrying... (${retries - 1} attempts left)`);
      retries--;
      if (retries > 0) {
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    if (error) {
      console.error('Supabase error inserting grid:', error);
      throw new Error(`Database error: ${error.message}`);
    }

    return NextResponse.json({ 
      success: true, 
      gridId: grid.id,
      message: 'Grid created successfully'
    });

  } catch (error: unknown) {
    console.error('Grid creation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to create grid';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
