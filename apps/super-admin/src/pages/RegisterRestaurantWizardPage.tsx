import * as React from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, MailWarning } from 'lucide-react';
import { Link } from 'react-router-dom';
import { slugify } from '@restropilot/utils';
import {
  registerRestaurantAdminSchema,
  registerRestaurantBusinessSchema,
  registerRestaurantSubscriptionSchema,
  type RegisterRestaurantInput,
} from '@restropilot/validation';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatusBadge,
} from '@restropilot/ui';
import { usePlatformMutations, useSubscriptionPlans } from '../hooks/usePlatformData';

export function RegisterRestaurantWizardPage() {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1);
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const [form, setForm] = React.useState<Omit<RegisterRestaurantInput, 'idempotencyKey'>>({
    name: '',
    slug: '',
    businessType: 'RESTAURANT',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    addressLine: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    gstin: '',
    adminName: '',
    adminEmail: '',
    planCode: 'STARTER',
    trialDays: 14,
  });
  const [stepError, setStepError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    restaurantId: string;
    invitationId: string;
    deliveryStatus: string;
    deliveryError: string | null;
  } | null>(null);

  const { data: plans } = useSubscriptionPlans();
  const { registerRestaurant, resendInvitation } = usePlatformMutations();
  const isDirty = Boolean(form.name || form.adminEmail) && !result;

  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'name' && !prev.slug ? { slug: slugify(String(value)) } : {}),
    }));
  };

  const handleNext = () => {
    setStepError(null);
    if (step === 1) {
      const check = registerRestaurantBusinessSchema.safeParse(form);
      if (!check.success) {
        setStepError(check.error.issues[0]?.message ?? 'Please complete all business fields.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const check = registerRestaurantAdminSchema.safeParse(form);
      if (!check.success) {
        setStepError(check.error.issues[0]?.message ?? 'Please complete administrator fields.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      const check = registerRestaurantSubscriptionSchema.safeParse(form);
      if (!check.success) {
        setStepError(check.error.issues[0]?.message ?? 'Select a valid subscription plan.');
        return;
      }
      setStep(4);
    }
  };

  const handleSubmit = async () => {
    if (registerRestaurant.isPending) return;
    setStepError(null);
    try {
      const res = await registerRestaurant.mutateAsync({ ...form, idempotencyKey });
      setResult(res);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  const selectedPlan = plans?.find((p) => p.planCode === form.planCode);

  if (result) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title="Registration Complete" description="Restaurant initialized in database." />
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-7 w-7 text-primary" />
              <div>
                <h2 className="font-heading text-lg font-bold">{form.name}</h2>
                <p className="text-xs text-muted-foreground">Restaurant ID: {result.restaurantId}</p>
              </div>
            </div>

            {result.deliveryStatus === 'DELIVERY_FAILED' ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-semibold">
                  <MailWarning className="h-4 w-4" />
                  Database initialized, but invitation email delivery failed
                </div>
                <p className="mt-1">{result.deliveryError ?? 'Email provider rejected or rate-limited the invite.'}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  disabled={resendInvitation.isPending}
                  onClick={() => void resendInvitation.mutateAsync(result.invitationId)}
                >
                  Retry Invitation Delivery
                </Button>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                Invitation delivery status: <strong>{result.deliveryStatus}</strong> ({form.adminEmail}).
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Link to={`/restaurants/${result.restaurantId}`}>
                <Button>View Restaurant Details</Button>
              </Link>
              <Link to="/restaurants">
                <Button variant="outline">Back to Directory</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Restaurants', onClick: () => {} }, { label: 'Register' }]} />
      <PageHeader
        title="Register Restaurant"
        description="Four-step atomic onboarding with trial initialization and administrator invitation."
        badge={<StatusBadge label={`Step ${step} of 4`} tone="emerald" />}
      />

      <div className="grid grid-cols-4 gap-2">
        {['1. Business', '2. Admin', '3. Subscription', '4. Review'].map((label, idx) => (
          <div
            key={label}
            className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold ${
              step === idx + 1 ? 'border-primary bg-primary/10 text-primary' : 'bg-card text-muted-foreground'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-base">
            {step === 1 && 'Step 1 — Business Information'}
            {step === 2 && 'Step 2 — Administrator Information'}
            {step === 3 && 'Step 3 — Subscription & Trial'}
            {step === 4 && 'Step 4 — Review & Confirm'}
          </CardTitle>
          <CardDescription>All fields are validated on both client and server.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {stepError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
              {stepError}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Restaurant Name</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.name} onChange={(e) => updateField('name', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">Unique Slug</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.slug} onChange={(e) => updateField('slug', e.target.value.toLowerCase())} />
              </div>
              <div>
                <label className="text-xs font-semibold">Business Type</label>
                <select className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.businessType} onChange={(e) => updateField('businessType', e.target.value)}>
                  <option value="RESTAURANT">Full-Service Restaurant</option>
                  <option value="CAFE">Café / Bakery</option>
                  <option value="QSR">Fast-Food / QSR</option>
                  <option value="DINING_HALL">Dining Hall</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Name</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactName} onChange={(e) => updateField('contactName', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Email</label>
                <input type="email" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactEmail} onChange={(e) => updateField('contactEmail', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">Contact Phone</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.contactPhone} onChange={(e) => updateField('contactPhone', e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Business Address</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.addressLine} onChange={(e) => updateField('addressLine', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">City</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.city} onChange={(e) => updateField('city', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">State</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.state} onChange={(e) => updateField('state', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">Postal Code</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.postalCode} onChange={(e) => updateField('postalCode', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">GSTIN (Optional)</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.gstin} onChange={(e) => updateField('gstin', e.target.value)} />
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Administrator Full Name</label>
                <input className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.adminName} onChange={(e) => updateField('adminName', e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold">Administrator Email</label>
                <input type="email" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm" value={form.adminEmail} onChange={(e) => updateField('adminEmail', e.target.value)} />
              </div>
              <p className="sm:col-span-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                A pending <code>RESTAURANT_ADMIN</code> invitation will be created in the database and emailed after commit. Membership activates only after the recipient verifies and accepts.
              </p>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {(plans ?? []).filter((p) => p.isActive).map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => updateField('planCode', plan.planCode)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      form.planCode === plan.planCode ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/40'
                    }`}
                  >
                    <p className="font-heading text-sm font-bold">{plan.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Tables: {plan.maxTables ?? 'Custom'} · Staff: {plan.maxStaff ?? 'Custom'}
                    </p>
                  </button>
                ))}
              </div>
              <div className="max-w-xs">
                <label className="text-xs font-semibold">Trial Duration (Days)</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={form.trialDays}
                  onChange={(e) => updateField('trialDays', Number(e.target.value))}
                />
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="grid gap-4 text-xs sm:grid-cols-3">
              <div className="rounded-lg border p-3.5">
                <p className="font-semibold text-foreground">Business</p>
                <p className="mt-1">{form.name} ({form.slug})</p>
                <p className="text-muted-foreground">{form.city}, {form.state}</p>
              </div>
              <div className="rounded-lg border p-3.5">
                <p className="font-semibold text-foreground">Administrator</p>
                <p className="mt-1">{form.adminName}</p>
                <p className="text-muted-foreground">{form.adminEmail}</p>
              </div>
              <div className="rounded-lg border p-3.5">
                <p className="font-semibold text-foreground">Subscription</p>
                <p className="mt-1">{selectedPlan?.name ?? form.planCode}</p>
                <p className="text-muted-foreground">{form.trialDays}-day trial</p>
              </div>
            </div>
          ) : null}

          <div className="flex justify-between border-t pt-4">
            <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </Button>
            {step < 4 ? (
              <Button onClick={handleNext}>
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={registerRestaurant.isPending} onClick={() => void handleSubmit()}>
                {registerRestaurant.isPending ? 'Registering...' : 'Confirm & Register'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
