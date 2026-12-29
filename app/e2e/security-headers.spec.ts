import { test, expect } from '@playwright/test';

test('Vercel preview serves baseline browser security headers', async ({ page }) => {\n  test.skip(!process.env.E2E_BASE_URL, 'Run this check against a Vercel preview URL, not vite preview.');
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response, 'Homepage should return an HTTP response').not.toBeNull();
  const headers = await response!.allHeaders();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['strict-transport-security']).toContain('max-age=');
  expect(headers['x-frame-options']).toBe('SAMEORIGIN');

  const csp = headers['content-security-policy'] || '';
  expect(csp).toContain("default-src 'self'");
  const scriptSrc = csp.split(';').find(directive => directive.trim().startsWith('script-src')) || '';
  expect(scriptSrc).not.toContain('unsafe-inline');
  expect(scriptSrc).not.toContain('unsafe-eval');
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'self'");
});
