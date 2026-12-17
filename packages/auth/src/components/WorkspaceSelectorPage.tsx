import * as React from 'react';
import { ArrowRight, Building2, LogOut, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo, Button, EmptyState, SkeletonLoader, StatusBadge, ThemeToggle } from '@restropilot/ui';
import { useAuth } from '../AuthProvider';
import { useTenant } from '../TenantProvider';
import type { AuthPortalConfig } from '../types';

export interface WorkspaceSelectorPageProps {
  portal: AuthPortalConfig;
  dashboardPath?: string;
}

export function WorkspaceSelectorPage({
  portal,
  dashboardPath = '/dashboard',
}: WorkspaceSelectorPageProps) {
  const { signOut, user } = useAuth();
  const { eligibleMemberships, isLoading, selectWorkspace } = useTenant();
  const navigate = useNavigate();
  const [query, setQuery] = React.useState('');
  const [selectingId, setSelectingId] = React.useState<string | null>(null);

  const filtered = eligibleMemberships.filter(
    (m) =>
      m.restaurantName.toLowerCase().includes(query.trim().toLowerCase()) ||
      m.role.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleEnter = async (restaurantId: string) => {
    setSelectingId(restaurantId);
    try {
      const ok = await selectWorkspace(restaurantId);
      if (ok) {
        navigate(dashboardPath, { replace: true });
      }
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-emeraldDeep px-4 py-4 text-white sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <BrandLogo inverted subtitle={portal.portalLabel} />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={() => void signOut()} className="border-white/20 bg-white/10 text-white hover:bg-white/20">
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <StatusBadge label="Select Workspace" tone="emerald" />
            <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              Choose a restaurant workspace
            </h1>
            <p className="text-sm text-muted-foreground">
              Signed in as <span className="font-medium text-foreground">{user?.email}</span>. Select an authorized restaurant to continue.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search workspaces..."
              aria-label="Search authorized workspaces"
              className="h-10 w-full rounded-lg border bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-5">
              <SkeletonLoader lines={3} />
            </div>
            <div className="rounded-xl border bg-card p-5">
              <SkeletonLoader lines={3} />
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching workspaces"
            description="No authorized restaurant workspaces matched your search."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered.map((membership) => {
              const initials = membership.restaurantName
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('');

              return (
                <article
                  key={membership.membershipId}
                  className="flex flex-col justify-between rounded-xl border bg-card p-5 shadow-subtle transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emeraldDeep font-heading text-sm font-bold text-primary-accent">
                        {initials || <Building2 className="h-5 w-5" aria-hidden="true" />}
                      </div>
                      <div>
                        <h2 className="font-heading text-base font-bold text-foreground">
                          {membership.restaurantName}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Role: <span className="font-semibold text-foreground">{membership.role}</span>
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={membership.restaurantIsActive ? 'Active' : 'Suspended'}
                      tone={membership.restaurantIsActive ? 'success' : 'error'}
                    />
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                    <span>
                      {membership.currency} · {membership.timezone}
                    </span>
                    <Button
                      size="sm"
                      disabled={selectingId !== null}
                      onClick={() => void handleEnter(membership.restaurantId)}
                    >
                      <span>{selectingId === membership.restaurantId ? 'Entering...' : 'Enter workspace'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
