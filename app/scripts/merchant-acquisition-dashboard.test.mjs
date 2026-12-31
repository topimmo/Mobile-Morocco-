import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manager = readFileSync(new URL('../src/components/admin/MerchantOutreachManager.tsx', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../src/components/pages/AdminDashboardPage.tsx', import.meta.url), 'utf8');

test('merchant acquisition is the default and first admin dashboard section', () => {
  assert.match(dashboard, /useState<AdminSection>\('outreach'\)/);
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

test('admin users search across profiles and paginate results on the server', () => {
  const users = readFileSync(new URL('../src/components/admin/AdminUsersManagement.tsx', import.meta.url), 'utf8');
  assert.match(users, /const pageSize = 50/);
  assert.match(users, /\.select\([^;]+,\s*\{\s*count:\s*'exact'\s*\}\)/);
  assert.match(users, /query\.or\(/);
  assert.match(users, /\.range\(page \* pageSize, page \* pageSize \+ pageSize - 1\)/);
  assert.match(users, /البحث يشمل جميع الحسابات/);
  assert.ok(users.includes('loadRequestRef = useRef(0)'));
  assert.ok(users.includes('requestId !== loadRequestRef.current'));
  assert.ok(users.includes('finally {'));
  assert.ok(users.includes('setTotalUsers(current => Math.max(0, current - 1))'));
  assert.ok(users.includes('if (users.length === 1 && page > 0)'));
});

test('admin dashboard charts use live counts and avoid invented historical trends', () => {
  const stats = readFileSync(new URL('../src/components/admin/RealTimeStats.tsx', import.meta.url), 'utf8');
  assert.match(stats, /from 'recharts'/);
  assert.match(stats, /const volumeData = \[/);
  assert.match(stats, /total: stats\.users/);
  assert.match(stats, /pending: stats\.pendingProducts/);
  assert.match(stats, /apiCache\.getOrLoad\('admin:realtime-stats:v1'/);
  assert.doesNotMatch(stats, /fake|mock|sampleTrend|historicalTrend/i);
});

test('admin ad management searches the full dataset and paginates server-side', () => {
  const ads = readFileSync(new URL('../src/components/admin/AdList.tsx', import.meta.url), 'utf8');
  assert.match(ads, /const PAGE_SIZE = 25/);
  assert.match(ads, /count: 'exact'/);
  assert.match(ads, /\.range\(page \* PAGE_SIZE, page \* PAGE_SIZE \+ PAGE_SIZE - 1\)/);
  assert.match(ads, /request\.ilike\('title'/);
  assert.match(ads, /setTimeout\(\(\) =>/);
  assert.match(ads, /إجمالي الإعلانات/);
  assert.match(ads, /loading="lazy"/);
  assert.match(ads, /const bulkDeactivate = async/);
  assert.match(ads, /\.update\(\{ is_active: false \}\)/);
  assert.match(ads, /\.in\('id', ids\)/);
  assert.match(ads, /\.eq\('is_active', true\)/);
  assert.match(ads, /Sélectionner .* désactivation groupée|تحديد إعلان/);
  assert.doesNotMatch(ads, /\.delete\(\).*\.in\('id', ids\)/);
});
