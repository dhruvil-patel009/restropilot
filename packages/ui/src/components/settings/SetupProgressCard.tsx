import * as React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { Button } from '../Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../Card';

export interface SetupChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface SetupProgressCardProps {
  items: SetupChecklistItem[];
  onResume?: () => void;
  resumeLabel?: string;
}

export function SetupProgressCard({
  items,
  onResume,
  resumeLabel = 'Continue Setup Wizard',
}: SetupProgressCardProps) {
  const completedCount = items.filter((i) => i.completed).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <Card className="shadow-subtle">
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
        <div>
          <CardTitle className="font-heading text-base">Business Studio Setup Progress</CardTitle>
          <CardDescription>
            {completedCount} of {items.length} configuration sections completed ({pct}%)
          </CardDescription>
        </div>
        {onResume ? (
          <Button size="sm" onClick={onResume}>
            {resumeLabel}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
              {item.completed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className={item.completed ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export interface SetupWizardProps {
  steps: readonly string[];
  currentStep: number; // 1-based
  onBack?: () => void;
  onNext?: () => void;
  onSkip?: () => void;
  nextLabel?: string;
  isSaving?: boolean;
  children: React.ReactNode;
}

export function SetupWizard({
  steps,
  currentStep,
  onBack,
  onNext,
  onSkip,
  nextLabel = 'Save & Continue',
  isSaving = false,
  children,
}: SetupWizardProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {steps.map((label, idx) => {
          const stepNum = idx + 1;
          const active = stepNum === currentStep;
          const done = stepNum < currentStep;
          return (
            <div
              key={label}
              className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold ${
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-card text-muted-foreground'
              }`}
            >
              {stepNum}. {label}
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-subtle sm:p-6">{children}</div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" disabled={currentStep <= 1 || isSaving} onClick={onBack}>
          Previous
        </Button>
        <div className="flex items-center gap-2">
          {onSkip ? (
            <Button type="button" variant="ghost" disabled={isSaving} onClick={onSkip}>
              Skip for now
            </Button>
          ) : null}
          <Button type="button" disabled={isSaving} onClick={onNext}>
            {isSaving ? 'Saving...' : nextLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
