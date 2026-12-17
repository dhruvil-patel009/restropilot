import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Breadcrumb,
  ErrorState,
  PageHeader,
  SetupWizard,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { useSettingsBundle, useSettingsMutations } from '../hooks/useSettingsData';

const WIZARD_STEPS = [
  'Business',
  'Branding',
  'Hours',
  'Regional',
  'Tax & Invoice',
  'Orders & Alerts',
  'Review',
] as const;

export function OnboardingWizardPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useSettingsBundle();
  const { saveOnboardingProgress } = useSettingsMutations();
  const [step, setStep] = React.useState(1);
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.settings?.onboarding_step) {
      setStep(data.settings.onboarding_step);
    }
  }, [data?.settings?.onboarding_step]);

  if (isLoading) return <SkeletonLoader lines={6} />;
  if (error || !data) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : 'Unable to load setup wizard.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const advance = async (completed = false) => {
    const nextStep = completed ? 7 : Math.min(7, step + 1);
    await saveOnboardingProgress.mutateAsync({ step: nextStep, completed });
    if (completed) {
      setToast('Business Studio onboarding completed!');
      navigate('/settings');
    } else {
      setStep(nextStep);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Breadcrumb items={[{ label: 'Business Studio', onClick: () => navigate('/settings') }, { label: 'Setup Wizard' }]} />
      <PageHeader
        title="Restaurant Setup Wizard"
        description={`Resumable 7-step Business Studio configuration for ${data.restaurant.name}.`}
        badge={
          <StatusBadge
            label={data.settings?.onboarding_completed_at ? 'Completed' : `Step ${step} of 7`}
            tone={data.settings?.onboarding_completed_at ? 'success' : 'emerald'}
          />
        }
      />

      <SetupWizard
        steps={WIZARD_STEPS}
        currentStep={step}
        isSaving={saveOnboardingProgress.isPending}
        nextLabel={step === 7 ? 'Finish Setup' : 'Save & Continue'}
        onBack={() => setStep((s) => Math.max(1, s - 1))}
        onNext={() => void advance(step === 7)}
        onSkip={step < 7 ? () => void advance(false) : undefined}
      >
        <div className="space-y-4">
          <h2 className="font-heading text-lg font-bold">
            Step {step}: {WIZARD_STEPS[step - 1]}
          </h2>
          <p className="text-sm text-muted-foreground">
            Prefilled with your registration details ({data.restaurant.name}, {data.restaurant.city ?? 'India'}). You can configure each section in full inside Business Studio or skip optional steps and resume anytime.
          </p>
          <div className="rounded-lg border bg-muted/40 p-4 text-xs">
            {step === 1 && <p>Display Name: <strong>{data.restaurant.name}</strong> · Contact: {data.restaurant.contact_email ?? '—'}</p>}
            {step === 2 && <p>Primary Color: <strong>{data.settings?.primary_color ?? '#16A34A'}</strong> · Theme: {data.settings?.menu_theme ?? 'emerald'}</p>}
            {step === 3 && <p>Timezone: <strong>{data.restaurant.timezone}</strong> · Weekly days configured: {data.weeklyHours.length}</p>}
            {step === 4 && <p>Currency: <strong>{data.restaurant.currency}</strong> · Language: {data.settings?.default_language ?? 'en'}</p>}
            {step === 5 && <p>GST Enabled: <strong>{data.settings?.gst_enabled ? 'Yes' : 'No'}</strong> · Invoice Prefix: {data.settings?.invoice_prefix ?? 'INV'}</p>}
            {step === 6 && <p>Dine-In: <strong>{data.settings?.dine_in_enabled ? 'Enabled' : 'Disabled'}</strong> · Sound Alerts: {data.settings?.sound_enabled ? 'On' : 'Off'}</p>}
            {step === 7 && <p>All core workspace preferences are ready. Click <strong>Finish Setup</strong> to enter Business Studio.</p>}
          </div>
          <button
            type="button"
            onClick={() => navigate(`/settings/${['profile', 'branding', 'operating-hours', 'regional', 'tax', 'orders', 'overview'][step - 1]}`)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Edit this section in detail →
          </button>
        </div>
      </SetupWizard>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title="Setup Complete" description={toast} tone="success" onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
