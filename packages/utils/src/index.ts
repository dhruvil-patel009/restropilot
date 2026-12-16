import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges Tailwind CSS class names safely without style conflicts.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats an integer amount in minor currency units (paise/cents) for display.
 */
export function formatCurrencyFromPaise(
  amountInPaise: number,
  currency = 'INR',
  locale = 'en-IN'
): string {
  const safeAmount = Number.isFinite(amountInPaise) ? amountInPaise : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount / 100);
}

/**
 * Converts a display name into a URL-safe lowercase slug.
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
