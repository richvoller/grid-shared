'use client';

import { use, useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Play, Settings, PanelLeftClose, PanelLeftOpen, X, Eye } from 'lucide-react';
import { useJsApiLoader } from '@react-google-maps/api';
import dynamic from 'next/dynamic';
import CompetitorSidebar from '@/components/competitor-sidebar';
import { RankingItem } from '@/types';

const GridMap = dynamic(() => import('@/components/ui/map'), { ssr: false });

const libraries: ("places" | "drawing" | "geometry" | "visualization")[] = ['places'];

interface GridData {
  id: string;
  name: string;
  grid_size: number;
  radius_meters: number;
  keywords: string[];
  center_lat: number;
  center_lng: number;
  created_at: string;
  place_id: string;
  points: { lat: number; lng: number; active: boolean; label?: string; rank?: number | string | null }[];
}

interface ScanResult {
  id: string;
  point_index: number;
  lat: number;
  lng: number;
  keyword: string;
  rankings: RankingItem[];
}

interface ScanData {
  id: string;
  status: string;
  visibility_score: number | null;
  completed_at: string | null;
}

export default function GridDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const gridId = resolvedParams.id;
  
  const [grid, setGrid] = useState<GridData | null>(null);
  const [latestScan, setLatestScan] = useState<ScanData | null>(null);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedKeyword, setSelectedKeyword] = useState<string>('');
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [selectedPointIndex, setSelectedPointIndex] = useState<number>(-1);
  const [viewedCompetitor, setViewedCompetitor] = useState<RankingItem | null>(null);
  const [isStartingScan, setIsStartingScan] = useState(false);

  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
    libraries
  });

  useEffect(() => {
    const fetchGrid = async () => {
      try {
        const response = await fetch(`/api/grids/${gridId}`);
        const data = await response.json();
        if (response.ok && data.grid) {
          setGrid(data.grid);
          if (data.grid.keywords?.length > 0) {
            setSelectedKeyword(data.grid.keywords[0]);
          }
          if (data.latestScan) setLatestScan(data.latestScan);
          if (data.scanResults) setScanResults(data.scanResults);
          // Default selected point to center of grid
          if (data.grid.points?.length > 0) {
            setSelectedPointIndex(Math.floor(data.grid.points.length / 2));
          }
        }
      } catch (error) {
        console.error('Error fetching grid:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchGrid();
  }, [gridId]);
  
  if (isLoading || !isLoaded) {
    return <DashboardLayout><div className="flex items-center justify-center h-full text-muted-foreground">Loading grid details...</div></DashboardLayout>;
  }

  if (!grid) {
    return <DashboardLayout><div className="flex items-center justify-center h-full text-muted-foreground">Grid not found.</div></DashboardLayout>;
  }

  const handleRunScan = async () => {
    if (isStartingScan) return; // guard against double-clicks
    setIsStartingScan(true);
    try {
      const response = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gridId: grid.id,
          keywords: grid.keywords,
          points: grid.points
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      alert('Scan started successfully! Results will appear here when complete.');
    } catch (error: unknown) {
      console.error('Failed to start scan:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Error starting scan: ${errorMessage}`);
    } finally {
      setIsStartingScan(false);
    }
  };

  // Robust business matching: tries cid, place_id, feature_id, then lenient name
  const findBusinessInRankings = (
    rankings: RankingItem[],
    ref: { cid?: string; place_id?: string; feature_id?: string; business_name?: string }
  ): RankingItem | undefined => {
    // 1. CID — Google's stable internal identifier
    if (ref.cid) {
      const match = rankings.find(r => r.cid && r.cid === ref.cid);
      if (match) return match;
    }
    // 2. Place ID
    if (ref.place_id) {
      const match = rankings.find(r => r.place_id && r.place_id === ref.place_id);
      if (match) return match;
    }
    // 3. Feature ID
    if (ref.feature_id) {
      const match = rankings.find(r => r.feature_id && r.feature_id === ref.feature_id);
      if (match) return match;
    }
    // 4. Lenient name match (includes, not equals)
    if (ref.business_name) {
      const refName = ref.business_name.toLowerCase().trim();
      const match = rankings.find(r => {
        if (!r.business_name) return false;
        const rName = r.business_name.toLowerCase().trim();
        return rName === refName || rName.includes(refName) || refName.includes(rName);
      });
      if (match) return match;
    }
    return undefined;
  };

  // Process points for the map based on the selected keyword
  const keywordResults = scanResults.filter(r => r.keyword === selectedKeyword);

  // Determine which business to show on the grid
  const showingCompetitor = viewedCompetitor !== null;
  
  const displayPoints = grid.points.map((p, index) => {
    if (!p.active) return { ...p, rank: null };

    // Find result for this point
    const pointResult = keywordResults.find(r => r.point_index === index);
    
    if (!pointResult || !pointResult.rankings || pointResult.rankings.length === 0) {
      // No scan data at all for this point — distinct from "not ranked"
      return { ...p, rank: latestScan ? '?' : null }; 
    }

    const resultCount = pointResult.rankings.length;
    const notFoundLabel = `${resultCount}+`;

    if (viewedCompetitor) {
      const match = findBusinessInRankings(pointResult.rankings, viewedCompetitor);
      if (!match) {
        console.debug(`[Grid] Point ${index}: "${viewedCompetitor.business_name}" not found in ${resultCount} results (cid=${viewedCompetitor.cid}, pid=${viewedCompetitor.place_id})`);
      }
      return { ...p, rank: match ? match.position : notFoundLabel };
    }

    // Default: show target business rank
    const match = findBusinessInRankings(pointResult.rankings, {
      place_id: grid.place_id,
      business_name: grid.name,
    });
    if (match) return { ...p, rank: match.position };

    return { ...p, rank: notFoundLabel };
  });

  const totalActivePoints = grid.points.filter(p => p.active).length;

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-6rem)] -mt-2">
        {/* Compact top bar */}
        <div className="flex items-center justify-between mb-2 flex-shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold tracking-tight text-slate-100">{grid.name}</h2>
            <Badge variant="secondary" className="text-xs bg-slate-800 text-slate-300 border-slate-700">{grid.grid_size}x{grid.grid_size}</Badge>
            <span className="text-xs text-slate-500">{grid.radius_meters}m</span>
            <div className="ml-2 min-w-0">
              {grid.keywords && grid.keywords.length > 0 && (
                <Select value={selectedKeyword} onValueChange={setSelectedKeyword}>
                  <SelectTrigger
                    size="sm"
                    className="h-7 text-xs bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 max-w-[260px]"
                  >
                    <SelectValue placeholder="Select keyword" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-700 text-slate-200 max-h-[60vh]">
                    {grid.keywords.map((kw: string) => (
                      <SelectItem
                        key={kw}
                        value={kw}
                        className="text-xs focus:bg-slate-800 focus:text-slate-100"
                      >
                        {kw}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
          <div className="flex gap-2 items-center">
            {latestScan?.completed_at && (
              <span className="text-xs text-slate-500 mr-2">
                Last scan: {new Date(latestScan.completed_at).toLocaleDateString()}
              </span>
            )}
            <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-200 hover:bg-slate-800" onClick={() => window.location.href = `/grids/${grid.id}/edit`}>
              <Settings className="h-4 w-4" />
            </Button>
            <Button size="sm" className="bg-slate-100 text-slate-900 hover:bg-white" disabled={isStartingScan} onClick={handleRunScan}>
              <Play className="mr-1 h-3.5 w-3.5" /> {isStartingScan ? 'Starting...' : 'Scan'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
              title={rightSidebarOpen ? 'Hide competitors' : 'Show competitors'}
            >
              {rightSidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Competitor view banner */}
        {showingCompetitor && (
          <div className="flex items-center gap-2 px-3 py-1.5 mb-1 rounded-md bg-blue-500/10 border border-blue-500/20 flex-shrink-0">
            <Eye className="h-3.5 w-3.5 text-blue-400 flex-shrink-0" />
            <span className="text-xs text-blue-300">
              Viewing grid for <span className="font-semibold text-blue-200">{viewedCompetitor?.business_name}</span>
            </span>
            <button
              onClick={() => setViewedCompetitor(null)}
              className="ml-auto p-0.5 rounded hover:bg-blue-500/20 transition-colors"
              title="Back to your business"
            >
              <X className="h-3.5 w-3.5 text-blue-400" />
            </button>
          </div>
        )}

        {/* Main content: competitor panel (left) + map */}
        <div className="flex flex-1 min-h-0 rounded-lg overflow-hidden border border-slate-800 shadow-lg shadow-black/20">
          {/* Left competitor panel */}
          <div
            className={`
              transition-all duration-300 ease-in-out border-r border-slate-700 flex-shrink-0
              ${rightSidebarOpen ? 'w-[380px] opacity-100' : 'w-0 opacity-0 overflow-hidden'}
            `}
          >
            <CompetitorSidebar
              scanResults={scanResults}
              selectedKeyword={selectedKeyword}
              selectedPointIndex={selectedPointIndex}
              targetPlaceId={grid.place_id}
              targetName={grid.name}
              totalActivePoints={totalActivePoints}
              scanCompletedAt={latestScan?.completed_at}
              onCompetitorSelect={setViewedCompetitor}
            />
          </div>

          {/* Map area */}
          <div className="flex-1 relative">
            <GridMap 
              center={{ lat: grid.center_lat, lng: grid.center_lng }} 
              points={displayPoints} 
              interactive={true}
              selectedIndex={selectedPointIndex}
              onPointClick={(_point, index) => setSelectedPointIndex(index)}
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
