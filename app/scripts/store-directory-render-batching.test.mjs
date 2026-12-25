import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/components/pages/StoresPage.tsx', import.meta.url), 'utf8');

test('store directory initially renders a bounded number of cards', () => {
  assert.match(page, /const INITIAL_VISIBLE_STORES = 24/);
  assert.match(page, /const visibleStores = filteredStores\.slice\(0, visibleCount\)/);
  assert.match(page, /visibleStores\.map\(store =>/);
  assert.doesNotMatch(page, /filteredStores\.map\(store =>/);
});

test('store directory can progressively reveal every filtered result', () => {
  assert.match(page, /setVisibleCount\(current => Math\.min\(current \+ STORES_PAGE_SIZE, filteredStores\.length\)\)/);
  assert.match(page, /visibleStores\.length < filteredStores\.length/);
});

test('search and location filters reset the visible window without changing the full result set', () => {
  assert.match(page, /setSearchTerm\(event\.target\.value\); setVisibleCount\(INITIAL_VISIBLE_STORES\)/);
  assert.match(page, /setSelectedCityId\(value\); setSelectedNeighborhoodId\(''\); setVisibleCount\(INITIAL_VISIBLE_STORES\)/);
  assert.match(page, /setSelectedNeighborhoodId\(value\); setVisibleCount\(INITIAL_VISIBLE_STORES\)/);
  assert.match(page, /stores\.filter\(store =>/);
});
