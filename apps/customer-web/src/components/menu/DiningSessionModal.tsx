import * as React from 'react';
import { KeyRound, RefreshCw, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import type {
  CustomerMenuLanguage,
  CustomerOrderingStateResponse,
} from '@restropilot/types';
import { Button, ResponsiveModal } from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

export function DiningSessionModal({
  open,
  onClose,
  language,
  tableDisplayName,
  orderingState,
  onActivateSession,
  onRefreshState,
  onAuthorized,
}: {
  open: boolean;
  onClose: () => void;
  language: CustomerMenuLanguage;
  tableDisplayName: string;
  orderingState?: CustomerOrderingStateResponse;
  onActivateSession: (pin?: string) => Promise<CustomerOrderingStateResponse>;
  onRefreshState: () => void;
  onAuthorized: () => void;
}) {
  const t = getCustomerUiMessages(language);
  const [pin, setPin] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setPin('');
    }
  }, [open, orderingState?.status]);

  const status = orderingState?.status ?? 'READY_TO_ACTIVATE';

  const handleActivate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onActivateSession(pin.trim() || undefined);
      if (res.status === 'AUTHORIZED') {
        onAuthorized();
      } else {
        setErrorMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start dining session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={t.diningSessionTitle}
      description={tableDisplayName}
    >
      <div className="space-y-4">
        {status === 'SESSION_REQUIRED' ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <UserCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-heading text-base font-bold">{t.waiterSessionRequiredTitle}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {orderingState?.message || t.waiterSessionRequiredBody}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => void handleActivate()}
              disabled={submitting}
              className="w-full"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
              {t.checkTableStatus}
            </Button>
          </div>
        ) : status === 'PIN_REQUIRED' || status === 'INVALID_PIN' ? (
          <form onSubmit={handleActivate} className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-3">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-semibold text-foreground">{t.enterPinTitle}</p>
                <p className="text-muted-foreground">{orderingState?.message || t.enterPinPrompt}</p>
              </div>
            </div>

            <div>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="4-6 digit PIN"
                className="h-12 w-full rounded-xl border bg-background px-4 text-center font-heading text-lg font-bold tracking-[0.4em]"
              />
            </div>

            {errorMsg || status === 'INVALID_PIN' ? (
              <p className="text-xs font-semibold text-red-600">{errorMsg || orderingState?.message}</p>
            ) : null}

            <Button type="submit" disabled={submitting || pin.length < 4} className="h-11 w-full bg-emeraldDeep text-white">
              <ShieldCheck className="mr-2 h-4 w-4" />
              {submitting ? t.verifyingSession : t.activateSessionBtn}
            </Button>
          </form>
        ) : status === 'ORDERING_DISABLED' || status === 'SESSION_LOCKED' ? (
          <div className="space-y-3 text-center">
            <p className="text-sm font-medium text-muted-foreground">
              {orderingState?.message}
            </p>
            <Button type="button" variant="outline" onClick={onRefreshState}>
              <RefreshCw className="mr-2 h-4 w-4" />
              {t.retryAction}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-heading text-base font-bold">{t.startDiningSessionTitle}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {orderingState?.message || t.startDiningSessionBody}
              </p>
            </div>
            {errorMsg ? <p className="text-xs font-semibold text-red-600">{errorMsg}</p> : null}
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleActivate()}
              className="h-11 w-full bg-emeraldDeep text-white hover:bg-emerald-900"
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              {submitting ? t.verifyingSession : t.activateSessionBtn}
            </Button>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}
