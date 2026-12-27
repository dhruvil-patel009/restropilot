import * as React from 'react';
import QRCode from 'qrcode';
import type {
  InvoiceRecord,
  PaymentRecord,
  ReceiptPrintFormat,
} from '@restropilot/types';
import { cn, formatCurrencyFromPaise } from '@restropilot/utils';

export interface ReceiptDocumentViewProps {
  restaurantName: string;
  currency?: string;
  format: ReceiptPrintFormat;
  invoice: Pick<
    InvoiceRecord,
    | 'invoiceNumber'
    | 'status'
    | 'settlementStatus'
    | 'billingMode'
    | 'tableLabelSnapshot'
    | 'cashierNameSnapshot'
    | 'customerNameSnapshot'
    | 'customerPhoneSnapshot'
    | 'customerGstinSnapshot'
    | 'taxSupplyType'
    | 'gstEnabledSnapshot'
    | 'taxInclusiveSnapshot'
    | 'supplierGstinSnapshot'
    | 'supplierLegalNameSnapshot'
    | 'supplierAddressSnapshot'
    | 'subtotalPaise'
    | 'itemDiscountTotalPaise'
    | 'invoiceDiscountTotalPaise'
    | 'discountPaise'
    | 'taxableSubtotalPaise'
    | 'cgstTotalPaise'
    | 'sgstTotalPaise'
    | 'igstTotalPaise'
    | 'taxPaise'
    | 'serviceChargePaise'
    | 'roundOffPaise'
    | 'totalPaise'
    | 'paidPaise'
    | 'refundedPaise'
    | 'outstandingPaise'
    | 'upiUriSnapshot'
    | 'finalizedAt'
    | 'issuedAt'
    | 'paidAt'
    | 'reprintCount'
    | 'items'
    | 'taxDetails'
  >;
  payments?: Array<
    Pick<PaymentRecord, 'id' | 'method' | 'status' | 'amountPaise' | 'referenceNumber'>
  >;
  receiptHeader?: string | null;
  receiptFooter?: string | null;
  showLogo?: boolean;
  showGstin?: boolean;
  showHsnSac?: boolean;
  showCashierName?: boolean;
  showTableLabel?: boolean;
  showUpiQrWhenUnpaid?: boolean;
  className?: string;
}

export function ReceiptDocumentView({
  restaurantName,
  currency = 'INR',
  format,
  invoice,
  payments = [],
  receiptHeader,
  receiptFooter,
  showLogo = true,
  showGstin = true,
  showHsnSac = true,
  showCashierName = true,
  showTableLabel = true,
  showUpiQrWhenUnpaid = true,
  className,
}: ReceiptDocumentViewProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('');

  const shouldRenderUpiQr =
    showUpiQrWhenUnpaid &&
    invoice.status !== 'VOID' &&
    invoice.status !== 'DRAFT' &&
    invoice.settlementStatus !== 'PAID' &&
    invoice.settlementStatus !== 'REFUNDED' &&
    invoice.outstandingPaise > 0 &&
    Boolean(invoice.upiUriSnapshot);

  React.useEffect(() => {
    let active = true;
    if (!shouldRenderUpiQr || !invoice.upiUriSnapshot) {
      setQrDataUrl('');
      return;
    }
    void QRCode.toDataURL(invoice.upiUriSnapshot, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#090E1A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [shouldRenderUpiQr, invoice.upiUriSnapshot]);

  const widthClass =
    format === '58mm'
      ? 'max-w-[270px] p-3 text-[11px] font-mono'
      : format === '80mm'
        ? 'max-w-[360px] p-4 text-xs font-mono'
        : 'w-full max-w-[760px] p-8 text-sm font-sans';

  const statusBanner =
    invoice.status === 'VOID'
      ? { text: 'VOIDED INVOICE — NOT VALID', tone: 'bg-red-100 text-red-900 border-red-300' }
      : invoice.status === 'DRAFT'
        ? { text: 'PROFORMA ESTIMATE — NOT A TAX INVOICE', tone: 'bg-slate-200 text-slate-900 border-slate-300' }
        : invoice.settlementStatus === 'PAID'
          ? { text: 'PAID RECEIPT', tone: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
          : invoice.settlementStatus === 'REFUNDED' || invoice.settlementStatus === 'PARTIALLY_REFUNDED'
            ? {
                text: `TAX INVOICE (${invoice.settlementStatus.replace('_', ' ')})`,
                tone: 'bg-orange-100 text-orange-900 border-orange-300',
              }
            : { text: 'UNPAID TAX INVOICE — PAYMENT DUE', tone: 'bg-amber-100 text-amber-900 border-amber-300' };

  const activePayments = payments.filter(
    (p) =>
      p.status === 'VERIFIED' ||
      p.status === 'CONFIRMED' ||
      p.status === 'PARTIALLY_REFUNDED'
  );

  const issuedTimestamp = invoice.finalizedAt ?? invoice.issuedAt ?? new Date().toISOString();

  return (
    <article
      className={cn(
        'mx-auto rounded-xl border border-slate-300 bg-white text-slate-900 shadow-subtle print:border-0 print:shadow-none',
        widthClass,
        className
      )}
      aria-label={`Receipt ${invoice.invoiceNumber}`}
    >
      <div
        className={cn(
          'mb-3 rounded border px-2 py-1 text-center text-[10px] font-bold tracking-wide',
          statusBanner.tone
        )}
      >
        {statusBanner.text}
        {invoice.reprintCount > 0 ? ` • REPRINT #${invoice.reprintCount}` : ''}
      </div>

      <header className="border-b border-dashed border-slate-300 pb-3 text-center">
        {showLogo ? (
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-700">
            RestroPilot Orbit POS
          </p>
        ) : null}
        <h3 className={cn('font-bold', format === 'A4' ? 'text-xl' : 'text-sm')}>
          {invoice.supplierLegalNameSnapshot || restaurantName}
        </h3>
        {receiptHeader ? <p className="mt-0.5 text-[11px] text-slate-600">{receiptHeader}</p> : null}
        {invoice.supplierAddressSnapshot ? (
          <p className="mt-0.5 text-[11px] text-slate-600">{invoice.supplierAddressSnapshot}</p>
        ) : null}
        {showGstin && invoice.gstEnabledSnapshot && invoice.supplierGstinSnapshot ? (
          <p className="mt-1 font-semibold text-slate-800">
            GSTIN: {invoice.supplierGstinSnapshot}
          </p>
        ) : (
          <p className="mt-1 text-[10px] text-slate-500">
            {invoice.taxSupplyType === 'UNREGISTERED'
              ? 'Unregistered / Non-GST Supply'
              : 'Tax Invoice'}
          </p>
        )}
      </header>

      <div className="grid grid-cols-2 gap-x-2 gap-y-1 border-b border-dashed border-slate-300 py-2.5 text-[11px]">
        <div>
          <span className="text-slate-500">Bill No:</span>{' '}
          <strong className="text-slate-900">{invoice.invoiceNumber}</strong>
        </div>
        <div className="text-right">
          <span className="text-slate-500">Mode:</span>{' '}
          <strong>{invoice.billingMode.replace('_', ' ')}</strong>
        </div>
        {showTableLabel && invoice.tableLabelSnapshot ? (
          <div>
            <span className="text-slate-500">Table:</span> {invoice.tableLabelSnapshot}
          </div>
        ) : null}
        {showCashierName && invoice.cashierNameSnapshot ? (
          <div className="text-right">
            <span className="text-slate-500">Cashier:</span> {invoice.cashierNameSnapshot}
          </div>
        ) : null}
        <div>
          <span className="text-slate-500">Date:</span>{' '}
          {new Date(issuedTimestamp).toLocaleDateString('en-IN')}
        </div>
        <div className="text-right">
          <span className="text-slate-500">Time:</span>{' '}
          {new Date(issuedTimestamp).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
        {invoice.customerNameSnapshot ? (
          <div className="col-span-2 pt-0.5">
            <span className="text-slate-500">Customer:</span> {invoice.customerNameSnapshot}
            {invoice.customerPhoneSnapshot ? ` (${invoice.customerPhoneSnapshot})` : ''}
            {invoice.customerGstinSnapshot ? ` • GSTIN ${invoice.customerGstinSnapshot}` : ''}
          </div>
        ) : null}
      </div>

      <table className="w-full border-collapse border-b border-dashed border-slate-300 py-2 text-left">
        <thead>
          <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
            <th className="py-1.5">Item</th>
            <th className="py-1.5 text-center">Qty</th>
            <th className="py-1.5 text-right">Rate</th>
            <th className="py-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item) => (
            <tr key={item.id} className="border-b border-slate-100 align-top">
              <td className="py-1.5 pr-1">
                <div className="font-medium text-slate-900">
                  {item.itemNameSnapshot}
                  {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                </div>
                {item.addonsSummarySnapshot.length > 0 ? (
                  <div className="text-[10px] text-slate-500">
                    + {item.addonsSummarySnapshot.map((a) => a.addonName).join(', ')}
                  </div>
                ) : null}
                {showHsnSac && invoice.gstEnabledSnapshot ? (
                  <div className="text-[10px] text-slate-500">
                    SAC {item.hsnSacCode} • GST {(item.taxRateBps / 100).toFixed(1)}%
                    {item.taxInclusive ? ' (Incl.)' : ''}
                  </div>
                ) : null}
              </td>
              <td className="py-1.5 text-center">{item.quantity}</td>
              <td className="py-1.5 text-right">
                {(item.unitPricePaise / 100).toFixed(2)}
              </td>
              <td className="py-1.5 text-right font-semibold">
                {((item.grossLinePaise || item.lineTotalPaise) / 100).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 border-b border-dashed border-slate-300 py-2.5">
        <div className="flex justify-between">
          <span className="text-slate-600">Gross Subtotal</span>
          <span>{formatCurrencyFromPaise(invoice.subtotalPaise, currency)}</span>
        </div>
        {invoice.discountPaise > 0 ? (
          <div className="flex justify-between text-emerald-700">
            <span>Discounts</span>
            <span>-{formatCurrencyFromPaise(invoice.discountPaise, currency)}</span>
          </div>
        ) : null}
        {invoice.gstEnabledSnapshot ? (
          <>
            <div className="flex justify-between text-slate-600">
              <span>Taxable Value</span>
              <span>{formatCurrencyFromPaise(invoice.taxableSubtotalPaise, currency)}</span>
            </div>
            {invoice.cgstTotalPaise > 0 ? (
              <div className="flex justify-between text-slate-600">
                <span>CGST</span>
                <span>{formatCurrencyFromPaise(invoice.cgstTotalPaise, currency)}</span>
              </div>
            ) : null}
            {invoice.sgstTotalPaise > 0 ? (
              <div className="flex justify-between text-slate-600">
                <span>SGST</span>
                <span>{formatCurrencyFromPaise(invoice.sgstTotalPaise, currency)}</span>
              </div>
            ) : null}
            {invoice.igstTotalPaise > 0 ? (
              <div className="flex justify-between text-slate-600">
                <span>IGST</span>
                <span>{formatCurrencyFromPaise(invoice.igstTotalPaise, currency)}</span>
              </div>
            ) : null}
          </>
        ) : null}
        {invoice.serviceChargePaise > 0 ? (
          <div className="flex justify-between text-slate-600">
            <span>Service Charge</span>
            <span>{formatCurrencyFromPaise(invoice.serviceChargePaise, currency)}</span>
          </div>
        ) : null}
        {invoice.roundOffPaise !== 0 ? (
          <div className="flex justify-between text-slate-600">
            <span>Round Off</span>
            <span>
              {invoice.roundOffPaise > 0 ? '+' : ''}
              {formatCurrencyFromPaise(invoice.roundOffPaise, currency)}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
          <span>Grand Total</span>
          <span>{formatCurrencyFromPaise(invoice.totalPaise, currency)}</span>
        </div>
        <div className="flex justify-between text-emerald-700">
          <span>Paid</span>
          <span>{formatCurrencyFromPaise(invoice.paidPaise, currency)}</span>
        </div>
        {invoice.refundedPaise > 0 ? (
          <div className="flex justify-between text-orange-700">
            <span>Refunded</span>
            <span>{formatCurrencyFromPaise(invoice.refundedPaise, currency)}</span>
          </div>
        ) : null}
        {invoice.outstandingPaise > 0 ? (
          <div className="flex justify-between font-semibold text-amber-800">
            <span>Balance Due</span>
            <span>{formatCurrencyFromPaise(invoice.outstandingPaise, currency)}</span>
          </div>
        ) : null}
      </div>

      {invoice.gstEnabledSnapshot && invoice.taxDetails.length > 0 ? (
        <div className="border-b border-dashed border-slate-300 py-2 text-[10px]">
          <p className="mb-1 font-bold uppercase text-slate-600">GST Tax Breakup</p>
          <div className="grid grid-cols-5 font-semibold text-slate-500">
            <span>SAC/Rate</span>
            <span className="text-right">Taxable</span>
            <span className="text-right">CGST</span>
            <span className="text-right">SGST</span>
            <span className="text-right">IGST</span>
          </div>
          {invoice.taxDetails.map((slab) => (
            <div key={slab.id} className="grid grid-cols-5 text-slate-700">
              <span>
                {slab.hsnSacCode} ({(slab.taxRateBps / 100).toFixed(1)}%)
              </span>
              <span className="text-right">{(slab.taxablePaise / 100).toFixed(2)}</span>
              <span className="text-right">{(slab.cgstPaise / 100).toFixed(2)}</span>
              <span className="text-right">{(slab.sgstPaise / 100).toFixed(2)}</span>
              <span className="text-right">{(slab.igstPaise / 100).toFixed(2)}</span>
            </div>
          ))}
        </div>
      ) : null}

      {activePayments.length > 0 ? (
        <div className="border-b border-dashed border-slate-300 py-2 text-[11px]">
          <p className="mb-1 font-bold uppercase text-slate-600">Confirmed Payments</p>
          {activePayments.map((p) => (
            <div key={p.id} className="flex justify-between">
              <span>
                {p.method}
                {p.referenceNumber ? ` (${p.referenceNumber})` : ''}
              </span>
              <span>{formatCurrencyFromPaise(p.amountPaise, currency)}</span>
            </div>
          ))}
        </div>
      ) : null}

      {shouldRenderUpiQr && qrDataUrl ? (
        <div className="border-b border-dashed border-slate-300 py-3 text-center">
          <p className="mb-1 text-[10px] font-bold uppercase text-slate-700">
            Scan to Pay Balance Due ({formatCurrencyFromPaise(invoice.outstandingPaise, currency)})
          </p>
          <img
            src={qrDataUrl}
            alt="Invoice UPI payment QR"
            className="mx-auto h-28 w-28 rounded border border-slate-200 p-1"
          />
        </div>
      ) : null}

      <footer className="pt-2.5 text-center text-[11px] text-slate-600">
        {receiptFooter ? <p className="font-medium text-slate-800">{receiptFooter}</p> : null}
        <p className="mt-1 text-[10px] text-slate-400">
          Powered by RestroPilot Orbit OS • All amounts in {currency}
        </p>
      </footer>
    </article>
  );
}
