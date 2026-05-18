/**
 * Estimated click-through-rate (CTR) by rank position for Google local
 * pack / Maps results. Values are rough industry estimates (Petrescu,
 * Backlinko, etc.) used to weight a business's "visibility" across a
 * geo-grid of result sets.
 *
 * Index 0 is unused so we can address by rank directly (CTR[1] etc).
 */
const CTR: ReadonlyArray<number> = [
  0,
  // 1   2     3     4     5     6     7     8     9    10
  0.333, 0.220, 0.132, 0.080, 0.054, 0.040, 0.030, 0.024, 0.020, 0.016,
  // 11  12    13    14    15    16    17    18    19    20
  0.012, 0.010, 0.008, 0.007, 0.006, 0.005, 0.004, 0.0035, 0.003, 0.0025,
];

/** Tail CTR for positions outside the top 20 but still in the result set. */
const TAIL_CTR = 0.001;

/** Maximum per-point weight — i.e. CTR at rank 1. */
const MAX_CTR = CTR[1];

/**
 * Convert a single rank (number, '?', '21+'/'100+' style label, null/undefined)
 * into a 0..1 share of attention captured at that point.
 *
 *  - rank 1               → 1.0  (full share)
 *  - rank N (2..20)       → CTR[N] / CTR[1]
 *  - rank > 20            → tail weight (still visible)
 *  - not found / no data  → 0
 */
export function ctrWeightForRank(rank: number | string | null | undefined): number {
  if (rank == null) return 0;
  if (typeof rank === 'number') {
    if (!Number.isFinite(rank) || rank < 1) return 0;
    if (rank <= 20) return CTR[Math.floor(rank)] / MAX_CTR;
    return TAIL_CTR / MAX_CTR;
  }
  // Strings like "100+" or "?" mean "not found in returned rankings"
  return 0;
}

/**
 * Compute a CTR-weighted visibility score (0..100) for a business over a set
 * of grid points. `ranks` should contain one entry per active grid point
 * (null/undefined for points where the business does not appear).
 *
 * The score answers: "of the maximum attention obtainable across this grid
 * (rank 1 everywhere), what share did this business actually capture?"
 */
export function computeWeightedVisibility(ranks: ReadonlyArray<number | string | null | undefined>): number {
  if (!ranks || ranks.length === 0) return 0;
  let total = 0;
  for (const r of ranks) total += ctrWeightForRank(r);
  return Math.round((total / ranks.length) * 100);
}

/** Minimal shape of a ranking row from `scan_results.rankings` we care about. */
interface MinimalRankingItem {
  position: number;
  business_name?: string;
  place_id?: string;
}

/** Minimal shape of a `scan_results` row. */
interface MinimalScanResultRow {
  keyword?: string | null;
  rankings: MinimalRankingItem[] | null;
}

/**
 * Compute the CTR-weighted visibility for a target business across every grid
 * point and keyword in a scan. Averages the per-keyword visibility scores.
 *
 *   - results: all `scan_results` rows for a single scan
 *   - target:  identifiers for the business to score (place_id and/or name)
 *
 * Returns 0..100, or null if there were no results / no keywords to score.
 */
export function computeScanVisibility(
  results: ReadonlyArray<MinimalScanResultRow> | null | undefined,
  target: { placeId?: string | null; name?: string | null },
): number | null {
  if (!results || results.length === 0) return null;

  const placeId = target.placeId || undefined;
  const name = target.name ? target.name.toLowerCase().trim() : undefined;

  const matches = (item: MinimalRankingItem): boolean => {
    if (placeId && item.place_id === placeId) return true;
    if (name && item.business_name) {
      const a = item.business_name.toLowerCase().trim();
      return a.includes(name) || name.includes(a);
    }
    return false;
  };

  const byKeyword = new Map<string, Array<MinimalRankingItem[]>>();
  for (const r of results) {
    const kw = r.keyword || '__default__';
    const list = byKeyword.get(kw) || [];
    list.push(r.rankings || []);
    byKeyword.set(kw, list);
  }

  const perKeyword: number[] = [];
  for (const [, pointRankings] of byKeyword) {
    const ranks = pointRankings.map((rankings) => {
      if (!rankings || rankings.length === 0) return null;
      const m = rankings.find(matches);
      return m ? m.position : null;
    });
    perKeyword.push(computeWeightedVisibility(ranks));
  }

  if (perKeyword.length === 0) return null;
  return Math.round(perKeyword.reduce((a, b) => a + b, 0) / perKeyword.length);
}
