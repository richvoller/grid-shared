import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import dns from 'node:dns';

if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function checkBottomRow() {
  const { data: scan } = await supabase.from('scans').select('*').order('started_at', { ascending: false }).limit(1).single();
  const { data: grid } = await supabase.from('grids').select('name, place_id').eq('id', scan.grid_id).single();
  
  console.log(`Scan ID: ${scan.id} | Target: ${grid.name} | Place ID: ${grid.place_id}`);
  
  const { data: results } = await supabase.from('scan_results').select('point_index, lat, lng, rankings').eq('scan_id', scan.id).eq('keyword', 'seo company');
  
  results.sort((a, b) => a.point_index - b.point_index);
  
  console.log('\nChecking all returned points:');
  for (const row of results) {
    const hasPlaceId = row.rankings.find(r => r.place_id === grid.place_id);
    const hasName = row.rankings.find(r => r.business_name && r.business_name.toLowerCase().includes('koozai'));
    
    console.log(`Point ${row.point_index.toString().padStart(2, '0')} | Lat: ${row.lat.toFixed(4)}, Lng: ${row.lng.toFixed(4)} | Rankings: ${row.rankings.length} | Found PlaceID: ${!!hasPlaceId} | Found Name: ${!!hasName}`);
    
    if (row.point_index >= 20 && !hasPlaceId && !hasName) {
      console.log(`  Top 3 for Point ${row.point_index}:`);
      row.rankings.slice(0, 3).forEach(r => {
        console.log(`    ${r.position}. ${r.business_name} (${r.address})`);
      });
    }
  }
}
checkBottomRow();
