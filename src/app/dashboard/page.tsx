import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Map, Activity, TrendingUp, Users, Lock, LineChart, BarChart3 } from 'lucide-react';

export default function DashboardPage() {
  const stats = [
    { name: 'Total Grids', value: '12', icon: Map, change: '+2 from last month', changeType: 'positive' },
    { name: 'Active Scans', value: '3', icon: Activity, change: 'Running now', changeType: 'neutral' },
    { name: 'Avg. Visibility', value: '64%', icon: TrendingUp, change: '+5.4% from last scan', changeType: 'positive' },
    { name: 'Competitors Tracked', value: '48', icon: Users, change: '+12 this week', changeType: 'positive' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Dashboard</h2>
          <p className="text-slate-500">Overview of your local ranking performance.</p>
        </div>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card key={stat.name} className="bg-slate-900 border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-300">{stat.name}</CardTitle>
                <stat.icon className="h-4 w-4 text-slate-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-100">{stat.value}</div>
                <p className={`text-xs ${stat.changeType === 'positive' ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {stat.change}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
          <Card className="col-span-4 bg-slate-900 border-slate-800">
            <CardHeader>
              <div className="flex items-center gap-2">
                <LineChart className="h-4 w-4 text-slate-500" />
                <CardTitle className="text-slate-100">Visibility Trend</CardTitle>
              </div>
              <CardDescription className="text-slate-500">
                Average visibility, share-of-local-voice and AGR over time.
              </CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
              <div className="relative h-[350px] m-4 overflow-hidden rounded-lg border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
                {/* faux chart */}
                <svg
                  className="absolute inset-0 h-full w-full opacity-40"
                  viewBox="0 0 400 200"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="grad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[40, 80, 120, 160].map((y) => (
                    <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="#1e293b" strokeWidth="1" />
                  ))}
                  <path
                    d="M0,150 L40,140 L80,120 L120,130 L160,90 L200,100 L240,70 L280,80 L320,55 L360,60 L400,40 L400,200 L0,200 Z"
                    fill="url(#grad)"
                  />
                  <path
                    d="M0,150 L40,140 L80,120 L120,130 L160,90 L200,100 L240,70 L280,80 L320,55 L360,60 L400,40"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
                  <div className="max-w-sm text-center px-6">
                    <Lock className="mx-auto mb-3 h-6 w-6 text-slate-500" />
                    <p className="text-sm font-medium text-slate-200">Removed in the free version</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Historical visibility analytics are part of our proprietary platform and are not bundled with this open release.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-3 bg-slate-900 border-slate-800">
            <CardHeader>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-slate-500" />
                <CardTitle className="text-slate-100">Keyword Rank Distribution</CardTitle>
              </div>
              <CardDescription className="text-slate-500">
                Tracked keywords bucketed by current rank position.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative h-[350px] overflow-hidden rounded-lg border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
                {/* faux bars */}
                <div className="absolute inset-0 flex items-end justify-around gap-2 p-6 opacity-40">
                  {[
                    { h: '70%', c: 'bg-emerald-500' },
                    { h: '90%', c: 'bg-emerald-400' },
                    { h: '55%', c: 'bg-amber-500' },
                    { h: '40%', c: 'bg-amber-400' },
                    { h: '25%', c: 'bg-rose-500' },
                    { h: '15%', c: 'bg-rose-400' },
                  ].map((b, i) => (
                    <div key={i} className={`w-full rounded-t ${b.c}`} style={{ height: b.h }} />
                  ))}
                </div>
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
                  <div className="max-w-xs text-center px-6">
                    <Lock className="mx-auto mb-3 h-6 w-6 text-slate-500" />
                    <p className="text-sm font-medium text-slate-200">Removed in the free version</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Aggregated keyword analytics ship with our proprietary wider system.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
