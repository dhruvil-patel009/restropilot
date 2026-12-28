export const ALLOWED_IPC_CHANNELS = [
  'desktop:get-app-info',
  'desktop:get-preferences',
  'desktop:save-preferences',
  'desktop:list-printers',
  'desktop:print-document',
  'desktop:send-notification',
  'desktop:open-secondary-window',
  'desktop:close-secondary-windows',
  'desktop:get-diagnostics',
  'desktop:export-diagnostics',
  'desktop:check-updates',
  'desktop:open-external',
] as const;

export type AllowedIpcChannel = (typeof ALLOWED_IPC_CHANNELS)[number];

export type PaperSizeOption = '58mm' | '80mm' | 'A4';

export interface PrintDocumentRequest {
  title: string;
  html: string;
  paperSize: PaperSizeOption;
  printerName?: string;
  silent?: boolean;
}

export function isTrustedAppUrl(urlString: string, allowDevLocalhost = false): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'app:' && parsed.hostname === 'restropilot.local') {
      return true;
    }
    if (allowDevLocalhost && parsed.protocol === 'http:' && parsed.hostname === 'localhost' && parsed.port === '3000') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isAllowedExternalUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeLogMessage(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT_REDACTED]')
    .replace(/(password|secret|service_role|apikey|token)["':=\s]+[^\s,"'}]+/gi, '$1=[REDACTED]');
}

export function validatePrintHtmlPayload(req: unknown): {
  valid: boolean;
  error?: string;
  data?: PrintDocumentRequest;
} {
  if (!req || typeof req !== 'object') {
    return { valid: false, error: 'Print payload must be an object.' };
  }
  const candidate = req as Partial<PrintDocumentRequest>;
  if (typeof candidate.title !== 'string' || candidate.title.trim().length === 0) {
    return { valid: false, error: 'Print title is required.' };
  }
  if (typeof candidate.html !== 'string' || candidate.html.trim().length === 0 || candidate.html.length > 500_000) {
    return { valid: false, error: 'Invalid print HTML size.' };
  }
  if (/<script[\s>]/i.test(candidate.html)) {
    return { valid: false, error: 'Executable script tags are forbidden in print documents.' };
  }
  if (candidate.paperSize !== '58mm' && candidate.paperSize !== '80mm' && candidate.paperSize !== 'A4') {
    return { valid: false, error: 'Unsupported paper size.' };
  }
  return {
    valid: true,
    data: {
      title: candidate.title.trim().slice(0, 120),
      html: candidate.html,
      paperSize: candidate.paperSize,
      printerName: typeof candidate.printerName === 'string' ? candidate.printerName.trim() : undefined,
      silent: Boolean(candidate.silent),
    },
  };
}
