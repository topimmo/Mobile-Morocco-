import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manager = readFileSync(new URL('../src/components/admin/MerchantOutreachManager.tsx', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../src/components/pages/AdminDashboardPage.tsx', import.meta.url), 'utf8');

test('merchant acquisition is the default and first admin dashboard section', () => {
  assert.match(dashboard, /useState\('outreach'\)/);
  assert.ok(dashboard.indexOf("{ value: 'outreach' as const") < dashboard.indexOf("{ value: 'stats' as const"));
  assert.match(dashboard, /aria-label=.*أقسام الإدارة|aria-label=.*Sections d’administration/);
});

test('merchant CRM supports searching, stage filters and actionable priority ordering', () => {
  assert.match(manager, /const visibleRows = useMemo/);
  assert.match(manager, /row\.business_name, row\.city, row\.public_contact/);
  assert.match(manager, /stageFilter === 'action'/);
  assert.match(manager, /priority\(a\) - priority\(b\)/);
  assert.match(manager, /const pageRows = visibleRows\.slice\(\(page - 1\) \* pageSize, page \* pageSize\)/);
  assert.match(manager, /pageRows\.map\(row =>/);
  assert.match(manager, /لا توجد نتائج مطابقة/);
});

test('merchant consent cannot be manually forged in the admin list', () => {
  assert.match(manager, /تُسجّل من رابط المعاينة بواسطة صاحب المحل فقط/);
  assert.doesNotMatch(manager, /updateField\(row\.id, 'consent_status'/);
  assert.doesNotMatch(manager, /const consentStatuses/);
});

test('unowned store and repair-shop lists are fetched only when their selectors are used', () => {
  const initialLoad = manager.slice(manager.indexOf('const load = useCallback'), manager.indexOf('useEffect(() => { void load(); }'));
  assert.doesNotMatch(initialLoad, /from\('stores'\)|from\('repair_shops'\)/);
  assert.match(manager, /const loadUnownedStores = useCallback/);
  assert.match(manager, /const loadUnownedRepairShops = useCallback/);
  assert.match(manager, /onFocus=\{\(\) => void loadUnownedStores\(\)\}/);
  assert.match(manager, /onFocus=\{\(\) => void loadUnownedRepairShops\(\)\}/);
});
