import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const withoutComments = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');
const banner = read('../src/components/common/BannerSlot.tsx');
const serving = read('../src/lib/supabase/ads.ts');
const top = read('../src/components/ads/AdBanner.tsx');
const sidebar = read('../src/components/ads/SidebarAd.tsx');
const footer = read('../src/components/ads/FooterAd.tsx');
const home = read('../src/components/pages/HomePage.tsx');
const admin = read('../src/components/admin/CommercialAdsManager.tsx');
const bookingMigration = read('../../supabase/migrations/20261218105708_fix_commercial_booking_allow_all_inventory_pages.sql');

test('public top banners use the commercial database serving adapter, not local mock ads', () => {
  assert.match(top, /BannerSlot/);
  assert.doesNotMatch(top, /AdPlaceholder/);
  assert.match(banner, /getActiveBanner/);
  assert.match(banner, /logAdImpression/);
  assert.match(banner, /logAdClick/);
  assert.match(serving, /campaign\.status !== 'active' \|\| campaign\.payment_status !== 'verified'/);
});

test('commercial serving has no demo, local-state or AdSense fallback', () => {
  assert.doesNotMatch(withoutComments(banner), /AdSense|getAdsenseUnit|PLACEHOLDER_BANNERS|AdPlaceholder/);
  assert.match(banner, /if \(loading \|\| !banner\) return null/);
  assert.match(sidebar, /return null/);
  assert.doesNotMatch(sidebar, /AdPlaceholder/);
});

test('footer placement uses the server-backed bottom inventory and homepage includes its existing bottom slot', () => {
  assert.match(footer, /BannerSlot page=\{pageForPath\(pathname\)\} slot="bottom"/);
  assert.match(home, /<FooterAd \/>/);
  assert.match(admin, /if \(enabling && !paymentConfigured\)/);
});


test('commercial booking accepts every configured page while checking active sale inventory', () => {
  const sql = withoutComments(bookingMigration).toLowerCase().replace(/\\s+/g, ' ');
  assert.ok(!sql.includes("p_page is distinct from 'home'"));
  assert.ok(sql.includes('where page = p_page and slot = p_slot'));
  assert.ok(sql.includes('sales_enabled = true'));
  assert.ok(sql.includes('pg_advisory_xact_lock'));
});
