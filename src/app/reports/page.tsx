import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { FileText, Download, Share2, Plus, Lock } from 'lucide-react';

export default function ReportsPage() {
  const reports = [
    { id: '1', name: 'Monthly Executive Summary', type: 'PDF', generated: '2 days ago', status: 'ready' },
    { id: '2', name: 'Competitor Analysis: Downtown', type: 'Link', generated: '1 week ago', status: 'ready', views: 12 },
    { id: '3', name: 'Q3 Progress Report', type: 'PDF', generated: '3 weeks ago', status: 'ready' },
  ];

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Reports</h2>
          <p className="text-slate-500">Generate, export, and share ranking reports with clients.</p>
        </div>
        <Button disabled className="bg-slate-100 text-slate-900 hover:bg-white opacity-60 cursor-not-allowed">
          <Plus className="mr-2 h-4 w-4" /> Generate Report
        </Button>
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-900/40 bg-amber-950/30 p-4">
        <Lock className="h-5 w-5 text-amber-400 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-amber-200">Reports are not available in the free download</p>
          <p className="mt-1 text-xs text-amber-200/70">
            White-label PDFs, shareable client links and automated email delivery are part of our proprietary
            wider system. The preview below is illustrative only and the actions are disabled.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3 mb-6 opacity-60 pointer-events-none">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-slate-100">White-Label PDF</CardTitle>
            <CardDescription className="text-slate-500">Export beautiful branded PDFs for clients</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full mt-4 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100">Create Template</Button>
          </CardContent>
        </Card>
        
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-slate-100">Shareable Links</CardTitle>
            <CardDescription className="text-slate-500">Create live, read-only dashboard links</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full mt-4 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100">Manage Links</Button>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-slate-100">Automated Delivery</CardTitle>
            <CardDescription className="text-slate-500">Schedule reports via email</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full mt-4 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100">Configure Emails</Button>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-900 border-slate-800 opacity-60 pointer-events-none">
        <CardHeader>
          <CardTitle className="text-slate-100">Recent Reports</CardTitle>
          <CardDescription className="text-slate-500">Sample data &mdash; report generation is disabled in the free version.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800 hover:bg-transparent">
                <TableHead className="text-slate-400">Report Name</TableHead>
                <TableHead className="text-slate-400">Type</TableHead>
                <TableHead className="text-slate-400">Generated</TableHead>
                <TableHead className="text-slate-400">Views/Stats</TableHead>
                <TableHead className="text-right text-slate-400">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.map((report) => (
                <TableRow key={report.id} className="border-slate-800 hover:bg-slate-800/50">
                  <TableCell className="font-medium flex items-center gap-2 text-slate-200">
                    <FileText className="h-4 w-4 text-slate-500" />
                    {report.name}
                  </TableCell>
                  <TableCell>
                    <Badge className="bg-slate-800 text-slate-400 border-slate-700">{report.type}</Badge>
                  </TableCell>
                  <TableCell className="text-slate-400">{report.generated}</TableCell>
                  <TableCell className="text-slate-400">
                    {report.views ? `${report.views} views` : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" className="text-slate-400 hover:text-slate-200 hover:bg-slate-800">
                        {report.type === 'PDF' ? <Download className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
