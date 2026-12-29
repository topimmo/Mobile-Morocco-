import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const layout = readFileSync(new URL('../src/components/layout/PublicLayout.tsx', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const prerender = readFileSync(new URL('./prerender-public-pages.mjs', import.meta.url), 'utf8');

test('public pages do not display an obsolete development or beta warning', () => {
  assert.doesNotMatch(layout, /DevelopmentNotice|قيد التطوير|Version bêta|Beta version/);
});

test('homepage hides zero inventory counts and does not label repair shops as service listings', () => {
  assert.match(home, /!catalogLoading && \(platformStats\.listings > 0 \|\| platformStats\.stores > 0 \|\| platformStats\.services > 0\)/);
  assert.match(home, /category\.path === '\/repair-shops' \? 'Ateliers par ville et quartier'/);
  assert.match(home, /Explorer la catégorie/);
});

test('pre-rendered category pages retain their own title and description', () => {
  const loop = prerender.slice(prerender.indexOf('for (const page of pages)'), prerender.indexOf('const homepage ='));
  assert.match(loop, /esc\(page\.title\)/);
  assert.match(loop, /esc\(page\.description\)/);
  assert.doesNotMatch(loop, /homepage\.title|homepage\.description/);
});

test('homepage has crawlable Moroccan marketplace content and category links', () => {
  assert.match(prerender, /const homepageContent =/);
  assert.match(prerender, /Petites annonces de téléphones, smartphones et informatique au Maroc/);
  assert.match(prerender, /href="\/phones"/);
  assert.match(prerender, /href="\/computers"/);
  assert.match(prerender, /href="\/repair-shops"/);
  assert.match(prerender, /writeFile\(join\(dist, 'index\.html'\), homepageHtml/);
});
