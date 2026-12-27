import { buildCsvContent, formatCurrencyFromPaise } from '@restropilot/utils';
import type {
  CsvReportPayload,
  InventoryItemRecord,
  PurchaseOrderRecord,
  SupplierRecord,
} from '@restropilot/types';
import { triggerBlobDownload } from './qrExportService';

export function downloadInventoryCsvReport(payload: CsvReportPayload): void {
  const csv = buildCsvContent(payload);
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, payload.filename);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printPurchaseOrderSheet(params: {
  restaurantName: string;
  currency: string;
  po: PurchaseOrderRecord;
  supplier: SupplierRecord | undefined;
  itemsById: Map<string, InventoryItemRecord>;
}): void {
  const { restaurantName, currency, po, supplier, itemsById } = params;
  const rowsHtml = po.items
    .map((line) => {
      const item = itemsById.get(line.inventoryItemId);
      return `<tr>
        <td>${escapeHtml(item?.name ?? 'Ingredient')} <small>(${escapeHtml(item?.sku ?? '')})</small></td>
        <td>${line.orderedQuantity} ${escapeHtml(line.purchaseUnitCode)}</td>
        <td>${line.receivedQuantity} ${escapeHtml(line.purchaseUnitCode)}</td>
        <td>${escapeHtml(formatCurrencyFromPaise(line.unitCostPaise, currency))}</td>
        <td>${(line.taxRateBps / 100).toFixed(2)}%</td>
        <td><strong>${escapeHtml(formatCurrencyFromPaise(line.lineTotalPaise, currency))}</strong></td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>PO ${escapeHtml(po.poNumber)} - ${escapeHtml(restaurantName)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 28px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    .totals { margin-top: 16px; text-align: right; font-size: 13px; }
  </style>
</head>
<body>
  <h1>Purchase Order: ${escapeHtml(po.poNumber)}</h1>
  <div class="meta">
    <div><strong>Restaurant:</strong> ${escapeHtml(restaurantName)}</div>
    <div><strong>Supplier:</strong> ${escapeHtml(supplier?.name ?? 'Supplier')} ${supplier?.gstin ? `(GSTIN: ${escapeHtml(supplier.gstin)})` : ''}</div>
    <div><strong>Status:</strong> ${escapeHtml(po.status)} | <strong>Expected Delivery:</strong> ${escapeHtml(po.expectedDeliveryDate ?? 'Not specified')}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Ingredient / SKU</th>
        <th>Ordered</th>
        <th>Received</th>
        <th>Unit Cost</th>
        <th>Tax</th>
        <th>Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div>Subtotal: ${escapeHtml(formatCurrencyFromPaise(po.subtotalPaise, currency))}</div>
    <div>Tax: ${escapeHtml(formatCurrencyFromPaise(po.taxPaise, currency))}</div>
    <div><strong>Grand Total: ${escapeHtml(formatCurrencyFromPaise(po.totalPaise, currency))}</strong></div>
  </div>
  ${po.notes ? `<p style="font-size:12px;margin-top:16px;"><strong>Notes:</strong> ${escapeHtml(po.notes)}</p>` : ''}
</body>
</html>`;

  const win = window.open('', '_blank', 'noopener,noreferrer,width=900,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}
