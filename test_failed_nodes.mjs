import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import dns from 'node:dns';

if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function checkFailed() {
  console.log('Fetching latest scan...');
  const { data: scan } = await supabase.from('scans').select('*').order('started_at', { ascending: false }).limit(1).single();
  
  if (!scan) return console.log('No scan found');
  console.log(`Scan ID: ${scan.id} | Status: ${scan.status}`);
  
  const { data: tasks } = await supabase.from('scan_tasks').select('*').eq('scan_id', scan.id).order('point_index', { ascending: true });
  
  console.log(`Total tasks: ${tasks.length}`);
  
  // Group by status
  const statuses = {};
  tasks.forEach(t => {
    statuses[t.status] = (statuses[t.status] || 0) + 1;
  });
  console.log('Task Statuses:', statuses);
  
  // Look at the bottom row (assuming 5x5 = 25 points, indices 20-24, or if it's the grey nodes)
  // Let's just print points that are NOT completed, or completed with 0 results
  const problematic = tasks.filter(t => t.status !== 'completed' || t.result_count === 0 || t.result_count === null);
  
  if (problematic.length > 0) {
    console.log(`\nProblematic Points (${problematic.length}):`);
    problematic.forEach(t => {
      console.log(`Point ${t.point_index} | Status: ${t.status} | Results: ${t.result_count} | Error: ${t.error_message || 'none'} | Lat/Lng: ${t.lat}, ${t.lng}`);
    });
  } else {
    console.log('\nNo problematic points found based on status/result_count. All are completed with > 0 results.');
    
    // Check results table
    const { data: results } = await supabase.from('scan_results').select('point_index, keyword').eq('scan_id', scan.id);
    console.log(`Total scan_results rows: ${results?.length}`);
  }
}

checkFailed().catch(console.error);
