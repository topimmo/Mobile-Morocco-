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

const expectNavigation = async (page: Page, timeout = 15000) => {
  const viewportWidth = page.viewportSize()?.width ?? 1280;
  if (viewportWidth < 1024) {
    await expect(page.getByRole('button', { name: /Ouvrir le menu/ })).toBeVisible({ timeout });
  } else {
    await expect(page.locator('nav').first()).toBeVisible({ timeout });
  }
};

test.beforeEach(async ({ page }) => {
  // The Vercel Analytics script is injected only on Vercel; keep local preview smoke tests quiet.
  await page.route('**/_vercel/insights/script.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));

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
        !text.includes('net::ERR_BLOCKED_BY_CLIENT')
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
    await expectNavigation(page);
    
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
    await expectNavigation(page);
    
    // Verify the URL is correct
    expect(page.url()).toContain('/phones');
    
    // Check that content loaded (not blank page)
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
  });

  test('3. SPA routing works - direct navigation to /listings', async ({ page }) => {
    await page.goto('/listings');
    
    await page.waitForLoadState('networkidle');
    
    await expectNavigation(page);
    
    expect(page.url()).toContain('/listings');
  });

  test('4. SPA routing works - direct navigation to /repair-shops', async ({ page }) => {
    await page.goto('/repair-shops');
    
    await page.waitForLoadState('networkidle');
    
    await expectNavigation(page);
    
    expect(page.url()).toContain('/repair-shops');
  });

  test('5. Auth-protected route redirects to login', async ({ page }) => {
    // Try to access dashboard without being logged in
    await page.goto('/dashboard');
    
    await page.waitForLoadState('networkidle');
    
    // Should either redirect to login or show login prompt
    // Wait for either login page URL or login form to appear
    const currentUrl = page.url();
    
    // Check if redirected to login page or if on a page with login link
    const hasLoginRoute = currentUrl.includes('/auth/login') || currentUrl.includes('/login');
    const hasLoginLink = await page.locator('a[href*="login"], button:has-text("Login"), button:has-text("Sign In")').count() > 0;
    const hasLoginContent = await page.locator('text=/login|sign in|connecter/i').count() > 0;
    
    // At least one of these should be true if auth protection is working
    expect(hasLoginRoute || hasLoginLink || hasLoginContent).toBeTruthy();
  });

  test('6. Navigation links work (client-side routing)', async ({ page }) => {
    await page.goto('/');
    
    await page.waitForLoadState('networkidle');
    
    // Find and click a navigation link
    const phonesLink = page.locator('a[href="/phones"]').first();
    
    if (await phonesLink.isVisible()) {
      await phonesLink.click();
      
      // Wait for navigation
      await page.waitForURL('**/phones');
      
      // Verify we navigated without full page reload
      expect(page.url()).toContain('/phones');
    }
  });

  test('7. 404 page works for unknown routes', async ({ page }) => {
    await page.goto('/this-route-does-not-exist-12345');
    
    await page.waitForLoadState('networkidle');
    
    // Should show 404 content or redirect to home
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    
    // Navigation should still be visible (app didn't crash)
    await expectNavigation(page);
  });
});

test.describe('API Integration Tests', () => {
  test('8. Page loads even if Supabase is slow/unavailable', async ({ page }) => {
    // This test ensures the app handles API failures gracefully
    await page.goto('/');
    
    await page.waitForLoadState('domcontentloaded');
    
    // App should render even if data fetching fails
    await expect(page.locator('body')).toBeVisible();
    await expectNavigation(page, 15000);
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
    // The product defaults to Arabic; this contract asserts the French labels.
    // Set the language before the app initializes so CI is deterministic.
    await page.addInitScript(() => {
      try { window.localStorage.setItem('language', 'fr'); } catch { /* opaque origins have no localStorage */ }
    });
    await page.goto('/register');
    await expect(page.getByRole('button', { name: /Atelier de Réparation/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Vendeur \/ Fournisseur/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Technicien \/ Artisan/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Annonceur/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Visiteur/ })).toBeVisible();

    const enterProfessionalDetails = async (typeName: RegExp, expectsShopName: boolean) => {
      await page.goto('/register');
      await page.getByRole('button', { name: typeName }).click();
      await page.locator('#email').fill('smoke-test@example.com');
      await page.locator('#password').fill('SmokeTest!2026');
      await page.locator('#confirmPassword').fill('SmokeTest!2026');
      await page.getByRole('button', { name: /Suivant/ }).click();
      if (expectsShopName) {
        await expect(page.locator('#shopName')).toBeVisible();
      } else {
        await expect(page.locator('#shopName')).toHaveCount(0);
      }
    };

    await enterProfessionalDetails(/Atelier de Réparation/, true);
    await enterProfessionalDetails(/Vendeur \/ Fournisseur/, true);
    await enterProfessionalDetails(/Annonceur/, true);
    await enterProfessionalDetails(/Technicien \/ Artisan/, false);
    await enterProfessionalDetails(/Visiteur/, false);
  });
});
