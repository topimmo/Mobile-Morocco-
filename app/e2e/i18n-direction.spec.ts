import { test, expect } from '@playwright/test';

test.describe('Default locale direction and shared card rendering', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/_vercel/insights/**', route => route.fulfill({ status: 204, body: '' }));
  });

  test('fresh visitor receives French LTR chrome and French repair pages', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('La tech au Maroc.');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await page.goto('/services', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText('Services de réparation');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await page.goto('/repair-shops', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText('Ateliers de réparation au Maroc');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  });

  test('featured card title is dark on light background and no card shows a bare 0 MAD price', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Annonces Récentes' }) });
    await section.scrollIntoViewIfNeeded();
    const title = section.locator('article h3').first();
    await expect(title).toBeVisible();
    await expect(title).toHaveCSS('color', 'rgb(23, 33, 43)');
    await expect(section).not.toContainText(/MAD\s+0\b/);
  });

  test('phone battery specs are well formed and 375px viewport does not overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/phones', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toBeVisible();
    const mainText = await page.locator('main').innerText();
    expect(mainText).not.toMatch(/playback[^\n]*santé batterie/i);
    expect(mainText).not.toContain('1 annonces');
    const metrics = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewport + 1);
  });
});
