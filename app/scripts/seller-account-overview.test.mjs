import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const overviewPath = new URL('../src/components/dashboards/SellerAccountOverview.tsx', import.meta.url);
const dashboardPath = new URL('../src/components/dashboards/VendorDashboard.tsx', import.meta.url);

test('seller overview uses exact, account-scoped live counts', async () => {
  const source = await readFile(overviewPath, 'utf8');

  assert.match(source, /select\('id', \{ count: 'exact', head: true \}\)/);
  assert.match(source, /\.eq\('user_id', user\.id\)/);
  assert.match(source, /\.eq\('store_id', store\.id\)/);
  assert.match(source, /\.eq\('status', 'approved'\)/);
  assert.match(source, /\.eq\('status', 'pending'\)/);
  assert.match(source, /\.eq\('is_read', false\)/);
  assert.doesNotMatch(source, /12\.4K|127|847/);
});

test('seller overview is only added to the seller account home', async () => {
  const source = await readFile(dashboardPath, 'utf8');

  assert.match(source, /accountType === 'seller' && <SellerAccountOverview language=\{language\} \/>/);
  assert.match(source, /if \(accountType === 'repair_shop'\)/);
  assert.match(source, /if \(accountType === 'advertiser'\)/);
});
