import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import dns from 'node:dns';

// Fix for Node.js 18+ undici fetch IPv6 timeout issues with Supabase
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

/**
 * GET /api/scans/[scanId]
 * 
 * Returns the current status of a scan, including task progress
 * and results if completed.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ scanId: string }> }
) {
  try {
    const { scanId } = await params;

    // Get scan record
    const { data: scan, error: scanError } = await supabase
      .from('scans')
      .select('*')
      .eq('id', scanId)
      .single();

    if (scanError || !scan) {
      return NextResponse.json(
        { error: 'Scan not found' },
        { status: 404 }
      );
    }

    // Get task progress
    const { data: tasks } = await supabase
      .from('scan_tasks')
      .select('status')
      .eq('scan_id', scanId);

    const taskCounts = {
      total: tasks?.length || 0,
      pending: tasks?.filter(t => t.status === 'pending').length || 0,
      completed: tasks?.filter(t => t.status === 'completed').length || 0,
      failed: tasks?.filter(t => t.status === 'failed').length || 0,
    };

    // Get results if scan is completed
    let results = null;
    if (scan.status === 'completed') {
      const { data: scanResults } = await supabase
        .from('scan_results')
        .select('*')
        .eq('scan_id', scanId)
        .order('point_index', { ascending: true });

      results = scanResults;
    }

    return NextResponse.json({
      scan,
      progress: taskCounts,
      results,
    });

  } catch (error: unknown) {
    console.error('Error fetching scan:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch scan';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
