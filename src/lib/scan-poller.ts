import { supabase } from '@/lib/supabase';
import { fetchTaskResult, TASK_TIMEOUT_MS, DataForSeoMapItem } from '@/lib/api/dataforseo';
import { computeScanVisibility } from '@/lib/utils/visibility';

// How many task_get calls to run in parallel per poll. DataForSEO allows
// 2000 calls/minute on the SERP namespace; with a 30s poll loop, we can
// comfortably do up to ~1000 per poll. We use 20 to be conservative and
// keep latency low.
const TASK_GET_CONCURRENCY = 20;

// Track active polling loops to prevent duplicates
const activePollers = new Set<string>();

/**
 * Polls DataForSEO for completed tasks for a specific scan,
 * retrieves results, and stores them in the database.
 * 
 * Returns { processed, failed, stillPending }
 */
export async function pollScanTasks(scanId?: string): Promise<{
  processed: number;
  failed: number;
  stillPending: number;
}> {
  // 1. Find pending scan_tasks (optionally filtered by scanId)
  let query = supabase
    .from('scan_tasks')
    .select('id, dataforseo_task_id, scan_id, keyword, point_index, lat, lng, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (scanId) {
    query = query.eq('scan_id', scanId);
  }

  const { data: pendingTasks, error: fetchError } = await query;

  if (fetchError) {
    console.error('Error fetching pending tasks:', fetchError.message);
    return { processed: 0, failed: 0, stillPending: 0 };
  }

  if (!pendingTasks || pendingTasks.length === 0) {
    return { processed: 0, failed: 0, stillPending: 0 };
  }

  // 2. Probe each pending task directly via task_get/advanced/{id}.
  //
  //    We DELIBERATELY do not use the /tasks_ready endpoint here. It is
  //    capped at returning 1000 IDs per call, so any orphan tasks from
  //    cancelled/abandoned scans permanently squat in that queue and
  //    prevent newer tasks from being discovered. Probing each known
  //    pending task directly is more API calls but it always works, and
  //    it has the nice side effect of draining tasks from tasks_ready
  //    (a successful task_get removes the task from the ready queue).
  let processedCount = 0;
  let failedCount = 0;
  const now = Date.now();

  // Track which scans have tasks being processed
  const affectedScanIds = new Set<string>();

  // Process pending tasks in bounded-concurrency batches.
  for (let batchStart = 0; batchStart < pendingTasks.length; batchStart += TASK_GET_CONCURRENCY) {
    const batch = pendingTasks.slice(batchStart, batchStart + TASK_GET_CONCURRENCY);

    await Promise.all(batch.map(async (task) => {
      const taskAge = now - new Date(task.created_at).getTime();
      const isTimedOut = taskAge > TASK_TIMEOUT_MS;

      const outcome = await fetchTaskResult(task.dataforseo_task_id);

      if (outcome.state === 'done') {
        try {
          if (outcome.items && outcome.items.length > 0) {
            const rankings = outcome.items.map((item: DataForSeoMapItem) => ({
              position: item.rank_group,
              business_name: item.title || '',
              review_score: item.rating?.value || null,
              review_count: item.rating?.votes_count || null,
              category: item.category || null,
              additional_categories: item.additional_categories || [],
              category_ids: item.category_ids || [],
              url: item.url || null,
              website: item.domain || null,
              place_id: item.place_id || null,
              cid: item.cid || null,
              address: item.address || null,
              address_info: item.address_info || null,
              phone: item.phone || null,
              total_photos: item.total_photos || 0,
              is_claimed: item.is_claimed || false,
              work_hours: item.work_hours || null,
              latitude: item.latitude || null,
              longitude: item.longitude || null,
              feature_id: item.feature_id || null,
              main_image: item.main_image || null,
            }));

            await supabase
              .from('scan_results')
              .insert({
                scan_id: task.scan_id,
                point_index: task.point_index,
                lat: task.lat,
                lng: task.lng,
                keyword: task.keyword,
                rankings,
              });
          }

          await supabase
            .from('scan_tasks')
            .update({
              status: 'completed',
              result_count: outcome.totalCount || 0,
              completed_at: new Date().toISOString(),
            })
            .eq('id', task.id);

          processedCount++;
          affectedScanIds.add(task.scan_id);
        } catch (error) {
          console.error(`Error storing results for task ${task.dataforseo_task_id}:`, error);
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          await supabase
            .from('scan_tasks')
            .update({
              status: 'failed',
              error_message: errorMsg,
              completed_at: new Date().toISOString(),
            })
            .eq('id', task.id);
          failedCount++;
          affectedScanIds.add(task.scan_id);
        }
        return;
      }

      if (outcome.state === 'error') {
        // Hard error from DataForSEO (auth, payload, task not found, etc.)
        // — don't keep polling it forever.
        console.warn(
          `Task ${task.dataforseo_task_id} returned error ${outcome.statusCode}: ${outcome.statusMessage}`,
        );
        await supabase
          .from('scan_tasks')
          .update({
            status: 'failed',
            error_message: `DFSEO ${outcome.statusCode}: ${outcome.statusMessage}`,
            completed_at: new Date().toISOString(),
          })
          .eq('id', task.id);
        failedCount++;
        affectedScanIds.add(task.scan_id);
        return;
      }

      // outcome.state === 'queued' — still processing on DataForSEO.
      // If we've blown past the timeout, give up.
      if (isTimedOut) {
        console.warn(
          `Task ${task.dataforseo_task_id} timed out after ${Math.round(taskAge / 60000)} minutes (still queued at DFSEO)`,
        );
        await supabase
          .from('scan_tasks')
          .update({
            status: 'failed',
            error_message: `Task timed out after ${Math.round(taskAge / 60000)} minutes`,
            completed_at: new Date().toISOString(),
          })
          .eq('id', task.id);
        failedCount++;
        affectedScanIds.add(task.scan_id);
      }
      // Otherwise: leave it pending and try again next poll.
    }));
  }

  // 4. Check if any affected scans are now fully complete
  for (const sid of affectedScanIds) {
    await checkAndFinalizeScan(sid);
  }

  const stillPending = pendingTasks.length - processedCount - failedCount;
  return { processed: processedCount, failed: failedCount, stillPending };
}

/**
 * Checks if all tasks for a scan are complete and finalizes the scan status.
 */
async function checkAndFinalizeScan(scanId: string) {
  const { data: tasks } = await supabase
    .from('scan_tasks')
    .select('status')
    .eq('scan_id', scanId);

  if (!tasks || tasks.length === 0) return;

  const allDone = tasks.every(t => t.status === 'completed' || t.status === 'failed');
  if (!allDone) return;

  const failedCount = tasks.filter(t => t.status === 'failed').length;
  const totalCount = tasks.length;

  const { data: results } = await supabase
    .from('scan_results')
    .select('rankings, keyword')
    .eq('scan_id', scanId);

  // Look up the grid to identify the target business
  const { data: scanRow } = await supabase
    .from('scans')
    .select('grid_id')
    .eq('id', scanId)
    .single();

  let targetPlaceId: string | undefined;
  let targetName: string | undefined;
  if (scanRow?.grid_id) {
    const { data: gridRow } = await supabase
      .from('grids')
      .select('name, place_id')
      .eq('id', scanRow.grid_id)
      .single();
    targetPlaceId = gridRow?.place_id || undefined;
    targetName = gridRow?.name || undefined;
  }

  const visibilityScore = computeScanVisibility(results, {
    placeId: targetPlaceId,
    name: targetName,
  });

  const finalStatus = failedCount === totalCount ? 'failed' : 'completed';

  await supabase
    .from('scans')
    .update({
      status: finalStatus,
      completed_at: new Date().toISOString(),
      visibility_score: visibilityScore,
      error_message: failedCount > 0 ? `${failedCount}/${totalCount} tasks failed` : null,
    })
    .eq('id', scanId);

  await supabase
    .from('job_queue')
    .update({
      status: finalStatus === 'completed' ? 'completed' : 'failed',
      completed_at: new Date().toISOString(),
    })
    .eq('scan_id', scanId);

  console.log(`Scan ${scanId} finalized: ${finalStatus} (${totalCount - failedCount}/${totalCount} succeeded)`);
}

/**
 * Starts a background polling loop for a specific scan.
 * Polls every 30 seconds until all tasks are complete.
 * Prevents duplicate pollers for the same scan.
 */
export function startBackgroundPolling(scanId: string) {
  if (activePollers.has(scanId)) {
    console.log(`Poller already active for scan ${scanId}`);
    return;
  }

  activePollers.add(scanId);
  console.log(`Starting background poller for scan ${scanId}`);

  // Wait 30s before first poll (give DataForSEO time to process)
  const initialDelay = 30_000;

  setTimeout(() => pollLoop(scanId), initialDelay);
}

async function pollLoop(scanId: string) {
  try {
    console.log(`Polling scan ${scanId} for completed tasks...`);
    const result = await pollScanTasks(scanId);
    console.log(`Poll result for scan ${scanId}: ${result.processed} completed, ${result.failed} failed, ${result.stillPending} still pending`);

    if (result.stillPending > 0) {
      // Still waiting — poll again in 30 seconds
      setTimeout(() => pollLoop(scanId), 30_000);
    } else {
      // All done
      activePollers.delete(scanId);
      console.log(`Background poller finished for scan ${scanId}`);

      // Check for next queued job
      await processNextQueuedJob();
    }
  } catch (error) {
    console.error(`Poll loop error for scan ${scanId}:`, error);
    // Retry after 60 seconds on error
    setTimeout(() => pollLoop(scanId), 60_000);
  }
}

/**
 * Picks the next queued job and starts processing it.
 */
async function processNextQueuedJob() {
  const { data: processing } = await supabase
    .from('job_queue')
    .select('id')
    .eq('status', 'processing');

  if (processing && processing.length > 0) {
    return;
  }

  const { data: nextJob } = await supabase
    .from('job_queue')
    .select('id, scan_id, grid_id, payload, attempts, max_attempts')
    .eq('status', 'queued')
    .order('created_at', { ascending: true })
    .limit(1)
    .single();

  if (!nextJob) return;

  // Dynamic import to avoid circular dependency
  const { processQueuedJob } = await import('@/app/api/scans/poll/process');
  await processQueuedJob(nextJob);
}
