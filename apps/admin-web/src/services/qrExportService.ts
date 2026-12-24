import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { QrCardSettings } from '@restropilot/types';
import {
  getQrCardDimensionsInches,
  getQrCardLocalizedCopy,
} from '@restropilot/utils';

export interface PrintableTableQrItem {
  tableId: string;
  tableCode: string;
  displayName: string;
  floorName?: string | null;
  sectionName?: string | null;
  qrUrl: string;
}

export interface BrandedQrRenderContext {
  restaurantName: string;
  logoUrl?: string | null;
  settings: QrCardSettings;
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'table';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function generateRawQrSvg(qrUrl: string): Promise<string> {
  return QRCode.toString(qrUrl, {
    type: 'svg',
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

export async function generateRawQrPngDataUrl(qrUrl: string, widthPx = 1024): Promise<string> {
  return QRCode.toDataURL(qrUrl, {
    width: widthPx,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Renders a print-grade 300-DPI PNG data URL of a customized table QR card.
 * Preserves Unicode typography (EN/HI/GU) and maintains high-contrast white quiet zone around the QR.
 */
export async function renderBrandedQrCardDataUrl(
  item: PrintableTableQrItem,
  context: BrandedQrRenderContext,
  dpi = 300
): Promise<string> {
  const { settings, restaurantName, logoUrl } = context;
  const dims = getQrCardDimensionsInches(
    settings.cardSize,
    settings.customWidthIn,
    settings.customHeightIn
  );
  const copy = getQrCardLocalizedCopy(settings.language);
  const widthPx = Math.round(dims.widthIn * dpi);
  const heightPx = Math.round(dims.heightIn * dpi);

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return generateRawQrPngDataUrl(item.qrUrl, 1024);
  }

  // Card background
  ctx.fillStyle = settings.backgroundColor;
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Outer decorative border
  const inset = Math.round(widthPx * 0.035);
  const borderRadius = settings.borderStyle === 'sharp' ? 0 : Math.round(widthPx * 0.045);
  ctx.strokeStyle = settings.accentColor;
  ctx.lineWidth = Math.max(4, Math.round(widthPx * 0.01));
  drawRoundedRectPath(ctx, inset, inset, widthPx - inset * 2, heightPx - inset * 2, borderRadius);
  ctx.stroke();

  if (settings.borderStyle === 'double') {
    const inner = inset + Math.round(widthPx * 0.02);
    ctx.lineWidth = Math.max(2, Math.round(widthPx * 0.004));
    drawRoundedRectPath(ctx, inner, inner, widthPx - inner * 2, heightPx - inner * 2, Math.max(0, borderRadius - 10));
    ctx.stroke();
  }

  // Top primary accent ribbon
  ctx.fillStyle = settings.primaryColor;
  ctx.fillRect(inset, inset, widthPx - inset * 2, Math.round(heightPx * 0.03));

  let cursorY = inset + Math.round(heightPx * 0.08);
  const centerX = widthPx / 2;

  // Optional circular brand mark (kept cleanly above QR zone)
  if (settings.showLogo) {
    const logoSize = Math.round(Math.min(widthPx, heightPx) * 0.11);
    const logoImg = logoUrl ? await loadImageElement(logoUrl) : null;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, cursorY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, centerX - logoSize / 2, cursorY, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.fillStyle = settings.primaryColor;
      ctx.beginPath();
      ctx.arc(centerX, cursorY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(logoSize * 0.42)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((restaurantName.trim().slice(0, 2) || 'RP').toUpperCase(), centerX, cursorY + logoSize / 2);
    }
    cursorY += logoSize + Math.round(heightPx * 0.035);
  }

  // Restaurant Name
  ctx.fillStyle = settings.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${Math.round(widthPx * 0.055)}px sans-serif`;
  ctx.fillText(restaurantName || 'RestroPilot', centerX, cursorY, widthPx - inset * 4);
  cursorY += Math.round(heightPx * 0.065);

  // Heading Pill
  const headingText = (settings.heading || copy.heading).trim();
  ctx.font = `700 ${Math.round(widthPx * 0.034)}px sans-serif`;
  const pillW = Math.min(widthPx - inset * 4, Math.max(widthPx * 0.48, ctx.measureText(headingText).width + widthPx * 0.1));
  const pillH = Math.round(heightPx * 0.052);
  ctx.fillStyle = settings.accentColor;
  drawRoundedRectPath(ctx, centerX - pillW / 2, cursorY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(headingText, centerX, cursorY + pillH / 2, pillW - 24);
  cursorY += pillH + Math.round(heightPx * 0.045);

  // Guaranteed white high-contrast QR container
  const qrBoxSize = Math.round(Math.min(widthPx * 0.56, heightPx * 0.42));
  const qrPad = Math.round(qrBoxSize * 0.08);
  const qrX = centerX - qrBoxSize / 2;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, qrX, cursorY, qrBoxSize, qrBoxSize, Math.round(qrBoxSize * 0.06));
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = Math.max(2, Math.round(widthPx * 0.003));
  ctx.stroke();

  const qrPngUrl = await generateRawQrPngDataUrl(item.qrUrl, Math.max(512, qrBoxSize));
  const qrImg = await loadImageElement(qrPngUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX + qrPad, cursorY + qrPad, qrBoxSize - qrPad * 2, qrBoxSize - qrPad * 2);
  }
  cursorY += qrBoxSize + Math.round(heightPx * 0.04);

  // Table Display Name & Code
  ctx.fillStyle = settings.textColor;
  ctx.textBaseline = 'top';
  const tableTitle = [
    settings.showTableName ? item.displayName : null,
    settings.showTableCode ? `[${item.tableCode}]` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (tableTitle) {
    ctx.font = `700 ${Math.round(widthPx * 0.05)}px sans-serif`;
    ctx.fillText(tableTitle, centerX, cursorY, widthPx - inset * 4);
    cursorY += Math.round(heightPx * 0.055);
  }

  // Instruction paragraph
  ctx.font = `400 ${Math.round(widthPx * 0.031)}px sans-serif`;
  const lines = wrapLines(ctx, settings.instruction || copy.instruction, widthPx - inset * 5, 3);
  const lineHeight = Math.round(widthPx * 0.042);
  for (const line of lines) {
    ctx.fillText(line, centerX, cursorY, widthPx - inset * 5);
    cursorY += lineHeight;
  }

  return canvas.toDataURL('image/png');
}

export async function downloadSingleQrPng(
  item: PrintableTableQrItem,
  context?: BrandedQrRenderContext
): Promise<void> {
  const dataUrl = context
    ? await renderBrandedQrCardDataUrl(item, context, 300)
    : await generateRawQrPngDataUrl(item.qrUrl, 1024);
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  triggerBlobDownload(blob, `qr-${sanitizeFileSegment(item.tableCode)}.png`);
}

export async function downloadSingleQrSvg(item: PrintableTableQrItem): Promise<void> {
  const svg = await generateRawQrSvg(item.qrUrl);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `qr-${sanitizeFileSegment(item.tableCode)}.svg`);
}

export async function downloadSingleQrPdf(
  item: PrintableTableQrItem,
  context: BrandedQrRenderContext
): Promise<void> {
  const dims = getQrCardDimensionsInches(
    context.settings.cardSize,
    context.settings.customWidthIn,
    context.settings.customHeightIn
  );
  const orientation = dims.widthIn > dims.heightIn ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'in',
    format: [dims.widthIn, dims.heightIn],
  });

  const cardPng = await renderBrandedQrCardDataUrl(item, context, 300);
  doc.addImage(cardPng, 'PNG', 0, 0, dims.widthIn, dims.heightIn);
  doc.save(`qr-card-${sanitizeFileSegment(item.tableCode)}.pdf`);
}

export async function downloadBulkA4QrPdf(
  items: PrintableTableQrItem[],
  context: BrandedQrRenderContext
): Promise<void> {
  if (items.length === 0) {
    throw new Error('Select at least one table to export A4 printable sheets.');
  }

  const dims = getQrCardDimensionsInches(
    context.settings.cardSize,
    context.settings.customWidthIn,
    context.settings.customHeightIn
  );

  // A4 portrait dimensions in inches: 8.27 x 11.69
  const pageWidthIn = 8.27;
  const pageHeightIn = 11.69;
  const marginIn = 0.35;
  const gapIn = 0.25;

  const usableWidth = pageWidthIn - marginIn * 2;
  const usableHeight = pageHeightIn - marginIn * 2;

  const cols = Math.max(1, Math.floor((usableWidth + gapIn) / (dims.widthIn + gapIn)));
  const rows = Math.max(1, Math.floor((usableHeight + gapIn) / (dims.heightIn + gapIn)));
  const cardDrawW = Math.min(dims.widthIn, (usableWidth - gapIn * (cols - 1)) / cols);
  const cardDrawH = Math.min(dims.heightIn, (usableHeight - gapIn * (rows - 1)) / rows);
  const perPage = cols * rows;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'in',
    format: 'a4',
  });

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    if (i > 0 && i % perPage === 0) {
      doc.addPage('a4', 'portrait');
    }

    const posOnPage = i % perPage;
    const col = posOnPage % cols;
    const row = Math.floor(posOnPage / cols);
    const x = marginIn + col * (cardDrawW + gapIn);
    const y = marginIn + row * (cardDrawH + gapIn);

    const cardPng = await renderBrandedQrCardDataUrl(item, context, 240);
    doc.addImage(cardPng, 'PNG', x, y, cardDrawW, cardDrawH);

    // Subtle cut guides around card
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.01);
    doc.rect(x, y, cardDrawW, cardDrawH);
  }

  doc.save(`restropilot-table-qr-sheets-a4-${items.length}-cards.pdf`);
}

export async function downloadBulkQrZip(
  items: PrintableTableQrItem[],
  context?: BrandedQrRenderContext
): Promise<void> {
  if (items.length === 0) {
    throw new Error('Select at least one table to bundle into a ZIP archive.');
  }

  const zip = new JSZip();
  const manifestLines = ['Table Code\tDisplay Name\tFloor\tSection\tQR URL'];

  for (const item of items) {
    const base = sanitizeFileSegment(item.tableCode);
    const svg = await generateRawQrSvg(item.qrUrl);
    zip.file(`svg/${base}.svg`, svg);

    const pngUrl = context
      ? await renderBrandedQrCardDataUrl(item, context, 240)
      : await generateRawQrPngDataUrl(item.qrUrl, 1024);
    const base64 = pngUrl.split(',')[1] ?? '';
    zip.file(`png-cards/${base}.png`, base64, { base64: true });

    manifestLines.push(
      `${item.tableCode}\t${item.displayName}\t${item.floorName ?? ''}\t${item.sectionName ?? ''}\t${item.qrUrl}`
    );
  }

  zip.file('manifest.tsv', manifestLines.join('\n'));
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `restropilot-table-qrs-${items.length}.zip`);
}
