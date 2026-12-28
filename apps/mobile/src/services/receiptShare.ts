import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking } from 'react-native';

export interface ReceiptSharePayload {
  restaurantName: string;
  invoiceNumber: string;
  totalFormatted: string;
  issuedAt: string;
  receiptUrl?: string;
  items: Array<{ name: string; qty: number; lineTotalFormatted: string }>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function printOrShareReceiptPdf(payload: ReceiptSharePayload): Promise<void> {
  const rows = payload.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)} × ${item.qty}</td><td style="text-align:right">${escapeHtml(item.lineTotalFormatted)}</td></tr>`
    )
    .join('');

  const html = `
    <html>
      <body style="font-family: sans-serif; padding: 20px; color: #172033;">
        <h2 style="margin:0 0 4px 0;">${escapeHtml(payload.restaurantName)}</h2>
        <p style="margin:0 0 12px 0; color:#475569; font-size:12px;">
          Invoice #${escapeHtml(payload.invoiceNumber)} · ${escapeHtml(payload.issuedAt)}
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:14px;">
          ${rows}
        </table>
        <hr style="margin:12px 0; border:none; border-top:1px solid #cbd5e1;" />
        <h3 style="display:flex; justify-content:space-between; margin:0;">
          <span>Total</span>
          <span>${escapeHtml(payload.totalFormatted)}</span>
        </h3>
        <p style="margin-top:16px; font-size:11px; color:#64748b;">
          Generated via RestroPilot · The Future of Restaurant Management
        </p>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Receipt ${payload.invoiceNumber}`,
    });
  }
}

export async function shareReceiptViaWhatsApp(payload: ReceiptSharePayload): Promise<boolean> {
  const message = [
    `${payload.restaurantName} — Digital Receipt`,
    `Invoice: #${payload.invoiceNumber}`,
    `Total: ${payload.totalFormatted}`,
    payload.receiptUrl ? `View Receipt: ${payload.receiptUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const supported = await Linking.canOpenURL(url);
  if (!supported) return false;
  await Linking.openURL(url);
  return true;
}
