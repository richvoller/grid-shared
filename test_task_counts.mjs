import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import dns from 'node:dns';

if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const { data: scan } = await supabase.from('scans').select('*').order('started_at', { ascending: false }).limit(1).single();
  const { data: tasks } = await supabase.from('scan_tasks').select('point_index, keyword').eq('scan_id', scan.id);
  
  console.log(`Scan ID: ${scan.id}`);
  console.log(`Total tasks generated: ${tasks.length}`);
  
  const keywords = [...new Set(tasks.map(t => t.keyword))];
  console.log(`Keywords found in tasks:`, keywords);
  
  for (const keyword of keywords) {
    const pts = tasks.filter(t => t.keyword === keyword).map(t => t.point_index).sort((a,b) => a - b);
    console.log(`Keyword '${keyword}': ${pts.length} points (Indices: ${pts.join(', ')})`);
  }
}
check();
