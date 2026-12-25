import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const homepage = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261225110000_public_homepage_category_counts.sql', import.meta.url), 'utf8');

test('homepage fetches category totals with one RPC rather than six exact-count requests', () => {
  assert.match(homepage, /rpc\('get_public_homepage_category_counts'\)/);
  assert.doesNotMatch(homepage, /Promise\.all\(countableCategories\.map/);
  assert.match(homepage, /homepage:public:v6/);
  assert.match(homepage, /categoryCountsByType\.get\(category\.itemType\)/);
});

test('category count RPC preserves public row-level security and approved listing filters', () => {
  assert.match(migration, /security invoker/i);
  assert.match(migration, /i\.status = 'approved'/);
  assert.match(migration, /s\.status = 'approved'/);
  assert.match(migration, /s\.directory_verification_status = 'owner_confirmed'/);
  assert.match(migration, /grant execute on function public\.get_public_homepage_category_counts\(\) to anon, authenticated/i);
  assert.doesNotMatch(migration, /security definer/i);
});
