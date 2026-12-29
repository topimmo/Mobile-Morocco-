import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const homepage = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const routes = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const servicesPage = readFileSync(new URL('../src/components/pages/ServicesPage.tsx', import.meta.url), 'utf8');

test('homepage repair category opens the repair shops directory', () => {
  assert.match(homepage, /name: 'Réparation',[^\n]*path: '\/repair-shops'/);
  assert.match(homepage, /category\.path === '\/repair-shops' \? 'Ateliers par ville et quartier'/);
});

test('repair service offers remain available and link to the repair shops directory', () => {
  assert.match(routes, /<Route path="\/repair\/phones" element={<ServicesPage \/>} \/>/);
  assert.match(routes, /<Route path="\/repair-shops" element={<RepairShopsPage \/>} \/>/);
  assert.match(servicesPage, /to="\/repair-shops"/);
});
