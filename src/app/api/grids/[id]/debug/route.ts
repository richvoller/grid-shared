import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

/**
 * Debug endpoint: checks how a specific business appears across all grid points.
 * Usage: GET /api/grids/[id]/debug?place_id=xxx&cid=xxx&name=xxx
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;
    const url = new URL(request.url);
    const searchPlaceId = url.searchParams.get('place_id') || '';
    const searchCid = url.searchParams.get('cid') || '';
    const searchName = url.searchParams.get('name') || '';

    // Get the latest completed scan
    const { data: latestScan } = await supabase
      .from('scans')
      .select('id, status, completed_at')
      .eq('grid_id', id)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(1)
      .single();

    if (!latestScan) {
      return NextResponse.json({ error: 'No completed scan found' }, { status: 404 });
    }

    // Get the grid to know how many points there are
    const { data: grid } = await supabase
      .from('grids')
      .select('points, grid_size, keywords')
      .eq('id', id)
      .single();

    const totalPoints = grid?.points?.length || 0;
    const activePoints = grid?.points?.filter((p: { active: boolean }) => p.active).length || 0;

    // Get all scan results for this scan
    const { data: results } = await supabase
      .from('scan_results')
      .select('point_index, keyword, rankings')
      .eq('scan_id', latestScan.id);

    const keyword = grid?.keywords?.[0] || '';
    const kwResults = (results || []).filter((r: { keyword: string }) => r.keyword === keyword);

    // Check each point
    const pointReport = [];
    const searchNameLower = searchName.toLowerCase().trim();

    for (let i = 0; i < totalPoints; i++) {
      const point = grid?.points?.[i];
      if (!point?.active) continue;

      const result = kwResults.find((r: { point_index: number }) => r.point_index === i);
      
      if (!result) {
        pointReport.push({
          point_index: i,
          status: 'NO_SCAN_DATA',
          detail: 'No scan_result row exists for this point_index',
        });
        continue;
      }

      if (!result.rankings || result.rankings.length === 0) {
        pointReport.push({
          point_index: i,
          status: 'EMPTY_RANKINGS',
          detail: 'scan_result exists but rankings array is empty',
        });
        continue;
      }

      // Search for the business
      type RankingEntry = {
        place_id?: string;
        cid?: string;
        feature_id?: string;
        business_name?: string;
        position: number;
        latitude?: number;
        longitude?: number;
      };

      let foundBy = '';
      let matchedItem: RankingEntry | null = null;

      for (const r of result.rankings as RankingEntry[]) {
        if (searchCid && r.cid === searchCid) { foundBy = 'cid'; matchedItem = r; break; }
        if (searchPlaceId && r.place_id === searchPlaceId) { foundBy = 'place_id'; matchedItem = r; break; }
      }

      if (!matchedItem && searchName) {
        for (const r of result.rankings as RankingEntry[]) {
          if (r.business_name) {
            const rName = r.business_name.toLowerCase().trim();
            if (rName === searchNameLower || rName.includes(searchNameLower) || searchNameLower.includes(rName)) {
              foundBy = 'name_lenient';
              matchedItem = r;
              break;
            }
          }
        }
      }

      if (matchedItem) {
        pointReport.push({
          point_index: i,
          status: 'FOUND',
          matched_by: foundBy,
          position: matchedItem.position,
          stored_place_id: matchedItem.place_id,
          stored_cid: matchedItem.cid,
          stored_name: matchedItem.business_name,
          stored_feature_id: matchedItem.feature_id,
        });
      } else {
        // Show what identifiers the top 5 results have for debugging
        const top5 = (result.rankings as RankingEntry[]).slice(0, 5).map((r: RankingEntry) => ({
          pos: r.position,
          name: r.business_name,
          place_id: r.place_id,
          cid: r.cid,
          feature_id: r.feature_id,
        }));

        // Deep search: any partial name match in ALL rankings
        const partialMatches = (result.rankings as RankingEntry[]).filter((r: RankingEntry) => {
          if (!r.business_name || !searchName) return false;
          const rName = r.business_name.toLowerCase();
          // Check for any word from the search name
          const searchWords = searchNameLower.split(/\s+/);
          return searchWords.some(w => w.length > 2 && rName.includes(w));
        }).map((r: RankingEntry) => ({
          pos: r.position,
          name: r.business_name,
          place_id: r.place_id,
          cid: r.cid,
        }));

        pointReport.push({
          point_index: i,
          status: 'NOT_FOUND',
          rankings_count: result.rankings.length,
          top_5: top5,
          partial_name_matches: partialMatches,
        });
      }
    }

    const summary = {
      scan_id: latestScan.id,
      keyword,
      total_grid_points: totalPoints,
      active_points: activePoints,
      scan_results_for_keyword: kwResults.length,
      missing_scan_data: pointReport.filter(p => p.status === 'NO_SCAN_DATA').length,
      empty_rankings: pointReport.filter(p => p.status === 'EMPTY_RANKINGS').length,
      found: pointReport.filter(p => p.status === 'FOUND').length,
      not_found: pointReport.filter(p => p.status === 'NOT_FOUND').length,
    };

    return NextResponse.json({ summary, points: pointReport });
  } catch (error: unknown) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
