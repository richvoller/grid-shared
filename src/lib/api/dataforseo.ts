import axios from 'axios';

// Get DataForSEO credentials from environment variables
const login = process.env.DATAFORSEO_LOGIN;
const password = process.env.DATAFORSEO_PASSWORD;

// Validate credentials exist
if (!login || !password) {
  console.warn('DataForSEO credentials are not set in environment variables');
}

// Create a basic auth token
const getToken = () => {
  if (!login || !password) return '';
  return Buffer.from(`${login}:${password}`).toString('base64');
};

const dataForSeoApi = axios.create({
  baseURL: 'https://api.dataforseo.com/v3',
  headers: {
    'Authorization': `Basic ${getToken()}`,
    'Content-Type': 'application/json'
  },
  timeout: 30000,
});

// Max tasks per POST call (DataForSEO limit)
const MAX_TASKS_PER_POST = 100;

// Standard queue normal priority turnaround: up to 5 min typically, 
// but DataForSEO states could be up to 45 min in busy periods.
// We use 45 min as the absolute timeout before marking a task as failed.
export const TASK_TIMEOUT_MS = 45 * 60 * 1000;

// Polling interval for checking task results (30 seconds)
export const POLL_INTERVAL_MS = 30 * 1000;

export interface DataForSeoTaskParam {
  keyword: string;
  lat: number;
  lng: number;
  pointIndex: number;
  language_code?: string;
  depth?: number;
  zoom?: number; // Google Maps zoom level (3-21)
}

export interface DataForSeoCreatedTask {
  id: string;          // DataForSEO task ID
  status_code: number;
  status_message: string;
}

// Interface matching Google Maps SERP advanced result items
export interface DataForSeoMapItem {
  type: string;
  rank_group: number;
  rank_absolute: number;
  domain?: string;
  title: string;
  url?: string;
  rating?: {
    rating_type: string;
    value: number;
    votes_count: number;
    rating_max: number | null;
  };
  category?: string;
  additional_categories?: string[];
  category_ids?: string[];
  phone?: string;
  cid?: string;
  place_id?: string;
  address?: string;
  address_info?: {
    borough: string | null;
    address: string | null;
    city: string | null;
    zip: string | null;
    region: string | null;
    country_code: string | null;
  };
  total_photos?: number;
  is_claimed?: boolean;
  work_hours?: {
    current_status?: string;
    timetable?: any;
  };
  latitude?: number;
  longitude?: number;
  feature_id?: string;
  main_image?: string;
}

/**
 * Creates Google Maps SERP tasks using the Standard queue (cheapest).
 * Uses priority: 1 (normal) for the lowest cost.
 * Automatically batches into chunks of 100 (DataForSEO limit per POST).
 * 
 * @param params - Array of task parameters (keyword + location per grid point)
 * @param scanId - Our scan ID, used as tag for grouping tasks
 * @param pingbackUrl - Optional URL for DataForSEO to ping when tasks complete
 * @returns Array of created task objects with their DataForSEO IDs
 */
export async function createMapsTasks(
  params: DataForSeoTaskParam[],
  scanId: string,
  pingbackUrl?: string,
): Promise<DataForSeoCreatedTask[]> {
  const allCreatedTasks: DataForSeoCreatedTask[] = [];

  // Build task payloads
  const taskPayloads = params.map((p, idx) => {
    // Zoom 13 captures a wide enough area (city level) to reliably retrieve 100 results.
    // Tighter zooms (e.g. 17z) often only return a few businesses because the viewport is too small.
    const zoom = p.zoom || 13;
    
    const payload: Record<string, unknown> = {
      keyword: p.keyword,
      location_coordinate: `${p.lat},${p.lng},${zoom}z`,
      language_code: p.language_code || 'en',
      depth: p.depth || 100,
      priority: 1, // Normal priority = cheapest
      tag: `${scanId}|${p.pointIndex}|${idx}`, // Track which scan/point this belongs to
    };

    if (pingbackUrl) {
      payload.pingback_url = `${pingbackUrl}?id=$id&tag=$tag`;
    }

    return payload;
  });

  // Batch into chunks of MAX_TASKS_PER_POST
  for (let i = 0; i < taskPayloads.length; i += MAX_TASKS_PER_POST) {
    const batch = taskPayloads.slice(i, i + MAX_TASKS_PER_POST);

    try {
      const response = await dataForSeoApi.post('/serp/google/maps/task_post', batch);

      if (response.data.status_code === 20000) {
        const tasks = response.data.tasks || [];
        for (const task of tasks) {
          allCreatedTasks.push({
            id: task.id,
            status_code: task.status_code,
            status_message: task.status_message,
          });
        }
      } else {
        throw new Error(`DataForSEO API Error: ${response.data.status_message}`);
      }
    } catch (error) {
      console.error(`Error creating DataForSEO tasks (batch ${i / MAX_TASKS_PER_POST + 1}):`, error);
      throw error;
    }

    // Small delay between batches to avoid rate limiting
    if (i + MAX_TASKS_PER_POST < taskPayloads.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }

  return allCreatedTasks;
}

/**
 * Checks which tasks are ready for retrieval using the tasks_ready endpoint.
 * This is the most efficient way to poll — returns only completed task IDs.
 */
export async function getReadyTaskIds(): Promise<string[]> {
  try {
    const response = await dataForSeoApi.get('/serp/google/maps/tasks_ready');

    if (response.data.status_code === 20000) {
      const tasks = response.data.tasks || [];
      return tasks
        .filter((t: { result: Array<{ id: string }> }) => t.result && t.result.length > 0)
        .flatMap((t: { result: Array<{ id: string }> }) => t.result.map((r: { id: string }) => r.id));
    }
    return [];
  } catch (error) {
    console.error('Error checking ready tasks:', error);
    return [];
  }
}

/**
 * Retrieves the results of a completed Google Maps task.
 * Returns the full result including items (business listings).
 */
export async function getTaskResults(taskId: string): Promise<{
  items: DataForSeoMapItem[];
  totalCount: number;
  statusCode: number;
  statusMessage: string;
}> {
  try {
    const response = await dataForSeoApi.get(`/serp/google/maps/task_get/advanced/${taskId}`);

    if (response.data.status_code === 20000) {
      const task = response.data.tasks?.[0];
      const result = task?.result?.[0];

      return {
        items: result?.items || [],
        totalCount: result?.items_count || 0,
        statusCode: task?.status_code || 0,
        statusMessage: task?.status_message || '',
      };
    } else {
      throw new Error(`DataForSEO API Error: ${response.data.status_message}`);
    }
  } catch (error) {
    console.error(`Error getting results for task ${taskId}:`, error);
    throw error;
  }
}

/**
 * Three-way result for a single task lookup via task_get/advanced/{id}.
 *
 * This is the primary mechanism the poller now uses (instead of tasks_ready),
 * because tasks_ready is capped at 1000 IDs per call and gets clogged by
 * orphan tasks from old/cancelled scans, blocking newer tasks from ever
 * being visible.
 *
 * Calling task_get on a completed task also "consumes" it from the
 * tasks_ready queue, which is a nice side effect — it gradually clears
 * orphan backlogs as we work through our own pending tasks.
 */
export type TaskFetchOutcome =
  | { state: 'done'; items: DataForSeoMapItem[]; totalCount: number }
  | { state: 'queued'; statusCode: number; statusMessage: string }
  | { state: 'error'; statusCode: number; statusMessage: string };

/**
 * Fetches a single task's result. Does NOT throw for "still in queue" —
 * returns { state: 'queued' } instead so the poller can keep iterating.
 *
 * DataForSEO task status codes of interest:
 *   20000        Ok (results ready)
 *   40100/40200  Authentication / billing
 *   40400        Task not found
 *   40500        Internal task error
 *   40602        Task in queue (still processing)
 *   40700        Task handed off / in progress
 */
export async function fetchTaskResult(taskId: string): Promise<TaskFetchOutcome> {
  try {
    const response = await dataForSeoApi.get(
      `/serp/google/maps/task_get/advanced/${taskId}`,
      { validateStatus: () => true },
    );

    const envelopeCode = response.data?.status_code;
    const task = response.data?.tasks?.[0];
    const taskCode: number = task?.status_code ?? envelopeCode ?? 0;
    const taskMsg: string = task?.status_message ?? response.data?.status_message ?? 'unknown';

    if (taskCode === 20000) {
      const result = task?.result?.[0];
      return {
        state: 'done',
        items: result?.items || [],
        totalCount: result?.items_count || 0,
      };
    }

    // Anything 4xxxx that means "still processing" → queued.
    // 40602 = Task In Queue; 40700 = Task In Progress.
    if (taskCode === 40602 || taskCode === 40700) {
      return { state: 'queued', statusCode: taskCode, statusMessage: taskMsg };
    }

    return { state: 'error', statusCode: taskCode, statusMessage: taskMsg };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return { state: 'error', statusCode: 0, statusMessage: msg };
  }
}

/**
 * Checks the status of a specific task without retrieving full results.
 * Uses the tasks_ready endpoint filtered by tag.
 */
export async function checkTaskStatus(taskId: string): Promise<'pending' | 'completed' | 'error'> {
  try {
    const response = await dataForSeoApi.get(`/serp/google/maps/task_get/advanced/${taskId}`);

    if (response.data.status_code === 20000) {
      const task = response.data.tasks?.[0];
      if (task?.status_code === 20000) return 'completed';
      if (task?.status_code === 40000 || task?.status_code === 50000) return 'error';
      return 'pending';
    }
    return 'pending';
  } catch {
    return 'error';
  }
}
