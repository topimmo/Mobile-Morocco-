import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const manager = read('../src/components/dashboards/CommercialCampaignManager.tsx');
const migration = read('../supabase/migrations/20261225090638_commercial_ad_creative_uploads.sql');
const admin = read('../src/components/admin/CommercialAdsManager.tsx');

test('commercial campaign manager supports desktop and mobile creative file uploads', () => {
  assert.match(manager, /setDesktopCreativeFile/);
  assert.match(manager, /setMobileCreativeFile/);
  assert.match(manager, /storage\.from\(creativeBucket\)\.upload/);
  assert.match(manager, /getPublicUrl\(path\)/);
  assert.match(manager, /p_banner_desktop_url: desktopUrl/);
  assert.match(manager, /p_banner_mobile_url: mobileUrl/);
});

test('creative uploads are restricted to image types and a 5 MB client limit', () => {
  assert.match(manager, /image\/jpeg/);
  assert.match(manager, /image\/png/);
  assert.match(manager, /image\/webp/);
  assert.match(manager, /5 \* 1024 \* 1024/);
  assert.match(migration, /file_size_limit = excluded\.file_size_limit/);
  assert.match(migration, /array\['image\/jpeg', 'image\/png', 'image\/webp'\]/);
});

test('storage policies isolate writes and deletes to the authenticated advertiser folder', () => {
  assert.match(migration, /commercial-ad-creatives/);
  assert.match(migration, /owner_id = \(select auth\.uid\(\)\)::text/);
  assert.match(migration, /storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
  assert.doesNotMatch(migration, /create policy "commercial ad creatives public read"/);
  assert.doesNotMatch(migration, /for select[\s\S]*commercial-ad-creatives/);
  assert.match(migration, /create policy "commercial ad creatives owner upload"/);
  assert.match(migration, /create policy "commercial ad creatives owner delete"/);
});

test('failed campaign creation cleans up newly uploaded creatives', () => {
  assert.match(manager, /remove\(uploadedCreativePaths\)/);
});

test('admin campaign review shows both desktop and mobile creative previews', () => {
  assert.match(admin, /campaign\.banner_desktop_url && <(?:div|img)/);
  assert.match(admin, /campaign\.banner_mobile_url && <(?:div|img)/);
  assert.match(admin, /Aperçu bannière ordinateur/);
  assert.match(admin, /Aperçu bannière mobile/);
});
