import { test, expect } from '@playwright/test';
import { mockPublicTestNetwork } from './test-network';

const routes = ['/', '/phones', '/computers', '/repair-shops', '/register', '/login'];

test.describe('Accessibility smoke checks', () => {
  test.beforeEach(async ({ page }) => {
    await mockPublicTestNetwork(page);
  });

  for (const route of routes) {
    test(`basic semantic accessibility on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main').first()).toBeVisible({ timeout: 15000 });

      const findings = await page.evaluate(() => {
        const isRendered = (element: Element) =>
          Boolean(element.getClientRects().length) && window.getComputedStyle(element).visibility !== 'hidden';
        const unlabeledImages = Array.from(document.images).filter(image =>
          isRendered(image) && !image.hasAttribute('alt') && !image.closest('[aria-hidden="true"]')
        ).length;
        const unlabeledButtons = Array.from(document.querySelectorAll('button')).filter(button =>
          isRendered(button) &&
          !button.innerText.trim() &&
          !button.getAttribute('aria-label') &&
          !button.getAttribute('aria-labelledby') &&
          !button.getAttribute('title') &&
          !button.closest('label')
        ).length;
        const unlabeledInputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select')).filter(input => {
          if (!isRendered(input)) return false;
          const id = input.getAttribute('id');
          const hasLabel = Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`));
          return !hasLabel && !input.closest('label') && !input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby');
        }).length;
        const headingLevels = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map(node => Number(node.tagName.slice(1)));
        const mainLandmarks = document.querySelectorAll('main,[role="main"]').length;
        return { unlabeledImages, unlabeledButtons, unlabeledInputs, headingLevels, mainLandmarks };
      });

      await test.info().attach(`accessibility-${route.replace(/\//g, '_') || 'home'}.json`, {
        body: JSON.stringify(findings, null, 2),
        contentType: 'application/json',
      });
      expect(findings.unlabeledButtons, 'Buttons should have accessible names').toBe(0);
      expect(findings.unlabeledInputs, 'Form controls should have accessible labels').toBe(0);
      expect(findings.mainLandmarks, 'A page should expose one main landmark').toBe(1);
    });
  }
});
