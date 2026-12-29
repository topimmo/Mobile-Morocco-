import type { Page } from '@playwright/test';

/**
 * Deterministic network stubs for local/CI preview runs that build with
 * `.env.test`. When E2E_BASE_URL is set (e.g. a real Vercel preview), real
 * backend and image requests are left untouched.
 */
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

export const E2E_SUPABASE_ORIGIN = 'https://mobile-morocco-e2e.supabase.co';

export async function mockPublicTestNetwork(page: Page): Promise<void> {
  if (process.env.E2E_BASE_URL) return;

  await page.route('**/_vercel/insights/**', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: '/* Vercel Analytics stubbed outside Vercel */',
    }),
  );

  await page.route(`${E2E_SUPABASE_ORIGIN}/**`, route => {
    const url = new URL(route.request().url());
    const accept = route.request().headers()['accept'] || '';

    if (url.pathname.startsWith('/storage/v1/object/') || url.pathname.startsWith('/render/image/')) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG });
    }

    if (url.pathname.startsWith('/rest/v1/')) {
      const wantsSingleObject = accept.includes('application/vnd.pgrst.object');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Content-Range': '*/0' },
        body: wantsSingleObject ? 'null' : '[]',
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.route('https://images.unsplash.com/**', route =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG }),
  );
  await page.route('https://fonts.googleapis.com/**', route =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
}
