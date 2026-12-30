import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('homepage and search show two product cards per row on phones', () => {
  assert.match(read('../src/components/pages/HomePage.tsx'), /grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4/);
  assert.match(read('../src/components/pages/SearchResultsPage.tsx'), /grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4/);
});

test('favorites, vendor and related-product grids are two columns on phones', () => {
  assert.match(read('../src/components/pages/FavoritesPage.tsx'), /grid-cols-2 sm:grid-cols-2/);
  assert.match(read('../src/components/pages/VendorProfilePage.tsx'), /grid-cols-2 sm:grid-cols-2/);
  assert.match(read('../src/components/pages/ProductPage.tsx'), /grid-cols-2 sm:grid-cols-2/);
});

test('listing cards use a consistent 4:3 image ratio across screen sizes', () => {
  const card = read('../src/components/cards/ListingCard.tsx');
  assert.ok(card.includes('aspect-[4/3]'));
  assert.doesNotMatch(card, /aspect-square/);
  const featured = read('../src/components/cards/FeaturedListingCard.tsx');
  assert.ok(featured.includes('aspect-[4/3]'));
  assert.doesNotMatch(featured, /aspect-square/);
  assert.match(card, /p-2\.5 sm:p-3\.5/);
  assert.match(card, /text-xs sm:text-sm/);
  assert.match(card, /text-sm sm:text-base/);
});


test('listing cards recover from failed image URLs and render a clear fallback', () => {
  const listingCard = read('../src/components/cards/ListingCard.tsx');
  const featuredCard = read('../src/components/cards/FeaturedListingCard.tsx');
  assert.match(listingCard, /function ListingImage/);
  assert.match(listingCard, /useEffect\(\(\) => setFailed\(false\), \[src\]\)/);
  assert.match(listingCard, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.match(featuredCard, /function FeaturedListingImage/);
  assert.match(featuredCard, /Image indisponible/);
});


test('catalog search normalizes Arabic and French text and tolerates one-character typos', () => {
  const page = read('../src/components/pages/CategoryPage.tsx');
  assert.match(page, /normalizeCatalogSearchText/);
  assert.match(page, /catalogWordMatches/);
  assert.match(page, /catalogSearchMatches\(searchTerm/);
  assert.match(page, /edits <= 1|previousRow\[candidateWord\.length\] <= 1/);
  assert.match(page, /replace\(\/\[أإآٱ\]\/g, 'ا'\)/);
});


test('PWA caches only the public app shell and never private routes or API data', () => {
  const worker = read('../public/sw.js');
  const manifest = read('../public/manifest.webmanifest');
  const main = read('../src/main.tsx');
  assert.match(worker, /request\.mode === 'navigate'/);
  assert.match(worker, /caches\.match\('\/'\)/);
  assert.match(worker, /\/assets\//);
  assert.match(worker, /request\.method !== 'GET'/);
  assert.match(worker, /\/api\//);
  assert.match(manifest, /"display": "standalone"/);
  assert.match(main, /serviceWorker\.register\('\/sw\.js'/);
});


test('admin dashboard starts base and item-specific counts in the same request batch', () => {
  const admin = read('../src/lib/supabase/admin.ts');
  const stats = admin.slice(admin.indexOf('export const getAdminStatsWithItems'));
  const mainBatch = stats.slice(0, stats.indexOf('} catch (error)'));
  assert.match(mainBatch, /baseStats,\s*itemsResult,\s*pendingItemsResult/);
  assert.match(mainBatch, /getAdminStats\(\),\s*supabase\.from\('items'\)/);
  assert.doesNotMatch(mainBatch, /const baseStats = await getAdminStats\(\)/);
});
