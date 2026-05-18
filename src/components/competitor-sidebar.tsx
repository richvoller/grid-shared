'use client';

import { useMemo, useState } from 'react';
import {
  Star, MapPin, Tag, ArrowLeft, Clock, CheckCircle2, XCircle, Copy, ExternalLink,
  Image as ImageIcon, Phone, Globe, Hash, Trophy, Medal, Crosshair, Target,
  TrendingUp, IdCard, Activity,
} from 'lucide-react';
import { RankingItem } from '@/types';
import { computeWeightedVisibility } from '@/lib/utils/visibility';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ScanResult {
  point_index: number;
  keyword: string;
  rankings: RankingItem[];
}

interface CompetitorSidebarProps {
  scanResults: ScanResult[];
  selectedKeyword: string;
  selectedPointIndex: number;
  targetPlaceId: string;
  targetName: string;
  totalActivePoints: number;
  scanCompletedAt?: string | null;
  onCompetitorSelect?: (item: RankingItem | null) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isTargetBusiness(item: RankingItem, targetPlaceId: string, targetName: string): boolean {
  if (targetPlaceId && item.place_id === targetPlaceId) return true;
  if (targetName && item.business_name) {
    const a = item.business_name.toLowerCase().trim();
    const b = targetName.toLowerCase().trim();
    return a.includes(b) || b.includes(a);
  }
  return false;
}

function rankAccent(rank: number): { text: string; bg: string; ring: string; chip: string } {
  if (rank === 1) return { text: 'text-amber-300', bg: 'bg-amber-500/10', ring: 'ring-amber-500/40', chip: 'bg-amber-500/20 text-amber-300' };
  if (rank === 2) return { text: 'text-slate-200', bg: 'bg-slate-400/10', ring: 'ring-slate-400/40', chip: 'bg-slate-400/20 text-slate-200' };
  if (rank === 3) return { text: 'text-orange-300', bg: 'bg-orange-500/10', ring: 'ring-orange-500/40', chip: 'bg-orange-500/20 text-orange-300' };
  if (rank <= 10) return { text: 'text-cyan-300', bg: 'bg-cyan-500/10', ring: 'ring-cyan-500/30', chip: 'bg-cyan-500/15 text-cyan-300' };
  if (rank <= 20) return { text: 'text-violet-300', bg: 'bg-violet-500/10', ring: 'ring-violet-500/30', chip: 'bg-violet-500/15 text-violet-300' };
  return { text: 'text-rose-300', bg: 'bg-rose-500/10', ring: 'ring-rose-500/30', chip: 'bg-rose-500/15 text-rose-300' };
}

function findInRankings(
  rankings: RankingItem[],
  ref: { cid?: string; place_id?: string; feature_id?: string; business_name?: string },
): RankingItem | undefined {
  if (ref.cid) {
    const m = rankings.find(r => r.cid && r.cid === ref.cid);
    if (m) return m;
  }
  if (ref.place_id) {
    const m = rankings.find(r => r.place_id && r.place_id === ref.place_id);
    if (m) return m;
  }
  if (ref.feature_id) {
    const m = rankings.find(r => r.feature_id && r.feature_id === ref.feature_id);
    if (m) return m;
  }
  if (ref.business_name) {
    const refName = ref.business_name.toLowerCase().trim();
    const m = rankings.find(r => {
      if (!r.business_name) return false;
      const rName = r.business_name.toLowerCase().trim();
      return rName === refName || rName.includes(refName) || refName.includes(rName);
    });
    if (m) return m;
  }
  return undefined;
}

function collectRanks(
  scanResults: ScanResult[],
  keyword: string,
  ref: { cid?: string; place_id?: string; feature_id?: string; business_name?: string },
): { ranks: Array<number | null>; appearances: number; totalPoints: number } {
  const kwResults = scanResults.filter(r => r.keyword === keyword);
  const ranks: Array<number | null> = [];
  let appearances = 0;
  for (const row of kwResults) {
    if (!row.rankings) { ranks.push(null); continue; }
    const match = findInRankings(row.rankings, ref);
    if (match) { ranks.push(match.position); appearances++; }
    else { ranks.push(null); }
  }
  return { ranks, appearances, totalPoints: kwResults.length };
}

function getOpenStatus(workHours: Record<string, unknown> | null | undefined, _scanTime?: string | null): 'open' | 'closed' | 'unknown' {
  if (!workHours) return 'unknown';
  if (typeof workHours.current_status === 'string') {
    const status = workHours.current_status.toLowerCase();
    if (status.includes('open')) return 'open';
    if (status.includes('closed')) return 'closed';
  }
  const timetable = workHours.timetable as Record<string, Array<{ open?: { hour?: number; minute?: number }; close?: { hour?: number; minute?: number } }>> | undefined;
  if (!timetable || typeof timetable !== 'object' || !_scanTime) return 'unknown';
  const scanDate = new Date(_scanTime);
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const scanDay = dayNames[scanDate.getUTCDay()];
  const scanMins = scanDate.getUTCHours() * 60 + scanDate.getUTCMinutes();
  const todayHours = timetable[scanDay];
  if (!todayHours || !Array.isArray(todayHours) || todayHours.length === 0) return 'closed';
  for (const slot of todayHours) {
    const openMins = (slot.open?.hour || 0) * 60 + (slot.open?.minute || 0);
    const closeMins = (slot.close?.hour || 0) * 60 + (slot.close?.minute || 0);
    if (scanMins >= openMins && scanMins < closeMins) return 'open';
  }
  return 'closed';
}

function formatWorkHours(workHours: Record<string, unknown> | null | undefined): string {
  if (!workHours) return 'Not available';
  const timetable = workHours.timetable as Record<string, Array<{ open?: { hour?: number; minute?: number }; close?: { hour?: number; minute?: number } }>> | undefined;
  if (!timetable || typeof timetable !== 'object' || Object.keys(timetable).length === 0) return 'Not available';
  const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const dayAbbr: Record<string, string> = { monday: 'Mo', tuesday: 'Tu', wednesday: 'We', thursday: 'Th', friday: 'Fr', saturday: 'Sa', sunday: 'Su' };
  const entries: string[] = [];
  for (const day of dayNames) {
    const slots = timetable[day];
    if (slots && Array.isArray(slots) && slots.length > 0) {
      for (const h of slots) {
        const open = `${String(h.open?.hour || 0).padStart(2, '0')}:${String(h.open?.minute || 0).padStart(2, '0')}`;
        const close = `${String(h.close?.hour || 0).padStart(2, '0')}:${String(h.close?.minute || 0).padStart(2, '0')}`;
        entries.push(`${dayAbbr[day]} ${open}-${close}`);
      }
    }
  }
  const uniqueSchedules = new Map<string, string[]>();
  for (const entry of entries) {
    const parts = entry.split(' ');
    const day = parts[0];
    const time = parts.slice(1).join(' ');
    if (!uniqueSchedules.has(time)) uniqueSchedules.set(time, []);
    uniqueSchedules.get(time)!.push(day);
  }
  return Array.from(uniqueSchedules.entries())
    .map(([time, days]) => {
      if (days.length > 2) return `${days[0]}–${days[days.length - 1]} · ${time}`;
      return `${days.join(', ')} · ${time}`;
    })
    .join('\n');
}

// ─── Atoms ───────────────────────────────────────────────────────────────────

function StarRating({ rating, count, size = 'sm' }: { rating: number; count: number; size?: 'sm' | 'md' }) {
  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.3;
  const emptyStars = Math.max(0, 5 - fullStars - (hasHalf ? 1 : 0));
  const iconClass = size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  return (
    <div className="flex items-center gap-1">
      <span className={`font-semibold text-amber-300 ${size === 'md' ? 'text-sm' : 'text-xs'}`}>
        {rating > 0 ? rating.toFixed(1) : '—'}
      </span>
      <div className="flex">
        {Array.from({ length: fullStars }).map((_, i) => (
          <Star key={`f-${i}`} className={`${iconClass} fill-amber-300 text-amber-300`} />
        ))}
        {hasHalf && <Star key="half" className={`${iconClass} fill-amber-300/50 text-amber-300`} />}
        {Array.from({ length: emptyStars }).map((_, i) => (
          <Star key={`e-${i}`} className={`${iconClass} text-slate-600`} />
        ))}
      </div>
      <span className={`text-slate-500 ${size === 'md' ? 'text-xs' : 'text-[11px]'}`}>({count})</span>
    </div>
  );
}

function CopyButton({ value, title }: { value: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className="p-1 rounded hover:bg-slate-700/60 transition-colors"
      title={title || 'Copy'}
    >
      {copied
        ? <CheckCircle2 className="h-3 w-3 text-emerald-400" />
        : <Copy className="h-3 w-3 text-slate-400" />}
    </button>
  );
}

// ─── Podium Card (Top 3) ─────────────────────────────────────────────────────

function PodiumCard({
  item, rank, isTarget, onClick,
}: { item: RankingItem; rank: 1 | 2 | 3; isTarget: boolean; onClick: () => void }) {
  const accent = rankAccent(rank);
  const Icon = rank === 1 ? Trophy : Medal;

  return (
    <button
      onClick={onClick}
      className={`
        group relative w-full text-left rounded-lg overflow-hidden
        ${accent.bg} ring-1 ${accent.ring}
        hover:ring-2 transition-all
        ${isTarget ? 'outline outline-1 outline-cyan-400/60' : ''}
      `}
    >
      <div className="flex items-stretch">
        {/* Left rail with medal + huge rank */}
        <div className={`flex flex-col items-center justify-center px-3 py-2.5 ${accent.text} border-r border-white/5`}>
          <Icon className="h-3.5 w-3.5 mb-0.5" />
          <span className="text-2xl font-black leading-none tabular-nums">{rank}</span>
        </div>
        {/* Body */}
        <div className="flex-1 min-w-0 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-sm text-slate-50 truncate">{item.business_name}</span>
            {isTarget && (
              <span className="flex-shrink-0 text-[9px] font-bold tracking-wider bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded uppercase">
                You
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <StarRating rating={item.review_score || 0} count={item.review_count || 0} />
            {item.is_claimed && <CheckCircle2 className="h-3 w-3 text-emerald-400/80" />}
          </div>
          {item.category && (
            <div className="mt-0.5 text-[11px] text-slate-400 truncate">{item.category}</div>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Compact Row (Ranks 4+) ──────────────────────────────────────────────────

function RankRow({
  item, isTarget, onClick,
}: { item: RankingItem; isTarget: boolean; onClick: () => void }) {
  const accent = rankAccent(item.position);

  return (
    <button
      onClick={onClick}
      className={`
        w-full group flex items-center gap-3 px-3 py-2 text-left
        border-l-2 border-transparent hover:border-l-cyan-500/60
        hover:bg-slate-800/60 transition-colors
        ${isTarget ? 'bg-cyan-500/5 border-l-cyan-400' : ''}
      `}
    >
      <span className={`flex-shrink-0 inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 rounded font-bold text-xs tabular-nums ${accent.chip}`}>
        {item.position}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm text-slate-100 truncate">{item.business_name}</span>
          {isTarget && (
            <span className="flex-shrink-0 text-[9px] font-bold tracking-wider bg-cyan-500/20 text-cyan-300 px-1 py-0.5 rounded uppercase">You</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
          {item.review_score ? (
            <span className="inline-flex items-center gap-0.5">
              <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
              <span className="text-slate-400">{item.review_score}</span>
              {item.review_count != null && <span>({item.review_count})</span>}
            </span>
          ) : null}
          {item.category && (
            <span className="truncate">{item.category}</span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Detail Panel: Tabs ──────────────────────────────────────────────────────

type TabKey = 'overview' | 'coverage' | 'profile' | 'ids';

function TabButton({
  active, onClick, icon: Icon, label,
}: { active: boolean; onClick: () => void; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`
        flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium
        border-b-2 transition-colors
        ${active
          ? 'border-cyan-400 text-cyan-300 bg-slate-800/40'
          : 'border-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/30'}
      `}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function VisibilityBar({ pct }: { pct: number }) {
  const color = pct >= 60 ? 'from-emerald-500 to-cyan-400' : pct >= 30 ? 'from-amber-500 to-orange-400' : 'from-rose-500 to-violet-500';
  return (
    <div className="relative h-2 rounded-full bg-slate-700/60 overflow-hidden">
      <div
        className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${color}`}
        style={{ width: `${Math.max(2, pct)}%` }}
      />
    </div>
  );
}

function FieldRow({
  icon: Icon, label, children,
}: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 py-2.5 border-b border-slate-800/70">
      <div className="flex items-center gap-1.5 w-[88px] flex-shrink-0 pt-0.5">
        <Icon className="h-3 w-3 text-slate-500" />
        <span className="text-[11px] uppercase tracking-wider text-slate-500">{label}</span>
      </div>
      <div className="flex-1 min-w-0 text-xs text-slate-200 break-words">{children}</div>
    </div>
  );
}

function CompetitorDetailPanel({
  item, isTarget, appearances, totalPoints, visibilityPct, scanCompletedAt, onBack,
}: {
  item: RankingItem;
  isTarget: boolean;
  appearances: number;
  totalPoints: number;
  visibilityPct: number;
  scanCompletedAt?: string | null;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<TabKey>('overview');
  const openStatus = getOpenStatus(item.work_hours, scanCompletedAt);
  const hoursStr = formatWorkHours(item.work_hours);
  const allCategories = [item.category, ...(item.additional_categories || [])].filter(Boolean) as string[];
  const coveragePct = totalPoints > 0 ? Math.round((appearances / totalPoints) * 100) : 0;
  const accent = rankAccent(item.position);
  const mapsUrl = item.cid ? `https://maps.google.com/?cid=${item.cid}` : null;
  const placeUrl = item.place_id ? `https://local.google.com/place?id=${item.place_id}` : null;
  const websiteHref = item.website ? (item.website.startsWith('http') ? item.website : `https://${item.website}`) : null;

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      {/* Back bar */}
      <button
        onClick={onBack}
        className="px-3 py-2 border-b border-slate-800 flex items-center gap-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 transition-colors flex-shrink-0"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span className="text-xs uppercase tracking-wider">Back to leaderboard</span>
      </button>

      {/* Hero card — distinctive look: rank-tinted gradient, big rank chip, name */}
      <div className={`relative px-4 pt-4 pb-3 border-b border-slate-800 ${accent.bg}`}>
        {/* decorative crosshair */}
        <Crosshair className={`absolute right-3 top-3 h-16 w-16 opacity-[0.06] ${accent.text}`} />
        <div className="flex items-start gap-3 relative">
          <div className={`flex-shrink-0 flex flex-col items-center justify-center min-w-[60px] h-[60px] rounded-lg ring-1 ${accent.ring} ${accent.bg} backdrop-blur`}>
            <span className="text-[9px] uppercase tracking-wider text-slate-500">Rank</span>
            <span className={`text-2xl font-black tabular-nums leading-none ${accent.text}`}>#{item.position}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-bold text-base text-slate-50 leading-tight">{item.business_name}</h3>
              {isTarget && (
                <span className="text-[9px] font-bold tracking-wider bg-cyan-500/20 text-cyan-300 px-1.5 py-0.5 rounded uppercase">You</span>
              )}
            </div>
            {item.address && (
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">{item.address}</p>
            )}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {item.is_claimed != null && (
                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                  item.is_claimed
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                }`}>
                  {item.is_claimed ? <CheckCircle2 className="h-2.5 w-2.5" /> : <XCircle className="h-2.5 w-2.5" />}
                  {item.is_claimed ? 'Claimed' : 'Unclaimed'}
                </span>
              )}
              {openStatus !== 'unknown' && (
                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                  openStatus === 'open'
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : 'bg-orange-500/10 text-orange-300 border-orange-500/30'
                }`}>
                  <Clock className="h-2.5 w-2.5" />
                  {openStatus === 'open' ? 'Open at scan' : 'Closed at scan'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 flex-shrink-0">
        <TabButton active={tab === 'overview'} onClick={() => setTab('overview')} icon={Activity} label="Overview" />
        <TabButton active={tab === 'coverage'} onClick={() => setTab('coverage')} icon={TrendingUp} label="Coverage" />
        <TabButton active={tab === 'profile'} onClick={() => setTab('profile')} icon={Phone} label="Profile" />
        <TabButton active={tab === 'ids'} onClick={() => setTab('ids')} icon={IdCard} label="IDs" />
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {tab === 'overview' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-800 bg-slate-800/30 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Reviews</div>
                <StarRating rating={item.review_score || 0} count={item.review_count || 0} size="md" />
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-800/30 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Photos</div>
                <div className="flex items-center gap-1.5 text-slate-100 font-semibold">
                  <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                  <span className="tabular-nums">{item.total_photos || 0}</span>
                </div>
              </div>
            </div>

            {allCategories.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">Categories</div>
                <div className="flex flex-wrap gap-1">
                  {allCategories.map((cat, i) => (
                    <span key={i} className={`text-[11px] px-2 py-0.5 rounded-full border ${
                      i === 0
                        ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30 font-medium'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}>
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {hoursStr !== 'Not available' && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1.5">
                  <Clock className="h-3 w-3" /> Hours
                  {openStatus !== 'unknown' && (
                    <span className={`ml-1 normal-case tracking-normal text-[10px] ${openStatus === 'open' ? 'text-emerald-400' : 'text-orange-400'}`}>
                      · was {openStatus} at scan
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 whitespace-pre-line leading-relaxed font-mono bg-slate-800/30 border border-slate-800 rounded-md p-2">
                  {hoursStr}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'coverage' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-800 bg-slate-800/30 p-3">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-[10px] uppercase tracking-wider text-slate-500">Weighted Visibility</span>
                <span className="text-2xl font-black text-cyan-300 tabular-nums">{visibilityPct}<span className="text-sm text-slate-500">%</span></span>
              </div>
              <VisibilityBar pct={visibilityPct} />
              <div className="mt-2 text-[11px] text-slate-500 leading-snug">
                CTR-weighted attention captured across all scanned grid points for this keyword.
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-800/30 p-3">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-[10px] uppercase tracking-wider text-slate-500">Geo Coverage</span>
                <span className="text-sm text-slate-200 tabular-nums">
                  <span className="font-bold text-slate-50">{appearances}</span>
                  <span className="text-slate-500"> / {totalPoints}</span>
                  <span className="ml-2 text-slate-400">({coveragePct}%)</span>
                </span>
              </div>
              <VisibilityBar pct={coveragePct} />
              <div className="mt-2 text-[11px] text-slate-500 leading-snug">
                Number of grid points where this business appeared in the local pack.
              </div>
            </div>

            <FieldRow icon={MapPin} label="Position">
              <span className={`font-bold tabular-nums ${accent.text}`}>#{item.position}</span>
              <span className="text-slate-500"> at the selected point</span>
            </FieldRow>
          </div>
        )}

        {tab === 'profile' && (
          <div>
            {item.address && (
              <FieldRow icon={MapPin} label="Address">
                <div className="flex items-start gap-1">
                  <span className="flex-1">{item.address}</span>
                  <CopyButton value={item.address} />
                </div>
              </FieldRow>
            )}
            {item.phone && (
              <FieldRow icon={Phone} label="Phone">
                <div className="flex items-start gap-1">
                  <a href={`tel:${item.phone}`} className="flex-1 text-cyan-300 hover:text-cyan-200">{item.phone}</a>
                  <CopyButton value={item.phone} />
                </div>
              </FieldRow>
            )}
            {websiteHref && (
              <FieldRow icon={Globe} label="Website">
                <div className="flex items-start gap-1">
                  <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="flex-1 text-cyan-300 hover:text-cyan-200 truncate">
                    {item.website}
                  </a>
                  <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-slate-700/60">
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                  <CopyButton value={item.website || ''} />
                </div>
              </FieldRow>
            )}
            {item.url && (
              <FieldRow icon={Star} label="Reviews URL">
                <div className="flex items-start gap-1">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex-1 text-cyan-300 hover:text-cyan-200 truncate">
                    {item.url}
                  </a>
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-slate-700/60">
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                  <CopyButton value={item.url} />
                </div>
              </FieldRow>
            )}
            {!item.phone && !websiteHref && !item.url && !item.address && (
              <div className="text-center text-slate-500 text-xs py-6">No profile contact details available.</div>
            )}
          </div>
        )}

        {tab === 'ids' && (
          <div>
            {item.place_id && (
              <FieldRow icon={Hash} label="Place ID">
                <div className="flex items-start gap-1">
                  <span className="flex-1 font-mono text-[11px]">{item.place_id}</span>
                  <CopyButton value={item.place_id} />
                </div>
              </FieldRow>
            )}
            {item.cid && (
              <FieldRow icon={Hash} label="CID">
                <div className="flex items-start gap-1">
                  <span className="flex-1 font-mono text-[11px]">{item.cid}</span>
                  <CopyButton value={item.cid} />
                </div>
              </FieldRow>
            )}
            {item.feature_id && (
              <FieldRow icon={Hash} label="Feature ID">
                <div className="flex items-start gap-1">
                  <span className="flex-1 font-mono text-[11px]">{item.feature_id}</span>
                  <CopyButton value={item.feature_id} />
                </div>
              </FieldRow>
            )}
            {mapsUrl && (
              <FieldRow icon={MapPin} label="Maps URL">
                <div className="flex items-start gap-1">
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex-1 text-cyan-300 hover:text-cyan-200 truncate">{mapsUrl}</a>
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-slate-700/60">
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                  <CopyButton value={mapsUrl} />
                </div>
              </FieldRow>
            )}
            {placeUrl && (
              <FieldRow icon={Globe} label="Google URL">
                <div className="flex items-start gap-1">
                  <a href={placeUrl} target="_blank" rel="noopener noreferrer" className="flex-1 text-cyan-300 hover:text-cyan-200 truncate">{placeUrl}</a>
                  <a href={placeUrl} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-slate-700/60">
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                  <CopyButton value={placeUrl} />
                </div>
              </FieldRow>
            )}
            {item.latitude != null && item.longitude != null && (
              <FieldRow icon={Crosshair} label="Coords">
                <span className="font-mono text-[11px]">{item.latitude.toFixed(6)}, {item.longitude.toFixed(6)}</span>
              </FieldRow>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Sidebar Component ─────────────────────────────────────────────────

export default function CompetitorSidebar({
  scanResults,
  selectedKeyword,
  selectedPointIndex,
  targetPlaceId,
  targetName,
  totalActivePoints,
  scanCompletedAt,
  onCompetitorSelect,
}: CompetitorSidebarProps) {
  const [selectedItem, setSelectedItem] = useState<RankingItem | null>(null);

  const selectCompetitor = (item: RankingItem | null) => {
    setSelectedItem(item);
    if (!item || !isTargetBusiness(item, targetPlaceId, targetName)) {
      onCompetitorSelect?.(item);
    } else {
      onCompetitorSelect?.(null);
    }
  };

  const pointRankings = useMemo(() => {
    const result = scanResults.find(
      r => r.point_index === selectedPointIndex && r.keyword === selectedKeyword
    );
    if (!result?.rankings) return [];
    return [...result.rankings].sort((a, b) => a.position - b.position);
  }, [scanResults, selectedPointIndex, selectedKeyword]);

  const targetItem = pointRankings.find(r => isTargetBusiness(r, targetPlaceId, targetName));

  const selectedStats = useMemo(() => {
    if (!selectedItem) return { appearances: 0, totalPoints: 0, visibilityPct: 0 };
    const { ranks, appearances, totalPoints } = collectRanks(scanResults, selectedKeyword, {
      cid: selectedItem.cid,
      place_id: selectedItem.place_id,
      feature_id: selectedItem.feature_id,
      business_name: selectedItem.business_name,
    });
    return {
      appearances,
      totalPoints,
      visibilityPct: computeWeightedVisibility(ranks),
    };
  }, [selectedItem, scanResults, selectedKeyword]);

  if (selectedItem) {
    return (
      <CompetitorDetailPanel
        item={selectedItem}
        isTarget={isTargetBusiness(selectedItem, targetPlaceId, targetName)}
        appearances={selectedStats.appearances}
        totalPoints={totalActivePoints}
        visibilityPct={selectedStats.visibilityPct}
        scanCompletedAt={scanCompletedAt}
        onBack={() => selectCompetitor(null)}
      />
    );
  }

  // ─── Leaderboard View ─────────────────────────────────────────────────────
  const top3 = pointRankings.slice(0, 3);
  const rest = pointRankings.slice(3);
  const targetInTop3 = targetItem && top3.some(r => r === targetItem);

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      {/* Header — distinct: stamped point ID + keyword chip */}
      <div className="relative px-4 py-3 border-b border-slate-800 flex-shrink-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 via-transparent to-violet-500/5 pointer-events-none" />
        <div className="relative flex items-center gap-3">
          <div className="flex flex-col items-center justify-center w-12 h-12 rounded-lg bg-slate-800 border border-slate-700">
            <span className="text-[8px] uppercase tracking-wider text-slate-500 leading-none">Point</span>
            <span className="font-black text-lg text-cyan-300 leading-none tabular-nums mt-0.5">{selectedPointIndex + 1}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              <h3 className="font-bold text-sm text-slate-50 uppercase tracking-wider">Leaderboard</h3>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
                <Tag className="h-2.5 w-2.5" />
                {selectedKeyword || '—'}
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {pointRankings.length} result{pointRankings.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {pointRankings.length === 0 && (
        <div className="flex-1 flex items-center justify-center px-6 text-center">
          <div>
            <Crosshair className="h-8 w-8 text-slate-700 mx-auto mb-2" />
            <p className="text-sm text-slate-400">No scan data for this point yet.</p>
            <p className="text-xs text-slate-600 mt-1">Run a scan to populate the leaderboard.</p>
          </div>
        </div>
      )}

      {pointRankings.length > 0 && (
        <div className="flex-1 overflow-y-auto">
          {/* Podium */}
          {top3.length > 0 && (
            <div className="px-3 py-3 space-y-2 border-b border-slate-800">
              <div className="flex items-center gap-1.5 px-1 mb-1">
                <Medal className="h-3 w-3 text-amber-300" />
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Podium</span>
              </div>
              {top3.map((item, i) => (
                <PodiumCard
                  key={item.place_id || item.business_name}
                  item={item}
                  rank={(i + 1) as 1 | 2 | 3}
                  isTarget={isTargetBusiness(item, targetPlaceId, targetName)}
                  onClick={() => selectCompetitor(item)}
                />
              ))}
            </div>
          )}

          {/* "Your business" callout if not in top 3 */}
          {targetItem && !targetInTop3 && (
            <div className="px-3 py-3 border-b border-slate-800 bg-cyan-500/5">
              <div className="flex items-center gap-1.5 px-1 mb-1.5">
                <Target className="h-3 w-3 text-cyan-300" />
                <span className="text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">Your position</span>
              </div>
              <button
                onClick={() => selectCompetitor(targetItem)}
                className="w-full text-left rounded-lg overflow-hidden ring-1 ring-cyan-400/40 bg-slate-900/60 hover:ring-cyan-400/70 transition-all"
              >
                <div className="flex items-stretch">
                  <div className="flex flex-col items-center justify-center px-3 py-2 text-cyan-300 border-r border-cyan-500/20">
                    <Target className="h-3 w-3 mb-0.5" />
                    <span className="text-2xl font-black leading-none tabular-nums">{targetItem.position}</span>
                  </div>
                  <div className="flex-1 min-w-0 px-3 py-2">
                    <div className="text-sm font-semibold text-slate-50 truncate">{targetItem.business_name}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <StarRating rating={targetItem.review_score || 0} count={targetItem.review_count || 0} />
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Rest of leaderboard */}
          {rest.length > 0 && (
            <div>
              <div className="px-4 pt-3 pb-1.5 flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Ranks 4–{pointRankings.length}</span>
              </div>
              <div className="divide-y divide-slate-800/70">
                {rest.map((item) => (
                  <RankRow
                    key={item.place_id || item.business_name}
                    item={item}
                    isTarget={isTargetBusiness(item, targetPlaceId, targetName)}
                    onClick={() => selectCompetitor(item)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
