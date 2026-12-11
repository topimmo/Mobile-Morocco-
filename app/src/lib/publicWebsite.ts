/**
 * Normalize merchant-provided public website URLs and reject unsafe schemes.
 */
export function normalizePublicWebsiteUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('WEBSITE_URL_MUST_USE_HTTP_OR_HTTPS');
  }
  if (!parsed.hostname || parsed.username || parsed.password) {
    throw new Error('WEBSITE_URL_INVALID');
  }
  return parsed.toString();
}

export function getSafeExternalWebsiteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return normalizePublicWebsiteUrl(value);
  } catch {
    return null;
  }
}
