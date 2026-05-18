'use client';

import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

interface ScanData {
  id: string;
  grid_id: string;
  grid_name: string;
  status: string;
  visibility_score: number | null;
  started_at: string;
  completed_at: string | null;
  error_message: string | null;
  progress: {
    total: number;
    pending: number;
    completed: number;
    failed: number;
  };
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return '-';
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

export default function ScansPage() {
  const [scans, setScans] = useState<ScanData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchScans = async () => {
      try {
        const response = await fetch('/api/scans');
        const data = await response.json();
        if (response.ok && data.scans) {
          setScans(data.scans);
        } else {
          setError(data.error || 'Failed to load scans');
        }
      } catch (err) {
        console.error('Error fetching scans:', err);
        setError('Failed to connect to server');
      } finally {
        setIsLoading(false);
      }
    };
    fetchScans();

    // Auto-refresh every 30s if any scans are processing
    const interval = setInterval(async () => {
      try {
        const response = await fetch('/api/scans');
        const data = await response.json();
        if (response.ok && data.scans) {
          setScans(data.scans);
        }
      } catch {
        // Silent fail on auto-refresh
      }
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (scan: ScanData) => {
    switch (scan.status) {
      case 'completed': return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">Completed</Badge>;
      case 'processing': return (
        <div className="flex items-center gap-2">
          <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/30 animate-pulse">Processing</Badge>
          {scan.progress.total > 0 && (
            <span className="text-xs text-slate-500">
              {scan.progress.completed}/{scan.progress.total}
            </span>
          )}
        </div>
      );
      case 'failed': return <Badge className="bg-red-500/15 text-red-400 border-red-500/30">Failed</Badge>;
      default: return <Badge className="bg-slate-500/15 text-slate-400 border-slate-500/30">Pending</Badge>;
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">Scan History</h2>
        <p className="text-slate-500">View past ranking scans and their results.</p>
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-slate-100">All Scans</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="text-center text-slate-500 py-8">Loading scans...</div>
          )}

          {error && (
            <div className="text-center text-red-400 py-8">{error}</div>
          )}

          {!isLoading && !error && scans.length === 0 && (
            <div className="text-center text-slate-500 py-8">
              No scans yet. Run a scan from one of your grids to see results here.
            </div>
          )}

          {!isLoading && !error && scans.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800 hover:bg-transparent">
                  <TableHead className="text-slate-400">Grid</TableHead>
                  <TableHead className="text-slate-400">Started</TableHead>
                  <TableHead className="text-slate-400">Status</TableHead>
                  <TableHead className="text-slate-400">Tasks</TableHead>
                  <TableHead className="text-right text-slate-400">Visibility Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scans.map((scan) => (
                  <TableRow key={scan.id} className="border-slate-800 hover:bg-slate-800/50">
                    <TableCell className="font-medium">
                      <Link href={`/grids/${scan.grid_id}`} className="hover:underline text-blue-400">
                        {scan.grid_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-slate-300">{timeAgo(scan.started_at)}</TableCell>
                    <TableCell>{getStatusBadge(scan)}</TableCell>
                    <TableCell>
                      {scan.progress.total > 0 ? (
                        <span className="text-sm">
                          <span className="text-emerald-400">{scan.progress.completed}</span>
                          {scan.progress.failed > 0 && (
                            <span className="text-red-400"> / {scan.progress.failed} failed</span>
                          )}
                          <span className="text-slate-500"> / {scan.progress.total}</span>
                        </span>
                      ) : (
                        <span className="text-slate-500 text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {scan.visibility_score != null ? (
                        <span className="font-bold text-slate-100">{scan.visibility_score}%</span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
