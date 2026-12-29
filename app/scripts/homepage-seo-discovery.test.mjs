import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const layout = readFileSync(new URL('../src/components/layout/PublicLayout.tsx', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const prerender = readFileSync(new URL('./prerender-public-pages.mjs', import.meta.url), 'utf8');

test('public pages do not display an obsolete development or beta warning', () => {
  assert.doesNotMatch(layout, /DevelopmentNotice|قيد التطوير|Version bêta|Beta version/);
});

test('homepage does not publish zero inventory counts as SEO-visible claims', () => {
  assert.match(home, /!catalogLoading && \(platformStats\.listings > 0 \|\| platformStats\.stores > 0 \|\| platformStats\.services > 0\)/);
  assert.match(home, /Explorer la catégorie/);
  assert.doesNotMatch(home, /\$\{\(categoryCounts\[category\.path\] \|\| 0\)\.toLocaleString/);
});

test('build pre-renders useful, crawlable homepage content and category links', () => {
  assert.match(prerender, /const homepageContent =/);
  assert.match(prerender, /Petites annonces de téléphones, smartphones et informatique au Maroc/);
  assert.match(prerender, /href="\/phones"/);
  assert.match(prerender, /href="\/computers"/);
  assert.match(prerender, /href="\/repair-shops"/);
  assert.match(prerender, /writeFile\(join\(dist, 'index\.html'\), homepageHtml/);
});
