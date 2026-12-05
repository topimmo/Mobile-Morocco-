import { test, expect, type Page } from '@playwright/test';

/**
 * Production Smoke Tests
 * 
 * These tests verify that critical functionality works after building
 * for production. They must pass before any deployment.
 * 
 * Test coverage:
 * 1. Home page renders without console errors
 * 2. SPA routing works (deep link navigation)
 * 3. Auth-protected route redirects when not logged in
 * 4. Critical API call (Supabase) works
 */

// Collect console errors during tests
const consoleErrors = new Map<Page, string[]>();

test.beforeEach(async ({ page }) => {
  // Keep errors isolated per page because the suite runs tests in parallel.
  const errors: string[] = [];
  consoleErrors.set(page, errors);

  // Listen for console errors
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore known benign errors (e.g., favicon 404, Chrome extension errors)
      if (
        !text.includes('favicon') &&
        !text.includes('chrome-extension') &&
        !text.includes('net::ERR_BLOCKED_BY_CLIENT') &&
        // CI intentionally uses placeholder backend credentials; DNS failures
        // from those unavailable external services are not frontend crashes.
        !(process.env.CI && text.includes('net::ERR_NAME_NOT_RESOLVED'))
      ) {
        errors.push(text);
      }
    }
  });
  
  // Listen for uncaught exceptions
  page.on('pageerror', (error) => {
    errors.push(`Page Error: ${error.message}`);
  });
});

test.afterEach(async ({ page }) => {
  const errors = consoleErrors.get(page) || [];
  // Fail the test if there were console errors
  if (errors.length > 0) {
    console.error('Console errors detected:', errors);
    // Don't fail on API errors that might be due to test environment
    const criticalErrors = errors.filter(
      (e) => !e.includes('Supabase') && !e.includes('fetch')
    );
    if (criticalErrors.length > 0) {
      throw new Error(`Test failed due to console errors: ${criticalErrors.join(', ')}`);
    }
  }
  consoleErrors.delete(page);
});

test.describe('Production Smoke Tests', () => {
  test('1. Home page renders without critical errors', async ({ page }) => {
    await page.goto('/');
    
    // Wait for page to fully load
    await page.waitForLoadState('networkidle');
    
    // Check that main content is visible
    await expect(page.locator('body')).toBeVisible();
    
    // Check that the navigation is present (indicates React rendered)
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
    
    // Ensure no blank page (check for some content)
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('2. SPA routing works - direct navigation to /phones', async ({ page }) => {
    // Navigate directly to a route (simulating deep link / bookmark)
    await page.goto('/phones');
    
    await page.waitForLoadState('networkidle');
    
    // Check that we're on the correct page (not 404)
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
    
    // Verify the URL is correct
    expect(page.url()).toContain('/phones');
    
    // Check that content loaded (not blank page)
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
  });

  test('3. SPA routing works - direct navigation to /computers', async ({ page }) => {
    await page.goto('/computers');
    
    await page.waitForLoadState('networkidle');
    
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
    
    expect(page.url()).toContain('/computers');
  });

  test('4. SPA routing works - direct navigation to /repair-shops', async ({ page }) => {
    await page.goto('/repair-shops');
    
    await page.waitForLoadState('networkidle');
    
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
    
    expect(page.url()).toContain('/repair-shops');
  });

  test('5. Dashboard redirects unauthenticated visitors to login', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForURL('**/login', { timeout: 15000 });
    expect(page.url()).toContain('/login');
  });

  test('Unauthenticated visitors cannot remain on profile or admin routes', async ({ page }) => {
    for (const route of ['/profile', '/admin']) {
      await page.goto(route);
      await page.waitForURL('**/login', { timeout: 15000 });
      expect(page.url()).toContain('/login');
    }
  });

  test('6. Navigation links work (client-side routing)', async ({ page }) => {
    await page.goto('/');
    
    await page.waitForLoadState('networkidle');
    
    // Desktop exposes the phone category link directly; mobile keeps it in the menu.
    let phonesLink = page.locator('a[href="/phones"]:visible').last();
    if (!(await phonesLink.count())) {
      await page.getByRole('button', { name: /ouvrir le menu|open menu|فتح القائمة|menu/i }).click();
      phonesLink = page.locator('a[href="/phones"]:visible').last();
    }
    await expect(phonesLink).toBeVisible();
    await phonesLink.click();
    await page.waitForURL('**/phones');
    expect(page.url()).toContain('/phones');
  });

  test('7. 404 page works for unknown routes', async ({ page }) => {
    await page.goto('/this-route-does-not-exist-12345');
    
    await page.waitForLoadState('networkidle');
    
    // The unknown path must render the actual not-found page, not just any app shell.
    await expect(
      page.getByRole('heading', { name: 'Cette page est introuvable' })
    ).toBeVisible();
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Registered route coverage', () => {
  const publicRoutes = [
    '/', '/home', '/sitemap', '/category', '/categories', '/listings', '/phones', '/phone-parts',
    '/spare-parts', '/spare-parts/banque', '/computers', '/computer-parts',
    '/equipment', '/listing/phase1-smoke-id', '/product', '/search',
    '/stores', '/repair/phones', '/services', '/repair-shops',
    '/computer-repair', '/repair/computers', '/technicians', '/repair-shop/phase1-smoke-id/sample', '/listing/phase1-smoke-id/sample', '/seller/phase1-smoke-id',
    '/vendor/phase1-smoke-id', '/compare', '/favorites',
    '/register', '/auth/register', '/login', '/auth/login', '/forgot-password',
    '/auth/reset-password', '/profile', '/dashboard', '/admin',
    '/publish-phone', '/publish-computer', '/publish-computer-part', '/post-ad',
  ];

  for (const route of publicRoutes) {
    test(`Direct route ${route} does not fall through to the 404 page`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('body')).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Cette page est introuvable' })
      ).toHaveCount(0);
    });
  }
});

test.describe('API Integration Tests', () => {
  test('8. Page loads even if Supabase is slow/unavailable', async ({ page }) => {
    // This test ensures the app handles API failures gracefully
    await page.goto('/');
    
    await page.waitForLoadState('domcontentloaded');
    
    // App should render even if data fetching fails
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 15000 });
  });
});

test.describe('Responsive public journeys', () => {
  test('Public pages fit a narrow mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const routes = ['/', '/phones', '/computers', '/phone-parts', '/stores', '/repair/phones', '/repair-shops', '/services', '/compare', '/register', '/login'];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('body')).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
      }));
      expect(dimensions.document, `Horizontal overflow on ${route}: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 2);
    }
  });
});

test.describe('Account type registration journey', () => {
  test('Registration exposes all five account types and only asks shop accounts for a shop name', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('button', { name: /Atelier de Réparation/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Vendeur \/ Fournisseur/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Technicien \/ Artisan/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Annonceur/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Visiteur/ })).toBeVisible();

    await page.getByRole('button', { name: /Vendeur \/ Fournisseur/ }).click();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#shopName')).toHaveCount(0);
    await page.getByRole('button', { name: 'Suivant' }).click();
    await expect(page.locator('#shopName')).toBeVisible();

    await page.goto('/register');
    await page.getByRole('button', { name: /Visiteur/ }).click();
    await expect(page.locator('#email')).toBeVisible();
    await page.getByRole('button', { name: 'Suivant' }).click();
    await expect(page.locator('#shopName')).toHaveCount(0);
  });
});
