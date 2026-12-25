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
const bookingMigration = read('../supabase/migrations/20261218105708_fix_commercial_booking_allow_all_inventory_pages.sql');
const publicReadMigration = read('../supabase/migrations/20261218110707_public_ad_banner_read_rpc.sql');
const eventWriteMigration = read('../supabase/migrations/20261218110815_public_ad_event_record_rpc.sql');
const eventHardeningMigration = read('../supabase/migrations/20261224194649_harden_public_commercial_ad_event_writes.sql');

test('public top banners use the commercial database serving adapter, not local mock ads', () => {
  assert.match(top, /BannerSlot/);
  assert.doesNotMatch(top, /AdPlaceholder/);
  assert.match(banner, /getActiveBanner/);
  assert.match(banner, /logAdImpression/);
  assert.match(banner, /logAdClick/);
  assert.match(serving, /result\.campaign\.status !== 'active'/);
  assert.match(serving, /result\.campaign\.payment_status !== 'verified'/);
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
  const sql = withoutComments(bookingMigration).toLowerCase().replace(/\s+/g, ' ');
  assert.ok(!sql.includes("p_page is distinct from 'home'"));
  assert.ok(sql.includes('where page = p_page and slot = p_slot'));
  assert.ok(sql.includes('sales_enabled = true'));
  assert.ok(sql.includes('pg_advisory_xact_lock'));
});


test('public banner reads use a narrow server-side RPC with active and paid campaign guards', () => {
  const sql = withoutComments(publicReadMigration).toLowerCase().replace(/\s+/g, ' ');
  assert.match(sql, /security definer/);
  assert.ok(sql.includes("c.status = 'active'"));
  assert.ok(sql.includes("c.payment_status = 'verified'"));
  assert.ok(sql.includes("africa/casablanca"));
  assert.ok(sql.includes('grant execute on function public.get_active_ad_banner(text, text) to anon, authenticated'));
  assert.doesNotMatch(sql, /grant select on public\.ad_bookings/);
  assert.match(serving, /supabase\.rpc\('get_active_ad_banner'/);
  assert.doesNotMatch(serving, /from\('ad_bookings'\)/);
});

test('anonymous ad event writes validate a live booking and are rate limited', () => {
  const originalSql = withoutComments(eventWriteMigration).toLowerCase().replace(/\s+/g, ' ');
  const sql = withoutComments(eventHardeningMigration).toLowerCase().replace(/\s+/g, ' ');
  assert.match(originalSql, /security definer/);
  assert.ok(sql.includes('join public.ad_campaigns c on c.id = b.campaign_id'));
  assert.ok(sql.includes("b.status = 'confirmed'"));
  assert.ok(sql.includes("c.status = 'active'"));
  assert.ok(sql.includes("c.payment_status = 'verified'"));
  assert.ok(sql.includes("b.start_date <= (pg_catalog.now() at time zone 'africa/casablanca')::date"));
  assert.ok(sql.includes('private.consume_public_write_limit'));
  assert.ok(sql.includes('insert into public.ad_events'));
  assert.ok(sql.includes('drop policy if exists ad_events_anon_insert'));
  assert.ok(sql.includes('revoke insert on public.ad_events from anon, authenticated'));
  assert.ok(sql.includes('grant execute on function public.record_commercial_ad_event'));
  assert.match(serving, /supabase\.rpc\('record_commercial_ad_event'/);
  assert.doesNotMatch(serving, /from\('ad_events'\)\.insert/);
});
