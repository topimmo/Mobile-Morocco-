import { test, expect } from '@playwright/test';

const routes = ['/', '/phones', '/computers', '/repair-shops', '/register', '/login'];

test.describe('Accessibility smoke checks', () => {
  for (const route of routes) {
    test(`basic semantic accessibility on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });

      const findings = await page.evaluate(() => {
        const unlabeledImages = Array.from(document.images).filter(image =>
          !image.hasAttribute('alt') && !image.closest('[aria-hidden="true"]')
        ).length;
        const unlabeledButtons = Array.from(document.querySelectorAll('button')).filter(button => {
          if (!button.getClientRects().length) return false;
          if (button.innerText.trim() || button.getAttribute('aria-label') || button.getAttribute('title') || button.getAttribute('aria-labelledby')) return false;
          const id = button.getAttribute('id');
          const externalLabel = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim() : '';
          const wrappedLabel = button.closest('label')?.textContent?.trim();
          return !externalLabel && !wrappedLabel;
        }).length;
        const unlabeledInputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select')).filter(input => {
          const id = input.getAttribute('id');
          const hasLabel = Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`));
          return input.getClientRects().length > 0 && !hasLabel && !input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby');
        }).length;
        const headingLevels = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map(node => Number(node.tagName.slice(1)));
        const mainLandmarks = document.querySelectorAll('main,[role="main"]').length;
        return { unlabeledImages, unlabeledButtons, unlabeledInputs, headingLevels, mainLandmarks };
      });

      await test.info().attach(`accessibility-${route.replaceAll('/', '_') || 'home'}.json`, {
        body: JSON.stringify(findings, null, 2),
        contentType: 'application/json',
      });
      expect(findings.unlabeledButtons, 'Buttons should have accessible names').toBe(0);
      expect(findings.unlabeledInputs, 'Form controls should have accessible labels').toBe(0);
      expect(findings.mainLandmarks, 'A page should expose one main landmark').toBe(1);
    });
  }
});
