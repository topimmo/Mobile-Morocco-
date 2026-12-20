import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const edge = read('../supabase/functions/merchant-preview/index.ts');
const page = read('../src/components/pages/MerchantPreviewPage.tsx');
const seo = read('../src/components/SEO.tsx');
const migration = read('../supabase/migrations/20261216093813_merchant_outreach_catalog_staging.sql');
const tokenMigration = read('../supabase/migrations/20261216093824_merchant_preview_access_tokens.sql');
const consentMigration = read('../supabase/migrations/20261216094709_merchant_preview_consent_rpc.sql');

test('preview tokens are hashed before database lookup and expire', () => {
  assert.match(edge, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(edge, /\.eq\("preview_token_hash", tokenHash\)/);
  assert.match(edge, /getTime\(\) <= Date\.now\(\)/);
  assert.match(edge, /preview_expires_at/);
});

test('preview API validates token shape and supported actions', () => {
  assert.match(edge, /\["view", "approve", "decline"\]\.includes\(action\)/);
  assert.match(edge, /A-Za-z0-9_-/);
});

test('contact data is gated until explicit merchant consent', () => {
  const allowList = edge.match(/const publicFields = \[([\s\S]*?)\] as const/)?.[1] || '';
  assert.match(edge, /const allowContact = prospect\.consent_status === "granted"/);
  for (const key of ['phone', 'whatsapp', 'website', 'address', 'address_ar', 'address_fr', 'email']) {
    assert.match(allowList, new RegExp('"' + key + '"'));
    assert.match(edge, new RegExp('!allowContact && \\[.*' + key));
  }
  assert.match(edge, /safeData\(store, allowContact\)/);
  assert.match(edge, /safeData\(storeCandidate\.candidate_data, allowContact && storeCandidate\.consent_status === "granted"\)/);
  assert.match(edge, /allowContact && candidate\.consent_status === "granted"/);
});

test('original copy text may be previewed while media still requires explicit image rights', () => {
  assert.match(edge, /allowedContentRights/);
  assert.match(edge, /allowedContentRights = new Set\(\[\.\.\.allowedRights, \"public_source_reference\", \"original_copy\"\]\)/);
  assert.match(edge, /source_rights_status.*allowedContentRights/);
  assert.match(edge, /allowedRights\.has\(rightsStatus\)/);
  assert.match(edge, /referenceOnly = rightsStatus === \"public_source_reference\"/);
});

test('admin catalog UI allows text-only source references without treating them as image rights', () => {
  const catalog = read('../src/components/admin/MerchantCatalogCandidates.tsx');
  assert.match(catalog, /permittedContentRights/);
  assert.match(catalog, /permittedMediaRights/);
  assert.match(catalog, /public_source_reference/);
  assert.match(catalog, /original_copy/);
  assert.match(catalog, /permittedMediaRights\.includes\(rights\)/);
  assert.doesNotMatch(catalog, /أضف عنصراً واحداً على الأقل مع التحقق من حقوقه أولاً/);
  assert.match(catalog, /const token = makeToken\(\)/);
  assert.match(catalog, /preview_status: 'shared'/);
  assert.match(page, /لا توجد منتجات أو صور مرتبطة بهذا المحل في قاعدة البيانات حتى الآن/);
  assert.match(page, /Aucun produit ni photo n’est encore associé à ce commerce dans notre base/);
});

test('media requires an allowed rights status and evidence', () => {
  assert.match(edge, /allowedRights\.has\(rightsStatus\)/);
  assert.match(edge, /media\.rights_evidence\.trim\(\)\.length < 8/);
  assert.match(edge, /candidate\.source_rights_notes\.trim\(\)\.length >= 8/);
});

test('consent is explicit, recorded once and protected from repeat submissions', () => {
  assert.match(edge, /record_merchant_preview_consent/);
  assert.match(consentMigration, /consent_recorded_at/);
  assert.match(consentMigration, /consent_text_version/);
  assert.match(consentMigration, /for update/i);
  assert.match(consentMigration, /revoke all on function[\s\S]*from public, anon, authenticated/i);
  assert.match(consentMigration, /grant execute[\s\S]*to service_role/i);
  assert.match(page, /submitConsent\('approve'\)/);
  assert.match(page, /submitConsent\('decline'\)/);
});

test('private staging tables use RLS and admin-only policies', () => {
  assert.match(migration, /alter table public\.merchant_prospects enable row level security/i);
  assert.match(migration, /alter table public\.catalog_import_candidates enable row level security/i);
  assert.match(migration, /using \(public\.is_admin\(\)\)/i);
  assert.match(migration, /with check \(public\.is_admin\(\)\)/i);
  assert.match(tokenMigration, /preview_token_hash ~ '\^\[0-9a-f\]\{64\}\$'/);
});

test('private preview reuses recorded merchant consent and offers account invitation', () => {
  assert.match(edge, /consentStatus: prospect\.consent_status/);
  assert.match(page, /data\.merchant\?\.consentStatus === 'granted'/);
  assert.match(page, /الموافقة مسجلة بالفعل/);
  assert.match(page, /إرسال دعوة الإدارة/);
});

test('private preview is noindex and suppresses referrer headers', () => {
  assert.match(page, /noindex/);
  assert.match(seo, /setMetaTag\('referrer', 'no-referrer'\)/);
});


test('merchant owner invitation requires explicit preview consent and safely claims only an unowned linked store', () => {
  const invite = read('../supabase/functions/invite-merchant-owner/index.ts');
  assert.match(invite, /prospect\.consent_status !== "granted"/);
  assert.match(invite, /already has an owner|already has an account/i);
  assert.match(invite, /\.is\("user_id", null\)/);
  assert.match(invite, /user_id: userId/);
});

test('merchant outreach UI lets admins associate an existing unowned store', () => {
  const manager = read('../src/components/admin/MerchantOutreachManager.tsx');
  assert.match(manager, /\.is\('user_id', null\)/);
  assert.match(manager, /linked_store_id: storeId/);
  assert.match(manager, /unownedStores\.map/);
});


test('private merchant preview includes attributed reference-only media without granting publication rights', () => {
  const preview = read('../supabase/functions/merchant-preview/index.ts');
  const page = read('../src/components/pages/MerchantPreviewPage.tsx');
  assert.match(preview, /referenceOnly/);
  assert.match(preview, /public_source_reference/);
  assert.match(preview, /sourceUrl: candidate\.source_url/);
  assert.match(page, /Image de référence réservée à cet aperçu privé/);
  assert.match(page, /فتح المصدر الأصلي للتحقق/);
});

test('owner invitation imports reviewed catalog items into the merchant store as pending drafts', () => {
  const invite = read('../supabase/functions/invite-merchant-owner/index.ts');
  assert.match(invite, /catalog_import_candidates/);
  assert.match(invite, /merchant_candidate_id/);
  assert.match(invite, /status: "pending"/);
  assert.match(invite, /imported_items: importedItems/);
});


test('merchant approval sends an owner activation invitation using the private preview token', () => {
  const page = read('../src/components/pages/MerchantPreviewPage.tsx');
  const invite = read('../supabase/functions/invite-merchant-owner/index.ts');
  assert.match(page, /ownerEmail/);
  assert.match(page, /preview_token: token/);
  assert.match(page, /إعادة إرسال دعوة الإدارة/);
  assert.match(invite, /preview_token/);
  assert.match(invite, /preview_expires_at/);
  assert.match(invite, /isAdmin/);
});


test('email confirmation and merchant invitations resolve through a real callback route', () => {
  const app = read('../src/App.tsx');
  const registration = read('../src/lib/supabase/registration.ts');
  const callback = read('../src/components/pages/AuthCallbackPage.tsx');
  assert.ok(app.includes('path="/auth/callback"'));
  assert.ok(app.includes('components/pages/AuthCallbackPage'));
  assert.ok(registration.includes('emailRedirectTo: `${getSiteUrl()}/auth/callback?next=%2Fdashboard`,'));
  assert.ok(callback.includes('exchangeCodeForSession'));
  assert.ok(callback.includes('verifyOtp'));
  assert.ok(callback.includes("startsWith('/')"));
});


test('repair-shop owner invitations claim the repair-shop record and preserve the repair-shop account type', () => {
  const invite = read('../supabase/functions/invite-merchant-owner/index.ts');
  const outreach = read('../src/components/admin/MerchantOutreachManager.tsx');
  const inviteForm = read('../src/components/admin/MerchantOwnerInvite.tsx');
  const repairShopMigration = read('../supabase/migrations/20261220145000_link_repair_shop_prospects.sql');
  assert.ok(invite.includes('const isRepairShop = prospect.business_type === "repair_shop"'));
  assert.match(invite, /user_type: accountUserType/);
  assert.match(invite, /linked_repair_shop_id/);
  assert.ok(invite.includes('from("repair_shops")'));
  assert.match(invite, /repair_shop_id: repairShopId/);
  assert.match(outreach, /linkRepairShop/);
  assert.match(outreach, /unownedRepairShops/);
  assert.match(inviteForm, /businessType === 'repair_shop'/);
  assert.ok(repairShopMigration.toLowerCase().includes("references public.repair_shops(id)"));
});

test('merchant preview includes the linked store profile, gallery, live catalog drafts and repair services', () => {
  assert.match(edge, /from\("store_images"\)/);
  assert.match(edge, /from\("items"\)/);
  assert.match(edge, /from\("repair_services"\)/);
  assert.match(edge, /candidate\.candidate_type === "store"/);
  assert.match(edge, /storeProfile\[targetKey\] = sourceProfile\[sourceKey\]/);
  assert.match(edge, /previewItems\.push/);
  assert.match(edge, /storedMedia\(item\.item_images/);
});


test('merchant preview displays Arabic or French store profile fields with language fallbacks', () => {
  assert.match(page, /ar \? 'description_ar' : 'description_fr'/);
  assert.match(page, /ar \? 'address_ar' : 'address_fr'/);
  assert.match(page, /profile\[key\] \|\| \(fallback \? profile\[fallback\] : null\)/);
  assert.match(page, /لا توجد منتجات أو صور مرتبطة بهذا المحل في قاعدة البيانات حتى الآن/);
});
