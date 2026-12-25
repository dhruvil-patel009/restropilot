import * as React from 'react';
import { ArrowRight, Building2, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BrandLogo,
  Button,
  EmptyState,
  SearchInput,
  SkeletonLoader,
  StatusBadge,
  ThemePresetSwitcher,
  ThemeToggle,
} from '@restropilot/ui';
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
    <div className="orbit-surface min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10 bg-sidebar px-4 py-4 text-sidebar-foreground sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <BrandLogo inverted subtitle={portal.portalLabel} />
          <div className="flex items-center gap-2">
            <ThemePresetSwitcher />
            <ThemeToggle />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void signOut()}
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <StatusBadge label="Authorized Workspaces" tone="emerald" />
            <h1 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
              Choose a restaurant workspace
            </h1>
            <p className="text-sm text-muted-foreground">
              Signed in as <span className="font-semibold text-foreground">{user?.email}</span>. Select an active restaurant tenant to launch Orbit OS.
            </p>
          </div>

          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search restaurants or roles..."
            aria-label="Search authorized workspaces"
            className="w-full sm:w-72"
          />
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border bg-card p-5">
              <SkeletonLoader lines={3} />
            </div>
            <div className="rounded-2xl border bg-card p-5">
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
                  className="orbit-card-interactive flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-subtle"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-dark font-heading text-sm font-extrabold text-primary-foreground shadow-subtle">
                        {initials || <Building2 className="h-5 w-5" aria-hidden="true" />}
                      </div>
                      <div>
                        <h2 className="font-heading text-base font-bold text-foreground">
                          {membership.restaurantName}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Role:{' '}
                          <span className="font-semibold text-foreground">{membership.role}</span>
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={membership.restaurantIsActive ? 'Active' : 'Suspended'}
                      tone={membership.restaurantIsActive ? 'success' : 'error'}
                    />
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-4 text-xs text-muted-foreground">
                    <span className="font-mono">
                      {membership.currency} · {membership.timezone}
                    </span>
                    <Button
                      size="sm"
                      disabled={selectingId !== null}
                      onClick={() => void handleEnter(membership.restaurantId)}
                    >
                      <span>
                        {selectingId === membership.restaurantId ? 'Entering...' : 'Enter workspace'}
                      </span>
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
