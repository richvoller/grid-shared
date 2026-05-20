import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createMapsTasks, DataForSeoTaskParam, TASK_TIMEOUT_MS } from '@/lib/api/dataforseo';
import { startBackgroundPolling } from '@/lib/scan-poller';
import { computeScanVisibility } from '@/lib/utils/visibility';
import { GridPoint } from '@/types';
import dns from 'node:dns';

// Fix for Node.js 18+ undici fetch IPv6 timeout issues with Supabase
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

export async function GET() {
  try {
    // Fetch all scans with their grid info (need place_id + name to recompute
    // CTR-weighted visibility for the target business on the fly).
    const { data: scans, error } = await supabase
      .from('scans')
      .select('*, grids(name, place_id)')
      .order('started_at', { ascending: false });

    if (error) {
      console.error('Supabase error fetching scans:', error);
      throw new Error(`Database error: ${error.message}`);
    }

    // Get task progress + recomputed visibility for each scan
    const scansWithProgress = await Promise.all(
      (scans || []).map(async (scan) => {
        const { data: tasks } = await supabase
          .from('scan_tasks')
          .select('status')
          .eq('scan_id', scan.id);

        const taskCounts = {
          total: tasks?.length || 0,
          pending: tasks?.filter((t: { status: string }) => t.status === 'pending').length || 0,
          completed: tasks?.filter((t: { status: string }) => t.status === 'completed').length || 0,
          failed: tasks?.filter((t: { status: string }) => t.status === 'failed').length || 0,
        };

        const gridInfo = scan.grids as { name?: string; place_id?: string } | null;

        // Only recompute for completed scans — pending/failed have no results.
        let visibilityScore: number | null = scan.visibility_score ?? null;
        if (scan.status === 'completed') {
          const { data: results } = await supabase
            .from('scan_results')
            .select('rankings, keyword')
            .eq('scan_id', scan.id);
          const recomputed = computeScanVisibility(results, {
            placeId: gridInfo?.place_id,
            name: gridInfo?.name,
          });
          if (recomputed != null) visibilityScore = recomputed;
        }

        return {
          id: scan.id,
          grid_id: scan.grid_id,
          grid_name: gridInfo?.name || 'Unknown',
          status: scan.status,
          visibility_score: visibilityScore,
          started_at: scan.started_at,
          completed_at: scan.completed_at,
          error_message: scan.error_message,
          progress: taskCounts,
        };
      })
    );

    return NextResponse.json({ scans: scansWithProgress });

  } catch (error: unknown) {
    console.error('Scans fetch error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch scans';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { gridId, keywords, points } = body;

    if (!gridId || !keywords || !keywords.length || !points || !points.length) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    // Check if there's already a scan in flight for this grid.
    // Note: we may find multiple stale rows here (e.g. from a previous session
    // where the poller didn't complete), so do NOT use .single().
    const { data: existingScans } = await supabase
      .from('scans')
      .select('id, status, started_at')
      .eq('grid_id', gridId)
      .in('status', ['pending', 'processing'])
      .order('started_at', { ascending: false });

    if (existingScans && existingScans.length > 0) {
      // For each "in progress" scan, verify whether its tasks are actually
      // still running. If all tasks are done (or there are no tasks at all
      // and the scan is older than 5 minutes), auto-finalize it so the
      // user is not blocked by orphaned/stale scans.
      let trulyActive = false;

      for (const scan of existingScans) {
        const { data: tasks } = await supabase
          .from('scan_tasks')
          .select('status')
          .eq('scan_id', scan.id);

        const total = tasks?.length || 0;
        const pending = tasks?.filter(t => t.status === 'pending').length || 0;
        const ageMs = Date.now() - new Date(scan.started_at).getTime();
        const withinTimeout = ageMs < TASK_TIMEOUT_MS;

        if (total > 0 && pending > 0 && withinTimeout) {
          // Real work still outstanding and inside the 45 min DataForSEO
          // Standard-queue timeout window — let it keep running and make
          // sure the background poller is still alive.
          trulyActive = true;
          startBackgroundPolling(scan.id);
          continue;
        }

        // No tasks created yet but still within an early grace window —
        // likely a concurrent POST still setting up tasks, so don't treat
        // as stale.
        if (total === 0 && ageMs < 5 * 60_000) {
          trulyActive = true;
          continue;
        }

        // At this point the scan is either:
        //   - past the 45 min timeout with pending tasks (timed out), or
        //   - has no pending tasks left (all done, just never finalized), or
        //   - has no tasks at all and is older than 5 min (orphaned).
        const failed = tasks?.filter(t => t.status === 'failed').length || 0;
        const completed = tasks?.filter(t => t.status === 'completed').length || 0;
        const timedOut = pending > 0 && !withinTimeout;

        // Mark any still-pending tasks as failed if we timed out.
        if (timedOut) {
          await supabase
            .from('scan_tasks')
            .update({
              status: 'failed',
              error_message: `Task timed out after ${Math.round(TASK_TIMEOUT_MS / 60000)} min`,
              completed_at: new Date().toISOString(),
            })
            .eq('scan_id', scan.id)
            .eq('status', 'pending');
        }

        const finalStatus =
          total === 0 || failed + (timedOut ? pending : 0) === total
            ? 'failed'
            : 'completed';

        console.warn(
          `Auto-finalizing stale scan ${scan.id} (grid ${gridId}): ` +
          `${completed}/${total} completed, ${failed} failed, ${pending} pending, ` +
          `age ${Math.round(ageMs / 1000)}s, timedOut=${timedOut}`
        );

        await supabase
          .from('scans')
          .update({
            status: finalStatus,
            completed_at: new Date().toISOString(),
            error_message:
              finalStatus === 'failed'
                ? timedOut
                  ? `Scan timed out after ${Math.round(TASK_TIMEOUT_MS / 60000)} min`
                  : 'Auto-finalized: scan was stale with no pending tasks'
                : null,
          })
          .eq('id', scan.id);

        await supabase
          .from('job_queue')
          .update({
            status: finalStatus === 'completed' ? 'completed' : 'failed',
            completed_at: new Date().toISOString(),
          })
          .eq('scan_id', scan.id);
      }

      if (trulyActive) {
        return NextResponse.json(
          { error: 'A scan is already in progress for this grid. Please wait for it to complete.' },
          { status: 409 }
        );
      }
    }

    // 1. Create a Scan record in Supabase.
    //    A partial unique index on scans(grid_id) WHERE status IN ('pending','processing')
    //    enforces "only one active scan per grid" at the DB level, so even
    //    two simultaneous POSTs (double-click, retry, React StrictMode, etc.)
    //    can never both succeed. Postgres unique-violation = SQLSTATE 23505.
    const { data: scan, error: scanError } = await supabase
      .from('scans')
      .insert({
        grid_id: gridId,
        status: 'pending',
        started_at: new Date().toISOString()
      })
      .select()
      .single();

    if (scanError || !scan) {
      if (scanError?.code === '23505') {
        return NextResponse.json(
          { error: 'A scan is already in progress for this grid. Please wait for it to complete.' },
          { status: 409 }
        );
      }
      throw new Error(`Error creating scan: ${scanError?.message}`);
    }

    // 2. Add to job queue
    const { data: job, error: jobError } = await supabase
      .from('job_queue')
      .insert({
        scan_id: scan.id,
        grid_id: gridId,
        status: 'queued',
        payload: { keywords, points, gridId },
      })
      .select()
      .single();

    if (jobError || !job) {
      throw new Error(`Error creating job: ${jobError?.message}`);
    }

    // 3. Try to process immediately if no other jobs are running
    const { data: runningJobs } = await supabase
      .from('job_queue')
      .select('id')
      .eq('status', 'processing');

    if (!runningJobs || runningJobs.length === 0) {
      // No other jobs running — process this one now
      await processJob(job.id, scan.id, gridId, keywords, points);
    } else {
      console.log(`Job ${job.id} queued — ${runningJobs.length} job(s) currently processing`);
    }

    return NextResponse.json({ 
      success: true, 
      scanId: scan.id,
      jobId: job.id,
      message: runningJobs && runningJobs.length > 0
        ? `Scan queued (position ${runningJobs.length + 1} in queue)`
        : `Scan started`
    });

  } catch (error: unknown) {
    console.error('Scan creation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to start scan';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

/**
 * Process a scan job: create DataForSEO tasks and store their IDs.
 */
async function processJob(
  jobId: string,
  scanId: string,
  gridId: string,
  keywords: string[],
  points: GridPoint[],
) {
  try {
    // Mark job as processing
    await supabase
      .from('job_queue')
      .update({ status: 'processing', started_at: new Date().toISOString() })
      .eq('id', jobId);

    await supabase
      .from('scans')
      .update({ status: 'processing' })
      .eq('id', scanId);

    // Build task parameters
    const taskParams: DataForSeoTaskParam[] = [];

    for (const keyword of keywords) {
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (!p.active) continue;
        
        taskParams.push({
          keyword,
          lat: p.lat,
          lng: p.lng,
          pointIndex: i, // Keep the original index of the 25 points
          depth: 100,
        });
      }
    }

    console.log(`Processing job ${jobId}: ${taskParams.length} tasks for scan ${scanId} (grid ${gridId})`);

    // Create tasks in DataForSEO (automatically batched into chunks of 100)
    const createdTasks = await createMapsTasks(taskParams, scanId);

    // Store each task ID in scan_tasks table for polling
    const scanTaskRows = createdTasks.map((task, idx) => ({
      scan_id: scanId,
      dataforseo_task_id: task.id,
      keyword: taskParams[idx]?.keyword || '',
      point_index: taskParams[idx]?.pointIndex || 0,
      lat: taskParams[idx]?.lat || 0,
      lng: taskParams[idx]?.lng || 0,
      status: task.status_code === 20100 ? 'pending' : 'failed',
      error_message: task.status_code !== 20100 ? task.status_message : null,
    }));

    // Insert in batches of 100 to avoid payload size issues
    for (let i = 0; i < scanTaskRows.length; i += 100) {
      const batch = scanTaskRows.slice(i, i + 100);
      const { error: insertError } = await supabase
        .from('scan_tasks')
        .insert(batch);
      
      if (insertError) {
        console.error('Error inserting scan_tasks batch:', insertError);
      }
    }

    const successCount = createdTasks.filter(t => t.status_code === 20100).length;
    console.log(`Created ${successCount}/${createdTasks.length} tasks successfully in DataForSEO`);

    // Start background polling loop to retrieve results as they complete
    if (successCount > 0) {
      startBackgroundPolling(scanId);
    }

  } catch (error) {
    console.error(`Job ${jobId} failed:`, error);
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';

    await supabase
      .from('job_queue')
      .update({ 
        status: 'failed', 
        error_message: errorMsg,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    await supabase
      .from('scans')
      .update({ 
        status: 'failed', 
        error_message: errorMsg,
        completed_at: new Date().toISOString(),
      })
      .eq('id', scanId);
  }
}
