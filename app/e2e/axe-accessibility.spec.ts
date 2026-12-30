import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeScriptPath = require.resolve('axe-core/axe.min.js');
const routes = ['/', '/phones', '/computers', '/repair-shops', '/register', '/login'];

// Inject the pinned local axe bundle in the test context only; production CSP remains enforced and is tested separately.
test.use({ bypassCSP: true });

test.describe('axe-core WCAG accessibility audit', () => {
  for (const route of routes) {
    test(`WCAG A/AA audit on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
      await page.addScriptTag({ path: axeScriptPath });

      const report = await page.evaluate(async () => {
        type AxeResult = {
          violations: Array<{
            id: string;
            impact: string | null;
            help: string;
            nodes: Array<{ target: string[]; html?: string; failureSummary?: string }>;
          }>;
          incomplete: Array<{ id: string }>;
        };
        const axe = (window as unknown as {
          axe?: { run: (context: Document, options: object) => Promise<AxeResult> };
        }).axe;
        if (!axe) throw new Error('axe-core did not initialize in the page');
        const result = await axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        });
        return {
          violations: result.violations.map(violation => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            nodes: violation.nodes.map(node => ({
              target: node.target,
              html: node.html?.slice(0, 240),
              failureSummary: node.failureSummary,
            })),
          })),
          incompleteRuleCount: result.incomplete.length,
        };
      });

      await test.info().attach(`axe-${route.replaceAll('/', '_') || 'home'}.json`, {
        body: JSON.stringify(report, null, 2),
        contentType: 'application/json',
      });
      const critical = report.violations.filter(violation => violation.impact === 'critical');
      console.log('[axe-core-report]', JSON.stringify({
        route,
        violationCount: report.violations.length,
        criticalCount: critical.length,
        incompleteRuleCount: report.incompleteRuleCount,
        violations: report.violations.map(({ id, impact, help }) => ({ id, impact, help })),
      }));
      expect(critical, 'Critical WCAG violations must be fixed before release').toHaveLength(0);
    });
  }
});
