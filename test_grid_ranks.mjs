import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import dns from 'node:dns';

if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function checkPoints() {
  const { data: scan } = await supabase.from('scans').select('*').order('started_at', { ascending: false }).limit(1).single();
  const { data: grid } = await supabase.from('grids').select('name, place_id').eq('id', scan.grid_id).single();
  
  console.log(`Target: ${grid.name} | Place ID: ${grid.place_id}`);
  
  const { data: results } = await supabase.from('scan_results').select('point_index, rankings, keyword').eq('scan_id', scan.id);
  
  // Sort by point index
  results.sort((a, b) => a.point_index - b.point_index);
  
  for (const row of results) {
    if (row.keyword !== 'seo company') continue; // only check one keyword for brevity
    
    // Find target
    const exactMatch = row.rankings.find(r => grid.place_id && r.place_id === grid.place_id);
    const nameMatch = row.rankings.find(r => {
      const gName = grid.name.toLowerCase().trim();
      const bName = (r.business_name || '').toLowerCase().trim();
      return bName.includes(gName) || gName.includes(bName);
    });
    
    const target = exactMatch || nameMatch;
    
    console.log(`Point ${row.point_index.toString().padStart(2, '0')}: ` + 
                `Rankings length: ${row.rankings.length} | ` + 
                `Target Rank: ${target ? target.position : '21+'} ` +
                `(Matched via: ${exactMatch ? 'PlaceID' : (nameMatch ? 'Name' : 'None')})`);
  }
}

checkPoints().catch(console.error);
