import { test, expect } from '@playwright/test';
import { mockPublicTestNetwork } from './test-network';

const routes = ['/', '/phones', '/computers', '/repair-shops'];

test.describe('Preview performance measurements', () => {
  test.beforeEach(async ({ page }) => {
    await mockPublicTestNetwork(page);
  });

  for (const route of routes) {
    test(`records image and API transfer baseline for ${route}`, async ({ page }) => {
      const apiResponses: Array<{ url: string; status: number; durationMs: number }> = [];
      const imageResponses: Array<{ url: string; status: number; contentLength: number | null }> = [];
      const requestStarts = new WeakMap<object, number>();
      page.on('request', request => {
        if (request.resourceType() === 'image' || /supabase\.(co|in)\/rest\/v1\//.test(request.url())) {
          requestStarts.set(request, Date.now());
        }
      });
      page.on('response', async response => {
        const url = response.url();
        const request = response.request();
        if (request.resourceType() === 'image') {
          const headers = await response.allHeaders();
          const length = Number(headers['content-length']);
          imageResponses.push({ url: url.split('?')[0], status: response.status(), contentLength: Number.isFinite(length) && length > 0 ? length : null });
        }
        if (!/supabase\.(co|in)\/rest\/v1\//.test(url)) return;
        apiResponses.push({
          url: url.split('?')[0],
          status: response.status(),
          durationMs: Math.max(0, Date.now() - (requestStarts.get(request) ?? Date.now())),
        });
      });

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(1500);

      const report = await page.evaluate(() => {
        const images = Array.from(document.images).map(image => ({
          src: image.currentSrc || image.src,
          loaded: image.complete && image.naturalWidth > 0,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          renderedWidth: Math.round(image.getBoundingClientRect().width),
          renderedHeight: Math.round(image.getBoundingClientRect().height),
          loading: image.loading,
          decoding: image.decoding,
        }));
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        const imageResources = resources.filter(entry => entry.initiatorType === 'img' || /\.(avif|webp|jpe?g|png|gif)(\?|$)/i.test(entry.name));
        const apiResources = resources.filter(entry => /supabase\.(co|in)\/rest\/v1\//.test(entry.name));
        return {
          route: location.pathname,
          viewport: { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
          imageCount: images.length,
          loadedImageCount: images.filter(image => image.loaded).length,
          brokenImageCount: images.filter(image => !image.loaded && image.src).length,
          imagesWithoutIntrinsicDimensions: images.filter(image => image.loaded && (!image.naturalWidth || !image.naturalHeight)).length,
          eagerImageCount: images.filter(image => image.loading === 'eager').length,
          imageTransferBytes: imageResources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
          imageResources: imageResources.map(entry => ({ name: entry.name.split('?')[0], transferSize: entry.transferSize, durationMs: Math.round(entry.duration) })),
          apiRequestCount: apiResources.length,
          apiDurationMs: apiResources.map(entry => Math.round(entry.duration)).sort((a, b) => a - b),
          images,
        };
      });

      const output = { ...report, apiResponses, imageResponses, imageResponseBytes: imageResponses.reduce((sum, image) => sum + (image.contentLength || 0), 0) };
      await test.info().attach(`performance-${route.replace(/\//g, '_') || 'home'}.json`, {
        body: JSON.stringify(output, null, 2),
        contentType: 'application/json',
      });
      console.log('[preview-performance-baseline]', JSON.stringify({
        route: report.route,
        imageCount: report.imageCount,
        loadedImageCount: report.loadedImageCount,
        brokenImageCount: report.brokenImageCount,
        imageTransferBytes: report.imageTransferBytes,
        apiRequestCount: report.apiRequestCount,
        apiDurationMs: report.apiDurationMs,
      }));
      expect(report.route).toBe(route);
    });
  }
});
