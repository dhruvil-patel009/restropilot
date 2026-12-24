import * as React from 'react';
import QRCode from 'qrcode';
import type { QrCardSettings } from '@restropilot/types';
import {
  cn,
  getQrCardDimensionsInches,
  getQrCardLocalizedCopy,
} from '@restropilot/utils';

export interface QrCodeCardPreviewProps {
  restaurantName: string;
  tableDisplayName: string;
  tableCode: string;
  qrUrl: string;
  settings: QrCardSettings;
  logoUrl?: string | null;
  floorName?: string | null;
  sectionName?: string | null;
  className?: string;
}

export function QrCodeCardPreview({
  restaurantName,
  tableDisplayName,
  tableCode,
  qrUrl,
  settings,
  logoUrl,
  floorName,
  sectionName,
  className,
}: QrCodeCardPreviewProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('');
  const [qrError, setQrError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    setQrError(null);
    void QRCode.toDataURL(qrUrl || 'https://restropilot.example/q/preview', {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err: unknown) => {
        if (active) {
          setQrError(err instanceof Error ? err.message : 'Failed to render QR code');
        }
      });
    return () => {
      active = false;
    };
  }, [qrUrl]);

  const copy = getQrCardLocalizedCopy(settings.language);
  const dims = getQrCardDimensionsInches(
    settings.cardSize,
    settings.customWidthIn,
    settings.customHeightIn
  );
  const aspectRatio = dims.widthIn / dims.heightIn;

  const borderClass =
    settings.borderStyle === 'sharp'
      ? 'rounded-none border-2'
      : settings.borderStyle === 'double'
        ? 'rounded-2xl border-4 border-double'
        : settings.borderStyle === 'minimal'
          ? 'rounded-xl border'
          : 'rounded-2xl border-2';

  return (
    <article
      className={cn(
        'relative mx-auto flex w-full max-w-[340px] flex-col items-center justify-between overflow-hidden p-5 text-center shadow-elevated transition-all',
        borderClass,
        className
      )}
      style={{
        backgroundColor: settings.backgroundColor,
        color: settings.textColor,
        borderColor: settings.accentColor,
        aspectRatio: aspectRatio > 0.55 && aspectRatio < 1.5 ? `${dims.widthIn} / ${dims.heightIn}` : undefined,
      }}
      aria-label={`QR card preview for ${restaurantName} ${tableDisplayName}`}
    >
      {/* Top accent bar */}
      <div
        className="absolute inset-x-0 top-0 h-2"
        style={{ backgroundColor: settings.primaryColor }}
        aria-hidden="true"
      />

      {/* Brand header kept cleanly above QR quiet zone */}
      <header className="mt-2 flex flex-col items-center gap-1.5">
        {settings.showLogo ? (
          logoUrl ? (
            <img
              src={logoUrl}
              alt={`${restaurantName} logo`}
              className="h-11 w-11 rounded-full border object-cover shadow-sm"
              style={{ borderColor: settings.accentColor }}
            />
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: settings.primaryColor }}
              aria-hidden="true"
            >
              {restaurantName.trim().slice(0, 2).toUpperCase() || 'RP'}
            </div>
          )
        ) : null}

        <p className="font-heading text-base font-bold tracking-tight">
          {restaurantName || 'Your Restaurant'}
        </p>

        <span
          className="inline-block rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
          style={{ backgroundColor: settings.accentColor }}
        >
          {settings.heading || copy.heading}
        </span>
      </header>

      {/* High-contrast white quiet-zone container guarantees camera scan reliability */}
      <div className="my-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {qrError ? (
          <div className="flex h-40 w-40 items-center justify-center text-xs text-red-600">
            {qrError}
          </div>
        ) : qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`QR code for ${tableDisplayName}`}
            className="h-40 w-40 select-none"
            draggable={false}
          />
        ) : (
          <div
            className="h-40 w-40 animate-pulse rounded bg-slate-100"
            aria-label="Generating QR code"
          />
        )}
      </div>

      {/* Table identification & scan instructions */}
      <footer className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {settings.showTableName ? (
            <span className="font-heading text-sm font-bold">
              {tableDisplayName || `${copy.tableLabelPrefix} ${tableCode}`}
            </span>
          ) : null}
          {settings.showTableCode && tableCode ? (
            <span
              className="rounded-md border px-2 py-0.5 font-mono text-xs font-semibold"
              style={{ borderColor: settings.accentColor }}
            >
              {tableCode}
            </span>
          ) : null}
        </div>

        {(floorName || sectionName) ? (
          <p className="text-[11px] opacity-75">
            {[floorName, sectionName].filter(Boolean).join(' · ')}
          </p>
        ) : null}

        <p className="max-w-[260px] text-xs leading-relaxed opacity-85">
          {settings.instruction || copy.instruction}
        </p>

        <p className="pt-1 text-[10px] font-medium uppercase tracking-wider opacity-60">
          {dims.widthIn} × {dims.heightIn} in · {copy.poweredBy}
        </p>
      </footer>
    </article>
  );
}
