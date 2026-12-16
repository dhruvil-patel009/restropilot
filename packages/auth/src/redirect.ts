/**
 * Validates and normalizes internal return paths to prevent open-redirect vulnerabilities.
 * Rejects external URLs, protocol-relative URLs (//evil.com), and non-path schemes.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!candidate) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/')) {
    return fallback;
  }

  // Reject protocol-relative URLs (//host) or backslash tricks (/\host)
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  // Reject control characters or embedded schemes
  if ([...trimmed].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'https://restropilot.local');
    if (parsed.origin !== 'https://restropilot.local') {
      return fallback;
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    // Prevent redirect loops back into auth pages
    if (
      normalized.startsWith('/login') ||
      normalized.startsWith('/forgot-password') ||
      normalized.startsWith('/auth/callback')
    ) {
      return fallback;
    }
    return normalized;
  } catch {
    return fallback;
  }
}
