import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { InvoiceRecord, PaymentRecord } from '@restropilot/types';
import { buildCsvContent, formatCurrencyFromPaise } from '@restropilot/utils';
import { triggerBlobDownload } from './qrExportService';

export function downloadBillingCsvReport(
  filename: string,
  headers: string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null>>
): void {
  const csv = buildCsvContent({ headers, rows });
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

export async function downloadInvoicePdf(params: {
  restaurantName: string;
  currency: string;
  invoice: InvoiceRecord;
  payments: PaymentRecord[];
}): Promise<void> {
  const { restaurantName, currency, invoice, payments } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;

  const badgeText =
    invoice.status === 'VOID'
      ? 'VOIDED INVOICE'
      : invoice.status === 'DRAFT'
        ? 'PROFORMA DRAFT (NOT A TAX INVOICE)'
        : invoice.settlementStatus === 'PAID'
          ? 'PAID RECEIPT'
          : 'UNPAID TAX INVOICE';

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, pageWidth - 28, 8, 'F');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(badgeText, pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setFontSize(15);
  doc.text(invoice.supplierLegalNameSnapshot || restaurantName, 14, y);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  y += 6;
  if (invoice.supplierAddressSnapshot) {
    doc.text(invoice.supplierAddressSnapshot, 14, y);
    y += 5;
  }
  if (invoice.gstEnabledSnapshot && invoice.supplierGstinSnapshot) {
    doc.text(`GSTIN: ${invoice.supplierGstinSnapshot}`, 14, y);
    y += 5;
  }

  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, pageWidth - 14, y);
  y += 6;

  doc.setFontSize(10);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, 14, y);
  doc.text(`Mode: ${invoice.billingMode.replace('_', ' ')}`, pageWidth - 14, y, { align: 'right' });
  y += 5;
  doc.text(
    `Date: ${new Date(invoice.finalizedAt ?? invoice.issuedAt ?? invoice.createdAt).toLocaleString('en-IN')}`,
    14,
    y
  );
  if (invoice.tableLabelSnapshot) {
    doc.text(`Table: ${invoice.tableLabelSnapshot}`, pageWidth - 14, y, { align: 'right' });
  }
  y += 5;
  if (invoice.customerNameSnapshot) {
    doc.text(
      `Customer: ${invoice.customerNameSnapshot}${invoice.customerPhoneSnapshot ? ` (${invoice.customerPhoneSnapshot})` : ''}${invoice.customerGstinSnapshot ? ` • GSTIN ${invoice.customerGstinSnapshot}` : ''}`,
      14,
      y
    );
    y += 5;
  }

  y += 3;
  doc.setFont('helvetica', 'bold');
  doc.text('Item', 14, y);
  doc.text('Qty', 112, y, { align: 'right' });
  doc.text('Rate', 146, y, { align: 'right' });
  doc.text('Net Total', pageWidth - 14, y, { align: 'right' });
  y += 3;
  doc.line(14, y, pageWidth - 14, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  for (const item of invoice.items) {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }
    const label = item.variantNameSnapshot
      ? `${item.itemNameSnapshot} (${item.variantNameSnapshot})`
      : item.itemNameSnapshot;
    doc.text(label.slice(0, 52), 14, y);
    doc.text(String(item.quantity), 112, y, { align: 'right' });
    doc.text((item.unitPricePaise / 100).toFixed(2), 146, y, { align: 'right' });
    doc.text(((item.netLineTotalPaise || item.lineTotalPaise) / 100).toFixed(2), pageWidth - 14, y, {
      align: 'right',
    });
    y += 5;
  }

  y += 3;
  doc.line(14, y, pageWidth - 14, y);
  y += 6;

  const summaryRows: Array<[string, string]> = [
    ['Subtotal', formatCurrencyFromPaise(invoice.subtotalPaise, currency)],
  ];
  if (invoice.discountPaise > 0) {
    summaryRows.push(['Discounts', `-${formatCurrencyFromPaise(invoice.discountPaise, currency)}`]);
  }
  if (invoice.cgstTotalPaise > 0) {
    summaryRows.push(['CGST', formatCurrencyFromPaise(invoice.cgstTotalPaise, currency)]);
  }
  if (invoice.sgstTotalPaise > 0) {
    summaryRows.push(['SGST', formatCurrencyFromPaise(invoice.sgstTotalPaise, currency)]);
  }
  if (invoice.igstTotalPaise > 0) {
    summaryRows.push(['IGST', formatCurrencyFromPaise(invoice.igstTotalPaise, currency)]);
  }
  if (invoice.serviceChargePaise > 0) {
    summaryRows.push(['Service Charge', formatCurrencyFromPaise(invoice.serviceChargePaise, currency)]);
  }
  if (invoice.roundOffPaise !== 0) {
    summaryRows.push(['Round Off', formatCurrencyFromPaise(invoice.roundOffPaise, currency)]);
  }
  summaryRows.push(['Grand Total', formatCurrencyFromPaise(invoice.totalPaise, currency)]);
  summaryRows.push(['Paid', formatCurrencyFromPaise(invoice.paidPaise, currency)]);
  if (invoice.outstandingPaise > 0) {
    summaryRows.push(['Balance Due', formatCurrencyFromPaise(invoice.outstandingPaise, currency)]);
  }

  for (const [label, value] of summaryRows) {
    doc.setFont('helvetica', label === 'Grand Total' ? 'bold' : 'normal');
    doc.text(label, 120, y);
    doc.text(value, pageWidth - 14, y, { align: 'right' });
    y += 5;
  }

  const confirmedPayments = payments.filter(
    (p) => p.invoiceId === invoice.id && (p.status === 'CONFIRMED' || p.status === 'VERIFIED')
  );
  if (confirmedPayments.length > 0) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.text('Confirmed Payments:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const p of confirmedPayments) {
      doc.text(
        `${p.method}${p.referenceNumber ? ` • Ref ${p.referenceNumber}` : ''} — ${formatCurrencyFromPaise(p.amountPaise, currency)}`,
        14,
        y
      );
      y += 5;
    }
  }

  if (
    invoice.status !== 'VOID' &&
    invoice.status !== 'DRAFT' &&
    invoice.settlementStatus !== 'PAID' &&
    invoice.outstandingPaise > 0 &&
    invoice.upiUriSnapshot
  ) {
    const qrDataUrl = await QRCode.toDataURL(invoice.upiUriSnapshot, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
    });
    if (y > 220) {
      doc.addPage();
      y = 20;
    }
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('Scan UPI QR to Pay Balance Due', 14, y);
    doc.addImage(qrDataUrl, 'PNG', 14, y + 3, 36, 36);
  }

  doc.save(`${invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]+/g, '_')}.pdf`);
}
