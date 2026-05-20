'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calculator, Info } from 'lucide-react';

/**
 * DataForSEO Google Maps SERP pricing.
 *
 * The app sends `depth: 100` per task (see `createMapsTasks` in
 * `src/lib/api/dataforseo.ts`). DataForSEO returns 20 results per "page"
 * and bills $0.0006 per page on the Standard queue, normal priority.
 * 100 / 20 = 5 SERPs (pages) per keyword per active grid point.
 *
 * If you change `depth` in dataforseo.ts, update SERPS_PER_TASK here too.
 */
export const SERPS_PER_TASK = 5;
export const PRICE_PER_SERP_USD = 0.0006;
export const PRICE_NOTE_DATE = '19th May 2026';

interface Props {
  activePoints: number;
  keywordCount: number;
}

export function ScanCostEstimator({ activePoints, keywordCount }: Props) {
  const tasks = activePoints * keywordCount;
  const serps = tasks * SERPS_PER_TASK;
  const cost = serps * PRICE_PER_SERP_USD;

  // Format: 4 d.p. for tiny totals so a single keyword is still readable.
  const formattedCost =
    cost === 0
      ? '$0.00'
      : cost < 0.01
        ? `$${cost.toFixed(4)}`
        : `$${cost.toFixed(2)}`;

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-slate-100 flex items-center gap-2 text-base">
          <Calculator className="h-4 w-4 text-slate-400" />
          Estimated scan cost
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <Stat label="Active points" value={activePoints.toLocaleString()} />
          <Stat label="Keywords" value={keywordCount.toLocaleString()} />
          <Stat
            label="SERPs"
            value={serps.toLocaleString()}
            sub={`${tasks.toLocaleString()} tasks × ${SERPS_PER_TASK}`}
          />
          <Stat
            label="Estimated cost"
            value={formattedCost}
            highlight
          />
        </div>

        <div className="text-xs text-slate-500 leading-relaxed pt-1 border-t border-slate-800/60">
          <div className="flex items-start gap-1.5">
            <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
            <span>
              Calculation: <span className="text-slate-400">active points × keywords × {SERPS_PER_TASK} SERPs × ${PRICE_PER_SERP_USD.toFixed(4)}</span>.
              We request the top 100 results per keyword per point, which
              DataForSEO bills as {SERPS_PER_TASK} SERPs (20 results per page).
              Price of ${PRICE_PER_SERP_USD.toFixed(4)} per SERP correct as at {PRICE_NOTE_DATE}.
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({
  label,
  value,
  sub,
  highlight = false,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div
        className={
          highlight
            ? 'text-lg font-semibold text-emerald-400'
            : 'text-lg font-semibold text-slate-100'
        }
      >
        {value}
      </div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}
