import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

type VercelConfig = {
  buildCommand?: string;
  headers?: Array<{ headers: Array<{ key: string; value: string }> }>;
};

const vercelConfig: VercelConfig = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
);

test('Vercel config and preview responses enforce security headers', async ({ page }) => {
  // Always verify the static Vercel contract, even when testing local vite preview.
  expect(vercelConfig.buildCommand).toContain('pnpm run build');
  const configured = Object.fromEntries(
    (vercelConfig.headers || [])
      .flatMap(rule => rule.headers)
      .map(header => [header.key.toLowerCase(), header.value]),
  );
  expect(configured['x-content-type-options']).toBe('nosniff');
  expect(configured['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(configured['strict-transport-security']).toContain('max-age=');
  expect(configured['x-frame-options']).toBe('SAMEORIGIN');
  expect(configured['content-security-policy']).toContain("default-src 'self'");

  // vite preview does not apply vercel.json headers; check HTTP headers only on a real deployment URL.
  if (!process.env.E2E_BASE_URL) return;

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
