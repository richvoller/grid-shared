import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import axios from 'axios';

/**
 * Diagnostic endpoint to investigate why scan_tasks are stuck "pending".
 *
 * Hits three DataForSEO endpoints in sequence and returns the raw responses:
 *
 *   1. /appendix/user_data — account/billing status (are we out of funds?
 *      have we hit a daily limit? is the account active?)
 *   2. /serp/google/maps/tasks_ready — what DataForSEO thinks is finished
 *      (the same list our poller reads).
 *   3. /serp/google/maps/task_get/advanced/{id} for the oldest pending task
 *      in our DB — what does DataForSEO actually know about ONE of our tasks?
 *
 * Usage: GET /api/debug/dataforseo
 *
 * If the response shows:
 *   - user_data.money.balance <= 0 → out of funds; tasks will sit forever.
 *   - tasks_ready.count > 0 but the matching IDs are in our DB → our poller
 *     has a bug matching IDs.
 *   - task_get returns status_code 40602 ("Task In Queue") → tasks really
 *     are still queued on DataForSEO's side; just slow.
 *   - task_get returns status_code 20000 with results → tasks ARE done but
 *     tasks_ready isn't surfacing them — confirmed bug.
 *   - task_get returns 404 / 40400 → tasks were never accepted (auth or
 *     payload issue).
 */
const login = process.env.DATAFORSEO_LOGIN;
const password = process.env.DATAFORSEO_PASSWORD;
const token =
  login && password ? Buffer.from(`${login}:${password}`).toString('base64') : '';

const dfseo = axios.create({
  baseURL: 'https://api.dataforseo.com/v3',
  headers: { Authorization: `Basic ${token}` },
  timeout: 30_000,
  // Don't throw on 4xx so we can return the body verbatim.
  validateStatus: () => true,
});

export async function GET() {
  if (!token) {
    return NextResponse.json(
      { error: 'DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD not set' },
      { status: 500 },
    );
  }

  const result: Record<string, unknown> = {};

  // 1. Account / billing status
  try {
    const r = await dfseo.get('/appendix/user_data');
    const u = r.data?.tasks?.[0]?.result?.[0];
    result.account = {
      http_status: r.status,
      status_code: r.data?.status_code,
      status_message: r.data?.status_message,
      login: u?.login,
      timezone: u?.timezone,
      money_balance: u?.money?.balance,
      money_total: u?.money?.total,
      rates_limits: u?.rates?.limits,
      // Maps-specific stats if available
      maps_stats: u?.price?.serp?.google?.maps,
    };
  } catch (err) {
    result.account = { error: (err as Error).message };
  }

  // 2. tasks_ready — what DataForSEO thinks is finished and waiting
  try {
    const r = await dfseo.get('/serp/google/maps/tasks_ready');
    const tasksWrappers = r.data?.tasks || [];
    const readyIds = tasksWrappers
      .filter((t: { result?: Array<{ id: string }> }) => Array.isArray(t.result))
      .flatMap((t: { result?: Array<{ id: string }> }) =>
        (t.result || []).map((r: { id: string }) => r.id),
      );
    result.tasks_ready = {
      http_status: r.status,
      status_code: r.data?.status_code,
      status_message: r.data?.status_message,
      ready_count: readyIds.length,
      sample_ready_ids: readyIds.slice(0, 5),
    };
  } catch (err) {
    result.tasks_ready = { error: (err as Error).message };
  }

  // 3. Pick the oldest pending task in our DB and spot-check it
  try {
    const { data: pendingTask } = await supabase
      .from('scan_tasks')
      .select('dataforseo_task_id, scan_id, keyword, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .limit(1)
      .single();

    if (!pendingTask) {
      result.pending_task_probe = { note: 'No pending tasks in DB to probe.' };
    } else {
      const ageMs = Date.now() - new Date(pendingTask.created_at).getTime();
      const r = await dfseo.get(
        `/serp/google/maps/task_get/advanced/${pendingTask.dataforseo_task_id}`,
      );
      const taskWrap = r.data?.tasks?.[0];
      result.pending_task_probe = {
        our_task_id: pendingTask.dataforseo_task_id,
        keyword: pendingTask.keyword,
        scan_id: pendingTask.scan_id,
        age_seconds: Math.round(ageMs / 1000),
        http_status: r.status,
        envelope_status_code: r.data?.status_code,
        envelope_status_message: r.data?.status_message,
        task_status_code: taskWrap?.status_code,
        task_status_message: taskWrap?.status_message,
        task_time: taskWrap?.time,
        has_result: Array.isArray(taskWrap?.result) && taskWrap.result.length > 0,
        items_count: taskWrap?.result?.[0]?.items_count,
      };
    }
  } catch (err) {
    result.pending_task_probe = { error: (err as Error).message };
  }

  return NextResponse.json(result, { status: 200 });
}
