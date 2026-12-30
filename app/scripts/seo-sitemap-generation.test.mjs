import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./prerender-catalog-pages.mjs', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

test('sitemap.xml is served by the dynamic API route and never shadowed by a partial build file', () => {
  assert.doesNotMatch(source, /join\(dist, 'sitemap\.xml'\)/);
  assert.doesNotMatch(source, /sitemapEntries/);
  const sitemapRewrite = config.rewrites.find(rule => rule.source === '/sitemap.xml');
  assert.equal(sitemapRewrite?.destination, '/api/sitemap');
});

test('static catalog prerender retains owner-confirmed policy and unconfirmed store noindex safeguards', () => {
  assert.match(source, /store\.directory_verification_status=eq\.owner_confirmed/);
  assert.match(source, /ownerConfirmed/);
  assert.match(source, /!ownerConfirmed/);
});

test('prerendered pages escape HTML values and emit canonical metadata', () => {
  assert.match(source, /const esc =/);
  assert.match(source, /canonical = site \+ path/);
  assert.match(source, /writePage\(path,title,description,image,content,schema,'product'\)/);
  assert.match(source, /writePage\(path,title,description,image,content,schema,'website',!ownerConfirmed\)/);
});
