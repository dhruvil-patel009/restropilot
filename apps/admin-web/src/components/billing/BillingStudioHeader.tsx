import type { ReactNode } from 'react';
import * as React from 'react';
import {
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  LayoutGrid,
  Monitor,
  Receipt,
  RotateCcw,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  Breadcrumb,
  Button,
  Input,
  type InputProps,
  OrbitTabs,
  PageHeader,
  StatusBadge,
} from '@restropilot/ui';
import type { BillingRealtimeState } from '../../hooks/useBillingData';

export interface BillingFieldProps extends InputProps {
  label: string;
}

export function BillingField({ label, className, id, ...props }: BillingFieldProps) {
  const autoId = React.useId();
  const fieldId = id ?? autoId;
  return (
    <label htmlFor={fieldId} className="block space-y-1">
      <span className="block text-xs font-semibold text-foreground">{label}</span>
      <Input id={fieldId} className={className} {...props} />
    </label>
  );
}

export interface BillingStudioHeaderProps {
  restaurantName: string;
  title: string;
  description: string;
  realtimeState?: BillingRealtimeState;
  unpaidCount?: number;
  billRequestCount?: number;
  actions?: ReactNode;
}

const BILLING_TABS = [
  { id: 'overview', label: 'Command Center', path: '/billing', Icon: LayoutGrid, perm: 'invoice.read' as const },
  { id: 'pos', label: 'Smart POS', path: '/billing/pos', Icon: Monitor, perm: 'order.create' as const },
  { id: 'tables', label: 'Table & Session Billing', path: '/billing/tables', Icon: Receipt, perm: 'invoice.create' as const },
  { id: 'invoices', label: 'Invoices & UPI', path: '/billing/invoices', Icon: CreditCard, perm: 'invoice.read' as const },
  { id: 'registers', label: 'Cash Register', path: '/billing/registers', Icon: Wallet, perm: 'billing.register.manage' as const },
  { id: 'refunds', label: 'Refunds & Audit', path: '/billing/refunds', Icon: RotateCcw, perm: 'billing.refund.create' as const },
  { id: 'customers', label: 'Customers', path: '/billing/customers', Icon: Users, perm: 'customer.read' as const },
  { id: 'reports', label: 'Reports & Export', path: '/billing/reports', Icon: BarChart3, perm: 'billing.reports.read' as const },
] as const;

export function BillingStudioHeader({
  restaurantName,
  title,
  description,
  realtimeState = 'CONNECTED',
  unpaidCount = 0,
  billRequestCount = 0,
  actions,
}: BillingStudioHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const canPaymentSettings = hasPermission(permissions, 'payment.settings.manage');
  const canBillingSettings = hasPermission(permissions, 'billing.settings.manage');

  const visibleTabs = BILLING_TABS.filter((tab) => {
    if (tab.id === 'refunds') {
      return (
        hasPermission(permissions, 'billing.refund.create') ||
        hasPermission(permissions, 'billing.refund.approve') ||
        hasPermission(permissions, 'invoice.read')
      );
    }
    return hasPermission(permissions, tab.perm);
  });

  const activeId =
    visibleTabs.find((tab) =>
      tab.path === '/billing'
        ? location.pathname === '/billing'
        : location.pathname.startsWith(tab.path)
    )?.id ?? 'overview';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[
          { label: 'Orbit OS', onClick: () => navigate('/dashboard') },
          { label: 'Billing & Smart POS', onClick: () => navigate('/billing') },
          ...(location.pathname !== '/billing' ? [{ label: title }] : []),
        ]}
      />

      <PageHeader
        title={title}
        description={`${restaurantName} · ${description}`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={
                realtimeState === 'CONNECTED'
                  ? 'Live POS Ledger'
                  : realtimeState === 'RECONNECTING'
                    ? 'Reconnecting…'
                    : 'Polling Sync'
              }
              tone={
                realtimeState === 'CONNECTED'
                  ? 'emerald'
                  : realtimeState === 'RECONNECTING'
                    ? 'warning'
                    : 'info'
              }
              pulse={realtimeState === 'CONNECTED'}
            />
            {billRequestCount > 0 ? (
              <StatusBadge label={`${billRequestCount} Bill Request(s)`} tone="ember" pulse />
            ) : null}
            {unpaidCount > 0 ? (
              <StatusBadge label={`${unpaidCount} Unpaid Invoice(s)`} tone="warning" />
            ) : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {canPaymentSettings ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/settings/payments')}
              >
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                UPI & GST Config
              </Button>
            ) : null}
            {canBillingSettings ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => navigate('/settings/billing')}
                aria-label="Billing & POS settings"
              >
                <Settings className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        }
      />

      <OrbitTabs
        tabs={visibleTabs.map((t) => ({
          id: t.id,
          label: t.label,
          icon: <t.Icon className="h-4 w-4" />,
        }))}
        activeId={activeId}
        onSelect={(id) => {
          const match = visibleTabs.find((t) => t.id === id);
          if (match) navigate(match.path);
        }}
      />
    </div>
  );
}
