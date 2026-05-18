import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ArrowRightLeft, Search } from 'lucide-react';

export default function ComparePage() {
  return (
    <DashboardLayout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Compare Grids</h2>
          <p className="text-slate-500">Compare scans against competitors or over time.</p>
        </div>
        <Button className="bg-slate-100 text-slate-900 hover:bg-white">
          <Search className="mr-2 h-4 w-4" /> Run Comparison
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2 mb-6">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-slate-100">Baseline Scan</CardTitle>
            <CardDescription className="text-slate-500">Select the primary scan for comparison</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-300">Select Grid</Label>
              <Select defaultValue="grid-1">
                <SelectTrigger>
                  <SelectValue placeholder="Choose a grid" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="grid-1">Downtown Coffee Shop</SelectItem>
                  <SelectItem value="grid-2">Uptown Bakery</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Select Scan Date</Label>
              <Select defaultValue="scan-1">
                <SelectTrigger>
                  <SelectValue placeholder="Choose a scan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scan-1">Today (2 hours ago)</SelectItem>
                  <SelectItem value="scan-2">Last Week (Oct 15)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-slate-100">Comparison Scan</CardTitle>
            <CardDescription className="text-slate-500">Select a competitor or historical scan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-300">Select Grid (Competitor)</Label>
              <Select defaultValue="grid-1">
                <SelectTrigger>
                  <SelectValue placeholder="Choose a grid" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="grid-1">Downtown Coffee Shop</SelectItem>
                  <SelectItem value="grid-comp-1">Competitor: Star Cafe</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Select Scan Date</Label>
              <Select defaultValue="scan-2">
                <SelectTrigger>
                  <SelectValue placeholder="Choose a scan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scan-1">Today (2 hours ago)</SelectItem>
                  <SelectItem value="scan-2">Last Week (Oct 15)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="h-[500px] bg-slate-900 border-slate-800">
        <CardHeader className="border-b border-slate-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-4 text-slate-100">
              <span>Downtown Coffee (Today)</span>
              <ArrowRightLeft className="h-5 w-5 text-slate-500" />
              <span>Downtown Coffee (Last Week)</span>
            </CardTitle>
            <div className="flex gap-4 text-sm font-medium">
              <span className="text-emerald-400">+12% Visibility</span>
              <span className="text-emerald-400">+2 Avg Rank</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-2 h-full divide-x divide-slate-800">
            <div className="p-4 flex items-center justify-center bg-slate-800/30 text-slate-600 border-b md:border-b-0 border-slate-800">
              Map View 1 Placeholder
            </div>
            <div className="p-4 flex items-center justify-center bg-slate-800/30 text-slate-600">
              Map View 2 Placeholder
            </div>
          </div>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
