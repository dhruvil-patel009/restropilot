import { Route, Routes } from 'react-router-dom';
import { BellRing, ClipboardCheck, ConciergeBell, Table2 } from 'lucide-react';
import { BRAND, getSupabaseEnv } from '@restropilot/config';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  ThemeToggle,
} from '@restropilot/ui';

function WaiterWelcomePage() {
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between rounded-xl bg-sidebar px-4 py-3 text-sidebar-foreground">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ConciergeBell className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold">{BRAND.name}</p>
              <p className="text-xs text-emerald-200/80">{BRAND.tagline}</p>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <PageHeader
          title="Waiter Workspace"
          description="Mobile floor operations for table sessions, manual orders, and serving."
          badge={<Badge variant="warning">Day 1 — Project Foundation</Badge>}
        />

        <Card>
          <CardHeader>
            <CardTitle>Application Status</CardTitle>
            <CardDescription>Waiter PWA (Port 3002)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Supabase Client</span>
              <Badge variant={supabaseEnv.isConfigured ? 'success' : 'outline'}>
                {supabaseEnv.isConfigured ? 'Configured' : 'Not configured (Day 1)'}
              </Badge>
            </div>
            <div className="grid gap-2 pt-2 sm:grid-cols-3">
              <div className="rounded-md border p-3">
                <Table2 className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                <p className="font-medium">Table Sessions</p>
                <p className="text-xs text-muted-foreground">Planned Day 8+</p>
              </div>
              <div className="rounded-md border p-3">
                <ClipboardCheck className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                <p className="font-medium">Order Approval</p>
                <p className="text-xs text-muted-foreground">Planned Day 8+</p>
              </div>
              <div className="rounded-md border p-3">
                <BellRing className="mb-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                <p className="font-medium">Ready Alerts</p>
                <p className="text-xs text-muted-foreground">Planned Day 16+</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <EmptyState
          title="No assigned tables yet"
          description="Table assignment, session management, and manual waiter order entry will be implemented in later phases."
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<WaiterWelcomePage />} />
    </Routes>
  );
}
