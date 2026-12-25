import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('production CSP blocks unsafe-eval and inline JavaScript', () => {
  const config = JSON.parse(read('../vercel.json'));
  const csp = config.headers.flatMap(rule => rule.headers || []).find(header => header.key === 'Content-Security-Policy')?.value || '';
  assert.doesNotMatch(csp, /unsafe-eval/);
  const scriptSrc = csp.split(';').find(directive => directive.trim().startsWith('script-src')) || '';
  assert.doesNotMatch(scriptSrc, /unsafe-inline/);
});

test('dynamic sitemap preserves every approved product listing and limits store profiles to owner-confirmed stores', () => {
  const sitemap = read('../api/sitemap.ts');
  assert.match(sitemap, /PAGE_SIZE = 1000/);
  assert.match(sitemap, /MAX_URLS = 50000/);
  assert.match(sitemap, /status=eq\.approved/);
  assert.match(sitemap, /const verificationFilter = isItems \? '' : '&directory_verification_status=eq\.owner_confirmed'/);
  assert.match(sitemap, /Keep every approved product listing indexable/);
  assert.doesNotMatch(sitemap, /store\.directory_verification_status=eq\.owner_confirmed/);
  assert.match(sitemap, /Range:/);
  assert.match(sitemap, /while \(entries\.length < MAX_URLS/);
});

test('unused mock marketplace payment flow is removed', () => {
  assert.equal(existsSync(new URL('../src/components/PaymentInstructions.tsx', import.meta.url)), false);
});

test('live-applied counter and seller-avatar migrations are tracked in source control', (t) => {
  // Vercel builds from the app/ root directory, so sibling repo-level Supabase
  // migrations are intentionally outside the deployment filesystem. Keep this
  // assertion active in a full repository checkout, but skip it in app-only builds.
  const migrationsDir = new URL('../../supabase/migrations/', import.meta.url);
  if (!existsSync(migrationsDir)) {
    t.skip('Repo-level Supabase migrations are not included in the app-root deployment context');
    return;
  }
  assert.equal(existsSync(new URL('../../supabase/migrations/20261212142435_harden_public_counter_rpc_permissions.sql', import.meta.url)), true);
  assert.equal(existsSync(new URL('../../supabase/migrations/20261215195232_secure_public_seller_avatars_view.sql', import.meta.url)), true);
});

test('internal search results are crawlable for their noindex directive, but excluded from indexing', () => {
  const robots = read('../public/robots.txt');
  const searchPage = read('../src/components/pages/SearchResultsPage.tsx');
  const comparisonPage = read('../src/components/pages/ComparisonPage.tsx');
  const favoritesPage = read('../src/components/pages/FavoritesPage.tsx');
  assert.doesNotMatch(robots, /Disallow:\s*\/search\b/i);
  assert.match(searchPage, /canonical="\/search" noindex/);
  assert.match(comparisonPage, /canonical="\/compare"[\s\S]*noindex/);
  assert.match(favoritesPage, /canonical="\/favorites" noindex/);
  assert.doesNotMatch(robots, /Disallow:\s*\/(?:compare|favorites)\b/i);
});


test('dynamic store profiles use the sitemap slug as canonical and keep unconfirmed profiles out of search results', () => {
  const vendorProfile = read('../src/components/pages/VendorProfilePage.tsx');
  const storesPage = read('../src/components/pages/StoresPage.tsx');
  const storeCard = read('../src/components/cards/StoreCard.tsx');
  const prerender = read('../scripts/prerender-catalog-pages.mjs');
  assert.match(vendorProfile, /canonical=.*encodeURIComponent\(store\.slug\)/);
  assert.match(vendorProfile, /noindex=\{store\.directoryUnconfirmed\}/);
  assert.match(storesPage, /slug: store\.slug \|\| store\.id/);
  assert.match(storeCard, /seller\/\$\{encodeURIComponent\(store\.slug/);
  assert.match(prerender, /noindex \? '<meta name="robots" content="noindex, nofollow"/);
  assert.match(prerender, /'website',!ownerConfirmed/);
});
