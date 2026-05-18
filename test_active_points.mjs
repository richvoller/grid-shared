import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import dns from 'node:dns';

if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
  const { data: scan } = await supabase.from('scans').select('*').order('started_at', { ascending: false }).limit(1).single();
  const { data: grid } = await supabase.from('grids').select('points').eq('id', scan.grid_id).single();
  
  console.log(`Grid points: ${grid.points.length}`);
  grid.points.forEach((p, i) => {
    console.log(`Point ${i}: active=${p.active}, lat=${p.lat}, lng=${p.lng}`);
  });
}
check();
