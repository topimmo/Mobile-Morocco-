import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const homepage = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/components/pages/RepairShopsPage.tsx', import.meta.url), 'utf8');
const management = readFileSync(new URL('../src/components/dashboards/RepairShopManagement.tsx', import.meta.url), 'utf8');
const sharedCard = readFileSync(new URL('../src/components/cards/RepairShopCard.tsx', import.meta.url), 'utf8');

test('repair-shop owners can edit their profile and resubmit changes for moderation', () => {
  assert.ok(management.includes('editingShopId'));
  assert.ok(management.includes('updateRepairShop(shop.id'));
  assert.ok(management.includes("status: 'pending'"));
  assert.ok(management.includes('normalizePublicWebsiteUrl'));
  assert.ok(management.includes("supabase.functions.invoke('media-review'"));
  assert.ok(management.includes("formData.append('mediaType', 'repair_shop')"));
  assert.ok(management.includes('image/jpeg'));
  assert.ok(management.includes('حفظ وإرسال للمراجعة'));
});

test('repair shop directory does not require a photo row to show an approved shop', () => {
  assert.match(source, /images:shop_images\(image_url,alt_text_fr,alt_text_ar,is_cover,sort_order\)/);
  assert.doesNotMatch(source, /shop_images!inner/);
});

test('public-source repair shop contact details remain hidden until owner confirmation', () => {
  assert.match(source, /directory_verification_status,directory_notice/);
  assert.match(source, /phone: shop\.directory_verification_status === 'owner_confirmed' \? shop\.phone : null/);
  assert.match(source, /whatsapp: shop\.directory_verification_status === 'owner_confirmed' \? shop\.whatsapp : null/);
  assert.match(source, /website: shop\.directory_verification_status === 'owner_confirmed' \? shop\.website : null/);
});

test('unconfirmed repair shop entries display a provenance notice', () => {
  assert.match(source, /directoryUnconfirmed: shop\.directory_verification_status === 'public_source_unconfirmed'/);
  assert.match(source, /Fiche à confirmer/);
  assert.match(source, /Informations issues de sources publiques/);
});

test('repair shop generated database types include live directory provenance columns', () => {
  const databaseTypes = readFileSync(new URL('../src/types/supabase.ts', import.meta.url), 'utf8');
  const repairShops = databaseTypes.slice(databaseTypes.indexOf('      repair_shops: {'), databaseTypes.indexOf('      reviews: {'));
  for (const column of ['directory_last_checked_at', 'directory_notice', 'directory_source_url', 'directory_verification_status']) {
    assert.match(repairShops, new RegExp(column));
  }
});

test('repair shop directory supports Arabic/French/English presentation and cross-language search', () => {
  assert.match(source, /useLanguage/);
  assert.match(source, /shop\.name_ar, shop\.name_fr, shop\.description_ar, shop\.description_fr/);
  assert.match(source, /replace\(\/\[أإآ\]\/g, 'ا'\)/);
  assert.match(source, /language=\{language\}/);
});

test('repair shop directory groups cards by city and neighborhood using the installed Radix accordion', () => {
  assert.match(source, /from '@\/components\/ui\/accordion'/);
  assert.match(source, /<Accordion type="multiple"/);
  assert.match(source, /cityGroups\.map\(cityGroup/);
  assert.match(source, /cityGroup\.neighborhoods\.map\(neighborhoodGroup/);
  assert.match(source, /neighborhoodGroup\.shops\.map\(shop/);
  assert.match(source, /defaultValue=\{cityGroups\.map\(cityGroup => cityGroup\.city\)\}/);
});

test('repair shop directory adds specialty filters, progressive rendering and map directions without schema changes', () => {
  assert.match(source, /selectedSpecialty/);
  assert.match(source, /PAGE_SIZE = 24/);
  assert.match(source, /visibleShops\.length < filtered\.length/);
  assert.match(sharedCard, /https:\/\/www\.google\.com\/maps/);
  assert.match(source, /directoryOwnerConfirmed: shop\.directory_verification_status === 'owner_confirmed'/);
  assert.match(source, /phone: shop\.directory_verification_status === 'owner_confirmed' \? shop\.phone : null/);
  assert.doesNotMatch(source, /rating_avg|rating_count/);
});

test('homepage and directory reuse the same responsive repair-shop card', () => {
  assert.match(homepage, /RepairShopCard/);
  assert.match(source, /RepairShopCard/);
  assert.match(sharedCard, /aspect-\[16\/9\]/);
  assert.match(sharedCard, /loading="lazy"/);
  assert.match(sharedCard, /getSafeExternalWebsiteUrl/);
  assert.match(source, /increment_shop_counter/);
  assert.match(sharedCard, /onWhatsAppClick/);
});
