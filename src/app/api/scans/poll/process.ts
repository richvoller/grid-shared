import { supabase } from '@/lib/supabase';
import { createMapsTasks, DataForSeoTaskParam } from '@/lib/api/dataforseo';
import { startBackgroundPolling } from '@/lib/scan-poller';
import { GridPoint } from '@/types';

interface QueuedJob {
  id: string;
  scan_id: string;
  grid_id: string;
  payload: {
    keywords: string[];
    points: GridPoint[];
    gridId: string;
  };
  attempts: number;
  max_attempts: number;
}

/**
 * Processes a queued job from the job_queue table.
 * Creates DataForSEO tasks and stores their IDs for polling.
 */
export async function processQueuedJob(job: QueuedJob) {
  const { id: jobId, scan_id: scanId, grid_id: gridId, payload } = job;
  const { keywords, points } = payload;

  try {
    // Increment attempt count and mark as processing
    await supabase
      .from('job_queue')
      .update({
        status: 'processing',
        started_at: new Date().toISOString(),
        attempts: job.attempts + 1,
      })
      .eq('id', jobId);

    await supabase
      .from('scans')
      .update({ status: 'processing' })
      .eq('id', scanId);

    // Build task parameters
    const activePoints = points.filter((p: GridPoint) => p.active);
    const taskParams: DataForSeoTaskParam[] = [];

    for (const keyword of keywords) {
      for (let i = 0; i < activePoints.length; i++) {
        const p = activePoints[i];
        taskParams.push({
          keyword,
          lat: p.lat,
          lng: p.lng,
          pointIndex: i,
          depth: 100,
        });
      }
    }

    console.log(`Processing queued job ${jobId}: ${taskParams.length} tasks for scan ${scanId} (grid ${gridId})`);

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

    // Insert in batches of 100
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
    console.log(`Queued job ${jobId}: created ${successCount}/${createdTasks.length} tasks successfully`);

    // Start background polling loop to retrieve results
    if (successCount > 0) {
      startBackgroundPolling(scanId);
    }

  } catch (error) {
    console.error(`Queued job ${jobId} failed:`, error);
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';

    // Check if we can retry
    const canRetry = job.attempts + 1 < job.max_attempts;

    await supabase
      .from('job_queue')
      .update({
        status: canRetry ? 'queued' : 'failed',
        error_message: errorMsg,
        completed_at: canRetry ? null : new Date().toISOString(),
      })
      .eq('id', jobId);

    if (!canRetry) {
      await supabase
        .from('scans')
        .update({
          status: 'failed',
          error_message: errorMsg,
          completed_at: new Date().toISOString(),
        })
        .eq('id', scanId);
    } else {
      console.log(`Job ${jobId} will be retried (attempt ${job.attempts + 1}/${job.max_attempts})`);
    }
  }
}
