'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Map as MapIcon, Trash2, Play } from 'lucide-react';

interface GridData {
  id: string;
  name: string;
  grid_size: number;
  radius_meters: number;
  keywords: string[];
  created_at: string;
  latest_scan: {
    id: string;
    status: string;
    visibility_score: number | null;
    completed_at: string | null;
  } | null;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export default function GridsPage() {
  const [grids, setGrids] = useState<GridData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async (gridId: string, gridName: string) => {
    if (!confirm(`Are you sure you want to delete "${gridName}"? This will also delete all scan data.`)) return;
    try {
      const response = await fetch(`/api/grids?id=${gridId}`, { method: 'DELETE' });
      const data = await response.json();
      if (response.ok) {
        setGrids(prev => prev.filter(g => g.id !== gridId));
      } else {
        alert(data.error || 'Failed to delete grid');
      }
    } catch (err) {
      console.error('Error deleting grid:', err);
      alert('Failed to delete grid');
    }
  };

  useEffect(() => {
    const fetchGrids = async () => {
      try {
        const response = await fetch('/api/grids');
        const data = await response.json();
        if (response.ok && data.grids) {
          setGrids(data.grids);
        } else {
          setError(data.error || 'Failed to load grids');
        }
      } catch (err) {
        console.error('Error fetching grids:', err);
        setError('Failed to connect to server');
      } finally {
        setIsLoading(false);
      }
    };
    fetchGrids();
  }, []);

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Your Grids</h2>
          <p className="text-slate-500">Manage your local ranking grids and start new scans.</p>
        </div>
        <Link href="/grids/new">
          <Button className="bg-slate-100 text-slate-900 hover:bg-white">
            <Plus className="mr-2 h-4 w-4" /> New Grid
          </Button>
        </Link>
      </div>

      {isLoading && (
        <div className="text-center text-slate-500 py-12">Loading grids...</div>
      )}

      {error && (
        <div className="text-center text-red-400 py-12">{error}</div>
      )}

      {!isLoading && !error && grids.length === 0 && (
        <div className="text-center text-slate-500 py-12">
          <MapIcon className="h-12 w-12 mx-auto mb-4 text-slate-700" />
          <p className="text-lg font-medium mb-2 text-slate-300">No grids yet</p>
          <p className="mb-4">Create your first local ranking grid to get started.</p>
          <Link href="/grids/new">
            <Button className="bg-slate-100 text-slate-900 hover:bg-white">
              <Plus className="mr-2 h-4 w-4" /> New Grid
            </Button>
          </Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {grids.map((grid) => (
          <Card key={grid.id} className="overflow-hidden bg-slate-900 border-slate-800 hover:border-slate-700 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start gap-2">
                <CardTitle className="text-lg text-slate-100">{grid.name}</CardTitle>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge variant="outline" className="bg-slate-800 text-slate-300 border-slate-700">
                    {grid.grid_size}x{grid.grid_size}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-mt-1 -mr-2 text-slate-600 hover:text-red-400 hover:bg-slate-800"
                    onClick={(e) => { e.preventDefault(); handleDelete(grid.id, grid.name); }}
                    title="Delete grid"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 mt-1">
                {grid.keywords?.map((kw) => (
                  <Badge key={kw} variant="secondary" className="text-xs bg-slate-800 text-slate-400 border-slate-700">{kw}</Badge>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between text-sm text-slate-500 mb-4">
                <span>Spacing: {grid.radius_meters}m</span>
                <span>Last Scan: {timeAgo(grid.latest_scan?.completed_at || null)}</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500">Visibility</span>
                  <span className="font-semibold text-lg text-slate-200">
                    {grid.latest_scan?.visibility_score != null
                      ? `${grid.latest_scan.visibility_score}%`
                      : '--%'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Link href={`/grids/${grid.id}`}>
                    <Button variant="outline" size="sm" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100">View</Button>
                  </Link>
                  <Link href={`/grids/${grid.id}`}>
                    <Button size="sm" className="bg-slate-100 text-slate-900 hover:bg-white">
                      <Play className="mr-1 h-3 w-3" /> Scan
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardLayout>
  );
}
