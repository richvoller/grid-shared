import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Zap, ShieldCheck } from 'lucide-react';

export default function SettingsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Settings</h2>
          <p className="text-slate-500">Configuration for this instance.</p>
        </div>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-slate-400" />
              <CardTitle className="text-slate-100">No settings required</CardTitle>
            </div>
            <CardDescription className="text-slate-500">
              This free version of the Grid tracker is plug and play.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-6">
              <p className="text-sm text-slate-300">
                The settings page is not necessary for this free version. Everything you need is already wired up &mdash;
                just configure your environment variables (Supabase + DataForSEO) and you&apos;re good to go.
              </p>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <div className="flex items-start gap-3 rounded-md border border-slate-800 bg-slate-900 p-4">
                  <Zap className="h-5 w-5 text-emerald-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-slate-200">Plug and play</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Run grids out of the box with sensible defaults. No tenants, no roles, no billing wiring.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-md border border-slate-800 bg-slate-900 p-4">
                  <ShieldCheck className="h-5 w-5 text-sky-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-slate-200">Self-hosted</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Your data stays in your own Supabase project. Configure secrets in <code className="text-slate-300">.env.local</code>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
