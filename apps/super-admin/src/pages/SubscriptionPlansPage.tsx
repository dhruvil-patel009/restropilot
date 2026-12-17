import * as React from 'react';
import { Plus } from 'lucide-react';
import type { BillingInterval, SubscriptionPlan } from '@restropilot/types';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import { subscriptionPlanFormSchema } from '@restropilot/validation';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { usePlatformMutations, useSubscriptionPlans } from '../hooks/usePlatformData';

export function SubscriptionPlansPage() {
  const { data: plans, isLoading, error, refetch } = useSubscriptionPlans();
  const { upsertSubscriptionPlan } = usePlatformMutations();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    planCode: '',
    name: '',
    description: '',
    pricePaise: 0,
    currency: 'INR',
    billingInterval: 'MONTHLY' as BillingInterval,
    maxTables: '' as string,
    maxStaff: '' as string,
    featuresText: '',
    isActive: true,
  });

  const openCreate = () => {
    setForm({
      planCode: '',
      name: '',
      description: '',
      pricePaise: 149900,
      currency: 'INR',
      billingInterval: 'MONTHLY',
      maxTables: '10',
      maxStaff: '5',
      featuresText: '',
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (plan: SubscriptionPlan) => {
    setForm({
      planCode: plan.planCode,
      name: plan.name,
      description: plan.description ?? '',
      pricePaise: plan.pricePaise,
      currency: plan.currency,
      billingInterval: plan.billingInterval,
      maxTables: plan.maxTables === null ? '' : String(plan.maxTables),
      maxStaff: plan.maxStaff === null ? '' : String(plan.maxStaff),
      featuresText: plan.features.join('\n'),
      isActive: plan.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = subscriptionPlanFormSchema.safeParse({
      ...form,
      maxTables: form.maxTables.trim() === '' ? null : Number(form.maxTables),
      maxStaff: form.maxStaff.trim() === '' ? null : Number(form.maxStaff),
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid plan fields');
      return;
    }

    try {
      await upsertSubscriptionPlan.mutateAsync(parsed.data);
      setModalOpen(false);
      setToast(`Plan ${parsed.data.planCode} saved. Existing subscriptions keep their snapshotted terms.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save plan');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Subscription Plans' }]} />
      <PageHeader
        title="Subscription Plans"
        description="Configurable development plan catalog (stored in integer paise; existing subscriptions retain snapshots)."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Plan</span>
          </Button>
        }
      />

      {isLoading ? (
        <SkeletonLoader lines={4} />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : 'Unable to load plans'} onRetry={() => void refetch()} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {(plans ?? []).map((plan) => (
            <Card key={plan.id} className="flex flex-col justify-between shadow-subtle">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-heading text-lg">{plan.name}</CardTitle>
                  <StatusBadge label={plan.isActive ? 'Active' : 'Inactive'} tone={plan.isActive ? 'success' : 'neutral'} />
                </div>
                <CardDescription>{plan.description ?? plan.planCode}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="font-heading text-2xl font-bold">
                    {plan.pricePaise === 0 ? 'Custom' : formatCurrencyFromPaise(plan.pricePaise, plan.currency)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {plan.billingInterval} · {plan.maxTables ?? 'Unlimited'} tables · {plan.maxStaff ?? 'Unlimited'} staff
                  </p>
                </div>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {plan.features.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
                <Button variant="outline" size="sm" className="w-full" onClick={() => openEdit(plan)}>
                  Edit Plan
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ResponsiveModal open={modalOpen} onClose={() => setModalOpen(false)} title="Save Subscription Plan">
        <form onSubmit={handleSave} className="space-y-3 text-sm">
          {formError ? (
            <div className="rounded border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
              {formError}
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Plan Code</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value.toUpperCase() })} required />
            </div>
            <div>
              <label className="text-xs font-semibold">Display Name</label>
              <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="text-xs font-semibold">Price (Integer Paise)</label>
              <input type="number" min={0} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.pricePaise} onChange={(e) => setForm({ ...form, pricePaise: Number(e.target.value) })} required />
            </div>
            <div>
              <label className="text-xs font-semibold">Billing Interval</label>
              <select className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.billingInterval} onChange={(e) => setForm({ ...form, billingInterval: e.target.value as BillingInterval })}>
                <option value="MONTHLY">MONTHLY</option>
                <option value="ANNUAL">ANNUAL</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold">Max Tables (blank = unlimited)</label>
              <input type="number" min={1} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.maxTables} onChange={(e) => setForm({ ...form, maxTables: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">Max Staff (blank = unlimited)</label>
              <input type="number" min={1} className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.maxStaff} onChange={(e) => setForm({ ...form, maxStaff: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold">Features (one per line)</label>
            <textarea rows={3} className="mt-1 w-full rounded-md border bg-background p-2 text-xs" value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            <span>Plan is active for new registrations</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={upsertSubscriptionPlan.isPending}>Save Plan</Button>
          </div>
        </form>
      </ResponsiveModal>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title="Plan Saved" description={toast} tone="success" onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
