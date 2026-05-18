import { NextResponse } from 'next/server';
import { pollScanTasks } from '@/lib/scan-poller';
import dns from 'node:dns';

// Fix for Node.js 18+ undici fetch IPv6 timeout issues with Supabase
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

/**
 * GET /api/scans/poll
 * 
 * Manual trigger to poll DataForSEO for completed tasks.
 * The background poller does this automatically, but this endpoint
 * can be called manually or from the frontend as a backup.
 */
export async function GET() {
  try {
    const result = await pollScanTasks();

    return NextResponse.json({
      message: 'Poll complete',
      ...result,
    });

  } catch (error: unknown) {
    console.error('Poll error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Poll failed';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
