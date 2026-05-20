/**
 * Next.js instrumentation hook — runs once on server startup.
 *
 * Recovers in-flight scans after a crash / restart by re-attaching the
 * background poller to any scan that is still 'pending' or 'processing'
 * and has at least one pending scan_task.
 *
 * Without this, after a crash all DataForSEO tasks would still complete
 * server-side, but our poller wouldn't be running to fetch the results,
 * and scans would sit in 'processing' forever.
 *
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */
export async function register() {
  // Only run on the Node.js server runtime, not the Edge runtime.
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  // Dynamic imports keep this file edge-safe and avoid loading the
  // Supabase client during the build step.
  const { supabase } = await import('@/lib/supabase');
  const { startBackgroundPolling } = await import('@/lib/scan-poller');

  try {
    const { data: activeScans, error } = await supabase
      .from('scans')
      .select('id, status, started_at')
      .in('status', ['pending', 'processing']);

    if (error) {
      console.error('[instrumentation] Failed to query active scans:', error.message);
      return;
    }

    if (!activeScans || activeScans.length === 0) {
      console.log('[instrumentation] No in-flight scans to resume.');
      return;
    }

    console.log(`[instrumentation] Found ${activeScans.length} in-flight scan(s) — resuming pollers.`);

    for (const scan of activeScans) {
      // Only resume if there are still pending tasks; otherwise the poller
      // would just immediately finalize it (which is also fine, but we
      // prefer to be explicit).
      const { data: pendingTasks } = await supabase
        .from('scan_tasks')
        .select('id')
        .eq('scan_id', scan.id)
        .eq('status', 'pending')
        .limit(1);

      if (pendingTasks && pendingTasks.length > 0) {
        console.log(`[instrumentation] Resuming poller for scan ${scan.id}`);
        startBackgroundPolling(scan.id);
      } else {
        // No pending tasks but scan still marked active — kick the poller
        // anyway so checkAndFinalizeScan() runs and closes it out.
        console.log(`[instrumentation] Scan ${scan.id} has no pending tasks; running poller once to finalize.`);
        startBackgroundPolling(scan.id);
      }
    }
  } catch (err) {
    console.error('[instrumentation] Recovery failed:', err);
  }
}
