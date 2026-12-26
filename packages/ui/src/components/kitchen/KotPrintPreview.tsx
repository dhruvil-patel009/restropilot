import * as React from 'react';
import { AlertTriangle, Check, Printer } from 'lucide-react';
import type { KitchenPaperSize, KotPrintDocumentPayload } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { Button } from '../Button';
import { ResponsiveModal } from '../ResponsiveModal';
import { StatusBadge } from '../StatusBadge';

/**
 * Day 17 Electron Desktop Silent Thermal Print Bridge Contract.
 * Desktop host injects `window.restropilotDesktop.printKot` safely via preload contextBridge
 * without exposing Node.js primitives to the web renderer.
 */
export interface RestroPilotDesktopPrintBridge {
  printKot?: (payload: KotPrintDocumentPayload) => Promise<{ ok: boolean; error?: string }>;
}

declare global {
  interface Window {
    restropilotDesktop?: RestroPilotDesktopPrintBridge;
  }
}

export interface KotPrintPreviewProps {
  documentData: KotPrintDocumentPayload;
  paperSize: KitchenPaperSize;
  onChangePaperSize?: (size: KitchenPaperSize) => void;
  onExecutePrint: (paperSize: KitchenPaperSize) => Promise<void> | void;
  printing?: boolean;
  printError?: string | null;
  printSuccess?: boolean;
}

const WIDTH_CLASS: Record<KitchenPaperSize, string> = {
  '58mm': 'max-w-[240px] text-[11px]',
  '80mm': 'max-w-[330px] text-xs',
  A4: 'max-w-[540px] text-sm',
};

export function KotPrintPreview({
  documentData,
  paperSize,
  onChangePaperSize,
  onExecutePrint,
  printing = false,
  printError = null,
  printSuccess = false,
}: KotPrintPreviewProps) {
  const formattedTime = React.useMemo(() => {
    const dt = new Date(documentData.acceptedAt);
    return Number.isNaN(dt.getTime()) ? documentData.acceptedAt : dt.toLocaleString();
  }, [documentData.acceptedAt]);

  return (
    <div className="space-y-4">
      {/* Paper Size Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-1.5 rounded-xl border bg-muted/40 p-1">
          {(['58mm', '80mm', 'A4'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onChangePaperSize?.(sz)}
              className={cn(
                'rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-colors',
                paperSize === sz
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {sz} Thermal / Sheet
            </button>
          ))}
        </div>

        <StatusBadge
          label={
            typeof window !== 'undefined' && window.restropilotDesktop?.printKot
              ? 'Desktop Silent Printer Ready'
              : 'Browser Print Workflow'
          }
          tone="info"
          dot={false}
        />
      </div>

      {/* KOT Receipt Sheet (Strictly Operational — Zero Payment / Billing Fields) */}
      <div className="flex justify-center rounded-2xl border bg-muted/30 p-4 sm:p-6 print:border-0 print:bg-white print:p-0">
        <div
          id="kot-printable-slip"
          className={cn(
            'w-full rounded-lg border border-slate-300 bg-white p-4 font-mono text-slate-950 shadow-sm print:border-0 print:shadow-none',
            WIDTH_CLASS[paperSize]
          )}
        >
          {documentData.isReprint ? (
            <div className="mb-2 border-y-2 border-dashed border-slate-900 py-1 text-center font-extrabold uppercase tracking-wider">
              *** REPRINT #{documentData.printSequence} ***
            </div>
          ) : null}

          <div className="border-b border-dashed border-slate-400 pb-2 text-center">
            <p className="text-sm font-extrabold uppercase tracking-wide">
              {documentData.restaurantName}
            </p>
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-700">
              KITCHEN ORDER TICKET
            </p>
          </div>

          <div className="mt-2 space-y-1 border-b border-dashed border-slate-400 pb-2">
            <div className="flex justify-between font-bold">
              <span>{documentData.ticketNumber}</span>
              <span>{documentData.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>STATION:</span>
              <span className="font-bold uppercase">{documentData.stationName}</span>
            </div>
            <div className="flex justify-between">
              <span>TABLE:</span>
              <span className="font-bold">
                {documentData.tableLabel}
                {documentData.floorSection ? ` (${documentData.floorSection})` : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span>SOURCE:</span>
              <span>{documentData.orderSource.replace('_', ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span>TIME:</span>
              <span>{formattedTime}</span>
            </div>
            {documentData.priority !== 'NORMAL' ? (
              <div className="mt-1 bg-slate-950 px-2 py-0.5 text-center font-extrabold text-white">
                PRIORITY: {documentData.priority}
              </div>
            ) : null}
          </div>

          <div className="mt-2 space-y-2 border-b border-dashed border-slate-400 pb-2">
            <div className="flex justify-between border-b border-slate-300 pb-1 text-[10px] font-bold uppercase text-slate-600">
              <span>ITEM</span>
              <span>QTY</span>
            </div>
            {documentData.items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="space-y-0.5">
                <div className="flex justify-between gap-2 font-bold">
                  <span>
                    {item.name}
                    {item.variant ? ` (${item.variant})` : ''}
                  </span>
                  <span>x{item.quantity}</span>
                </div>
                {item.addons.length > 0 ? (
                  <p className="pl-2 text-[11px] text-slate-700">+ {item.addons.join(', ')}</p>
                ) : null}
                {item.allergens.length > 0 ? (
                  <p className="border border-slate-900 px-1.5 py-0.5 text-[10px] font-extrabold uppercase">
                    ALLERGEN: {item.allergens.join(', ')}
                  </p>
                ) : null}
                {item.specialInstructions ? (
                  <p className="pl-2 font-bold italic">* {item.specialInstructions}</p>
                ) : null}
              </div>
            ))}
          </div>

          <p className="mt-2 text-center text-[10px] text-slate-600">
            Format: {paperSize} · Kitchen Preparation Copy Only
          </p>
        </div>
      </div>

      {printError ? (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 print:hidden">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{printError}</span>
        </div>
      ) : null}

      {printSuccess ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200 print:hidden">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>KOT print event recorded and dispatched.</span>
        </div>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2 print:hidden">
        <Button
          type="button"
          variant="glow"
          disabled={printing}
          onClick={() => void onExecutePrint(paperSize)}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>
            {printing
              ? 'Dispatching Print...'
              : documentData.isReprint
                ? `Reprint KOT (${paperSize})`
                : `Print KOT (${paperSize})`}
          </span>
        </Button>
      </div>
    </div>
  );
}

export interface KotPrintModalProps {
  open: boolean;
  onClose: () => void;
  documentData: KotPrintDocumentPayload | null;
  paperSize: KitchenPaperSize;
  onChangePaperSize: (size: KitchenPaperSize) => void;
  onExecutePrint: (paperSize: KitchenPaperSize) => Promise<void> | void;
  printing?: boolean;
  printError?: string | null;
  printSuccess?: boolean;
}

export function KotPrintModal({
  open,
  onClose,
  documentData,
  paperSize,
  onChangePaperSize,
  onExecutePrint,
  printing,
  printError,
  printSuccess,
}: KotPrintModalProps) {
  if (!documentData) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={`KOT Print Preview · ${documentData.ticketNumber}`}
      description={`${documentData.stationName} · ${documentData.tableLabel}`}
      className="max-w-2xl"
    >
      <KotPrintPreview
        documentData={documentData}
        paperSize={paperSize}
        onChangePaperSize={onChangePaperSize}
        onExecutePrint={onExecutePrint}
        printing={printing}
        printError={printError}
        printSuccess={printSuccess}
      />
    </ResponsiveModal>
  );
}
