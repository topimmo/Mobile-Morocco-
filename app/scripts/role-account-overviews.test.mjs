import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const overviewPath = new URL('../src/components/dashboards/RoleAccountOverview.tsx', import.meta.url);
const dashboardPath = new URL('../src/components/dashboards/VendorDashboard.tsx', import.meta.url);

test('professional and visitor account overviews use account-scoped live queries', async () => {
  const source = await readFile(overviewPath, 'utf8');
  assert.match(source, /\.eq\('user_id', user\.id\)/);
  assert.match(source, /\.eq\('advertiser_id', user\.id\)/);
  assert.match(source, /\.eq\('receiver_id', user\.id\)/);
  assert.match(source, /\.eq\('store_id', store\.id\)/);
  assert.match(source, /\.eq\('is_read', false\)/);
  assert.match(source, /\.select\('id', \{ count: 'exact', head: true \}\)/);
  assert.doesNotMatch(source, /mockServiceRequests|mockProfiles|12\.4K|847/);
});

test('visitor favorites metric reflects the same saved list shown on the favorites page', async () => {
  const source = await readFile(overviewPath, 'utf8');
  assert.match(source, /useFavorites\(\)/);
  assert.match(source, /value: favorites\.length/);
  assert.match(source, /to="\/favorites"/);
  assert.doesNotMatch(source, /from\('favorites'\)/);
});

test('each non-seller account role receives only its matching overview', async () => {
  const source = await readFile(dashboardPath, 'utf8');
  assert.match(source, /accountType === 'technician'[\s\S]*?RoleAccountOverview language=\{language\} accountType="technician"/);
  assert.match(source, /accountType === 'advertiser'[\s\S]*?RoleAccountOverview language=\{language\} accountType="advertiser"/);
  assert.match(source, /accountType === 'repair_shop'[\s\S]*?RoleAccountOverview language=\{language\} accountType="repair_shop"/);
  assert.match(source, /RoleAccountOverview language=\{language\} accountType=\{accountType \|\| 'visitor'\}/);
});
