import * as React from 'react';
import QRCode from 'qrcode';
import { Copy, Check, QrCode, ShieldAlert } from 'lucide-react';
import type { PaymentStatus } from '@restropilot/types';
import { cn, formatCurrencyFromPaise } from '@restropilot/utils';
import { Button } from '../Button';
import { PaymentRecordStatusBadge } from './BillingStatusBadges';

export interface UpiQrPaymentCardProps {
  payeeName: string;
  upiId: string;
  amountPaise: number;
  currency?: string;
  transactionRef: string;
  upiUri: string;
  invoiceNumber: string;
  attemptStatus?: PaymentStatus;
  expiresAt?: string | null;
  instructions?: string | null;
  className?: string;
}

export function UpiQrPaymentCard({
  payeeName,
  upiId,
  amountPaise,
  currency = 'INR',
  transactionRef,
  upiUri,
  invoiceNumber,
  attemptStatus = 'AWAITING_VERIFICATION',
  expiresAt,
  instructions,
  className,
}: UpiQrPaymentCardProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('');
  const [qrError, setQrError] = React.useState<string | null>(null);
  const [copiedUri, setCopiedUri] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setQrError(null);
    if (!upiUri) {
      setQrDataUrl('');
      return;
    }
    void QRCode.toDataURL(upiUri, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#090E1A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err: unknown) => {
        if (active) {
          setQrError(err instanceof Error ? err.message : 'Unable to render UPI QR code');
        }
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  const handleCopy = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && upiUri) {
      await navigator.clipboard.writeText(upiUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    }
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200 bg-white p-4 shadow-subtle dark:border-slate-800 dark:bg-[#151D30]',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <QrCode className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Direct UPI Payment QR
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Invoice {invoiceNumber}
            </p>
          </div>
        </div>
        <PaymentRecordStatusBadge status={attemptStatus} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr] sm:items-center">
        <div className="mx-auto flex h-[196px] w-[196px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white p-2.5 dark:border-slate-700">
          {qrError ? (
            <p className="px-2 text-center text-xs text-red-600">{qrError}</p>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`UPI payment QR for ${invoiceNumber}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs text-slate-500">Generating QR...</span>
          )}
        </div>

        <div className="space-y-2.5 text-sm">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Payable Amount
            </p>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {formatCurrencyFromPaise(amountPaise, currency)}
            </p>
          </div>

          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <p>
              <span className="font-semibold text-slate-800 dark:text-slate-100">Payee:</span>{' '}
              {payeeName}
            </p>
            <p>
              <span className="font-semibold text-slate-800 dark:text-slate-100">UPI ID:</span>{' '}
              <span className="font-mono">{upiId}</span>
            </p>
            <p>
              <span className="font-semibold text-slate-800 dark:text-slate-100">Ref:</span>{' '}
              <span className="font-mono">{transactionRef}</span>
            </p>
            {expiresAt ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Attempt expires: {new Date(expiresAt).toLocaleTimeString()}
              </p>
            ) : null}
          </div>

          {instructions ? (
            <p className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
              {instructions}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleCopy()}
              disabled={!upiUri}
            >
              {copiedUri ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                  Copied UPI Link
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Copy UPI URI
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p>
          Scanning or displaying this QR does <strong>not</strong> mark the invoice as paid. Verify
          the credit in your merchant UPI app / bank statement and enter the UTR below to confirm.
        </p>
      </div>
    </div>
  );
}
