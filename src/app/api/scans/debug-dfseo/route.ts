import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import axios from 'axios';
import dns from 'node:dns';

if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const login = process.env.DATAFORSEO_LOGIN;
const password = process.env.DATAFORSEO_PASSWORD;
const token = login && password ? Buffer.from(`${login}:${password}`).toString('base64') : '';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let taskId = searchParams.get('taskId');

    if (!taskId) {
      // Find a completed task with > 0 result count
      const { data: task } = await supabase
        .from('scan_tasks')
        .select('dataforseo_task_id')
        .eq('status', 'completed')
        .gt('result_count', 0)
        .limit(1)
        .single();
        
      if (!task) {
        return NextResponse.json({ error: 'No completed tasks found with results' });
      }
      taskId = task.dataforseo_task_id;
    }

    const response = await axios.get(`https://api.dataforseo.com/v3/serp/google/maps/task_get/advanced/${taskId}`, {
      headers: { 'Authorization': `Basic ${token}` }
    });

    const task = response.data.tasks[0];
    const result = task.result[0];

    return NextResponse.json({
      taskId,
      itemsCount: result.items_count,
      itemsLength: result.items?.length,
      firstItemType: result.items?.[0]?.type,
      firstItemKeys: result.items?.[0] ? Object.keys(result.items[0]) : null,
      rawItems: result.items?.slice(0, 3) // show first 3 items
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message, stack: error.stack });
  }
}
