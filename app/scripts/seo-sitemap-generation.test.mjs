import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./prerender-catalog-pages.mjs', import.meta.url), 'utf8');

test('catalog prerender generates a crawlable XML sitemap', () => {
  assert.match(source, /join\(dist, 'sitemap\.xml'\)/);
  assert.match(source, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(source, /sitemapEntries\.set\(path, item\.created_at \|\| null\)/);
  assert.match(source, /if \(ownerConfirmed\) sitemapEntries\.set\(path, store\.created_at \|\| null\)/);
});

test('sitemap includes the public landing pages and escapes XML values', () => {
  for (const path of ['/phones','/computers','/stores','/repair/phones','/spare-parts/banque']) {
    assert.ok(source.includes("'" + path + "'"), 'missing sitemap route ' + path);
  }
  assert.match(source, /const xmlEscape =/);
  assert.match(source, /xmlEscape\(site \+ path\)/);
});

test('sitemap is generated after public listing and store prerendering', () => {
  assert.ok(source.indexOf("sitemapEntries.set(path, store.created_at || null)") < source.indexOf("writeFile(join(dist, 'sitemap.xml')"));
});
