import * as React from 'react';
import { Clock, Settings, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isRestaurantOpenAt } from '@restropilot/utils';
import {
  Card,
  CardContent,
  CustomerMenuPreviewSurface,
  ErrorState,
  SkeletonLoader,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useMenuStudioBundle } from '../../hooks/useMenuData';

export function CustomerMenuPreviewPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const [simulatedIso, setSimulatedIso] = React.useState<string>('');

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Customer Menu Preview"
        description={error instanceof Error ? error.message : 'Try again.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const previewDate = simulatedIso ? new Date(simulatedIso) : new Date();
  const safeDate = Number.isNaN(previewDate.getTime()) ? new Date() : previewDate;
  const openNow = isRestaurantOpenAt(
    data.weeklyHours,
    data.specialHours,
    data.restaurant.timezone,
    safeDate
  );

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title="Customer Menu Preview"
        description="Authenticated management preview of your branded dining menu across mobile and desktop viewports."
        badgeLabel="Authenticated Preview Only"
      />

      <Card className="shadow-subtle">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-muted-foreground">
            <Clock className="h-4 w-4 text-primary" />
            <span>
              Simulate Time Window ({data.restaurant.timezone}) to test Breakfast / Lunch / Overnight menus:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/settings/customer-menu')}
              className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-semibold hover:border-primary"
            >
              <Settings className="h-3.5 w-3.5 text-primary" />
              Customer Menu Settings
            </button>
            <input
              type="datetime-local"
              aria-label="Simulate preview date and time"
              value={simulatedIso}
              onChange={(e) => setSimulatedIso(e.target.value)}
              className="h-8 rounded-md border bg-background px-2.5 text-xs"
            />
            {simulatedIso ? (
              <button
                type="button"
                onClick={() => setSimulatedIso('')}
                className="font-semibold text-primary hover:underline"
              >
                Reset to Live Now
              </button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {data.customerMenuConfig?.promotionalBannerEnabled &&
      data.customerMenuConfig?.promotionalBannerText ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm"
          style={{ backgroundColor: data.branding.accentColor }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Promotional Banner: {data.customerMenuConfig.promotionalBannerText}</span>
        </div>
      ) : null}

      <CustomerMenuPreviewSurface
        restaurantName={data.restaurant.name}
        tagline={data.restaurant.tagline}
        currency={data.restaurant.currency}
        timezone={data.restaurant.timezone}
        primaryColor={data.branding.primaryColor}
        accentColor={data.branding.accentColor}
        logoUrl={data.branding.logoUrl}
        coverUrl={data.branding.coverUrl}
        isRestaurantOpenNow={openNow}
        categories={data.categories}
        items={data.items}
        addonGroups={data.addonGroups}
        schedules={data.schedules}
        previewTime={safeDate}
      />
    </div>
  );
}
