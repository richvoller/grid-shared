import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import dns from 'node:dns';

// Fix for Node.js 18+ undici fetch IPv6 timeout issues with Supabase
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    // Fetch the grid
    const { data: grid, error: gridError } = await supabase
      .from('grids')
      .select('*')
      .eq('id', id)
      .single();

    if (gridError) {
      return NextResponse.json({ error: gridError.message }, { status: 404 });
    }

    // Fetch the latest completed scan and its results
    const { data: latestScan } = await supabase
      .from('scans')
      .select('id, status, visibility_score, completed_at')
      .eq('grid_id', id)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(1)
      .single();

    let scanResults = null;
    let allScansCount = 0;

    // Count total scans
    const { count } = await supabase
      .from('scans')
      .select('id', { count: 'exact', head: true })
      .eq('grid_id', id);
      
    allScansCount = count || 0;

    if (latestScan) {
      const { data: results } = await supabase
        .from('scan_results')
        .select('*')
        .eq('scan_id', latestScan.id);
        
      scanResults = results;
    }

    return NextResponse.json({ 
      grid, 
      latestScan, 
      scanResults,
      totalScans: allScansCount 
    });
  } catch (error: unknown) {
    console.error('Grid fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch grid' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;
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

    // Update grid in database with retry mechanism for intermittent connection timeouts
    let grid;
    let error;
    let retries = 3;

    while (retries > 0) {
      const result = await supabase
        .from('grids')
        .update({
          name,
          place_id: placeId,
          keywords,
          grid_size: gridSize,
          radius_meters: pointSpacing,
          center_lat: center.lat,
          center_lng: center.lng,
          points,
          schedule,
          settings: { pointSpacing },
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      grid = result.data;
      error = result.error;

      // Break if success or if the error is a definitive client error rather than a fetch failure
      if (!error || !error.message.includes('fetch failed')) {
        break;
      }
      
      console.warn(`Supabase fetch failed, retrying... (${retries - 1} attempts left)`);
      retries--;
      if (retries > 0) {
        await new Promise(r => setTimeout(r, 1500)); // wait 1.5s before retry
      }
    }

    if (error) {
      console.error('Supabase error updating grid:', error);
      throw new Error(`Database error: ${error.message}`);
    }

    return NextResponse.json({ 
      success: true, 
      gridId: grid.id,
      message: 'Grid updated successfully'
    });

  } catch (error: unknown) {
    console.error('Grid update error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to update grid';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
