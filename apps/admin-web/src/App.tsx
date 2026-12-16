import { Route, Routes } from 'react-router-dom';
import { create } from 'zustand';
import { Building2, LayoutDashboard, QrCode, Receipt, Settings, UtensilsCrossed } from 'lucide-react';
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

interface ShellState {
  selectedSection: string;
  setSelectedSection: (section: string) => void;
}

const useShellStore = create<ShellState>((set) => ({
  selectedSection: 'Overview',
  setSelectedSection: (selectedSection) => set({ selectedSection }),
}));

const PLANNED_MODULES = [
  { name: 'Menu Management', icon: UtensilsCrossed, note: 'Scheduled for Day 8+' },
  { name: 'Table & QR Cards', icon: QrCode, note: 'Scheduled for Day 8+' },
  { name: 'Billing & Direct UPI', icon: Receipt, note: 'Scheduled for Day 16+' },
  { name: 'Restaurant Settings', icon: Settings, note: 'Scheduled for Day 2+' },
] as const;

function AdminWelcomePage() {
  const { selectedSection, setSelectedSection } = useShellStore();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 flex-col bg-sidebar p-5 text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2.5 border-b border-white/10 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">{BRAND.name}</p>
            <p className="text-xs text-emerald-200/80">{BRAND.tagline}</p>
          </div>
        </div>

        <nav className="mt-6 space-y-1" aria-label="Workspace sections">
          {['Overview', 'Menu', 'Tables', 'Billing', 'Inventory'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSelectedSection(item)}
              className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                selectedSection === item
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-emerald-100/80 hover:bg-white/10'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              <span>{item}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto rounded-md border border-white/10 bg-white/5 p-3 text-xs text-emerald-100/80">
          <p className="font-semibold text-white">Day 1 Foundation</p>
          <p className="mt-1">Multi-tenant auth & database arrive on Day 2.</p>
        </div>
      </aside>

      <main className="flex-1 p-6 sm:p-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <PageHeader
            title="Restaurant Management Workspace"
            description={`${BRAND.name} Admin Web — ${BRAND.tagline}`}
            badge={<Badge variant="warning">Day 1 — Project Foundation</Badge>}
            actions={<ThemeToggle />}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Workspace Status</CardTitle>
                <CardDescription>Application shell and design system initialized.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Application</span>
                  <span className="font-medium">Admin Web (Port 3000)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Active Section</span>
                  <Badge variant="secondary">{selectedSection}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Supabase Client</span>
                  <Badge variant={supabaseEnv.isConfigured ? 'success' : 'outline'}>
                    {supabaseEnv.isConfigured ? 'Configured' : 'Not configured (Day 1)'}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Planned Modules</CardTitle>
                <CardDescription>Not yet implemented in Day 1 foundation.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2.5 text-sm">
                {PLANNED_MODULES.map(({ name, icon: Icon, note }) => (
                  <div key={name} className="flex items-center justify-between rounded-md border p-2.5">
                    <span className="flex items-center gap-2 font-medium">
                      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      {name}
                    </span>
                    <span className="text-xs text-muted-foreground">{note}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <EmptyState
            title="No operational data yet"
            description="Day 1 establishes the monorepo, shared packages, and UI foundation. Database tables, authentication, and live restaurant metrics will be connected starting Day 2."
          />
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<AdminWelcomePage />} />
    </Routes>
  );
}
