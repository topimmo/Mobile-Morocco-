import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/components/pages/HomePage.tsx', import.meta.url), 'utf8');
const stores = readFileSync(new URL('../src/components/pages/StoresPage.tsx', import.meta.url), 'utf8');
const vendor = readFileSync(new URL('../src/components/pages/VendorProfilePage.tsx', import.meta.url), 'utf8');
const card = readFileSync(new URL('../src/components/cards/StoreCard.tsx', import.meta.url), 'utf8');
const listingImages = readFileSync(new URL('../src/lib/publicListingImages.ts', import.meta.url), 'utf8');

test('homepage product previews use merchant-confirmed stores and uploaded item photos only', () => {
  assert.match(home, /store\.directory_verification_status', 'owner_confirmed'/);
  assert.match(home, /getPublicListingImageUrl/);
  assert.match(home, /productsByStore/);
});

test('homepage category badges use exact verified inventory counts, not featured photo samples', () => {
  assert.match(home, /countableCategories/);
  assert.match(home, /categoryCountsResult/);
  assert.match(home, /rpc\('get_public_homepage_category_counts'\)/);
  assert.match(home, /categoryCountsResult\.data/);
  assert.doesNotMatch(home, /countableCategories\.map\(category =>/);
  assert.ok(home.includes('servicesResult.count'));
  assert.ok(!home.includes('counts[category.path] = realPhotoItems'));
});

test('store directory separates shop photos from product photos and previews authentic products', () => {
  assert.match(stores, /\/storage\/v1\/object\/public\/store-images\//);
  assert.match(stores, /getPublicListingImageUrl/);
  assert.match(stores, /productsByStoreMap/);
});

test('unconfirmed vendor profiles hide contacts, products and services', () => {
  assert.match(vendor, /phone: data\.directory_verification_status === 'owner_confirmed' \? data\.phone : null/);
  assert.match(vendor, /whatsapp: data\.directory_verification_status === 'owner_confirmed' \? data\.whatsapp : null/);
  assert.match(vendor, /email: data\.directory_verification_status === 'owner_confirmed' \? data\.email : null/);
  assert.match(vendor, /website: data\.directory_verification_status === 'owner_confirmed' \? data\.website : null/);
  assert.match(vendor, /data\.directory_verification_status === 'owner_confirmed' \? serviceResult\.data/);
  assert.match(vendor, /data\.directory_verification_status === 'owner_confirmed'/);
});

test('store cards show product images and an honest no-photo state', () => {
  assert.match(card, /Produits avec photos réelles/);
  assert.match(card, /Photo réelle non fournie/);
  assert.match(card, /Fiche publique à confirmer/);
  assert.ok(card.includes('aspect-[4/3]'));
  assert.match(card, /StoreProductImage/);
  assert.match(card, /Image du produit indisponible/);
  assert.match(card, /loading=\"lazy\"/);
});

test('public category, search and product-detail routes exclude unconfirmed shop inventory', () => {
  const category = readFileSync(new URL('../src/components/pages/CategoryPage.tsx', import.meta.url), 'utf8');
  const searchPage = readFileSync(new URL('../src/components/pages/SearchResultsPage.tsx', import.meta.url), 'utf8');
  const productPage = readFileSync(new URL('../src/components/pages/ProductPage.tsx', import.meta.url), 'utf8');
  assert.match(category, /store\.directory_verification_status', 'owner_confirmed'/);
  assert.match(searchPage, /store\.directory_verification_status', 'owner_confirmed'/);
  assert.match(productPage, /store\.directory_verification_status', 'owner_confirmed'/);
  assert.match(productPage, /getPublicListingImageUrl/);
});

test('SEO prerender excludes unconfirmed product listings and labels public-source shops', () => {
  const prerender = readFileSync(new URL('../scripts/prerender-catalog-pages.mjs', import.meta.url), 'utf8');
  assert.match(prerender, /store\.directory_verification_status=eq\.owner_confirmed/);
  assert.match(prerender, /item-images/);
  assert.match(prerender, /store-images/);
  assert.match(prerender, /Fiche publique — informations non encore confirmées/);
  assert.match(prerender, /non encore confirmée par le commerçant/);
});

test('category and search cards only use uploaded item photos', () => {
  const category = readFileSync(new URL('../src/components/pages/CategoryPage.tsx', import.meta.url), 'utf8');
  const searchPage = readFileSync(new URL('../src/components/pages/SearchResultsPage.tsx', import.meta.url), 'utf8');
  assert.match(category, /getPublicListingImageUrl/);
  assert.match(searchPage, /getPublicListingImageUrl/);
  assert.match(listingImages, /storage\/v1\/object\/public\/item-images\//);
  assert.match(listingImages, /https:/);
  assert.match(listingImages, /brand-mark/);
});

test('product detail never exposes contacts unless the merchant is owner-confirmed', () => {
  const productPage = readFileSync(new URL('../src/components/pages/ProductPage.tsx', import.meta.url), 'utf8');
  assert.match(productPage, /phone: store\?\.directory_verification_status === 'owner_confirmed'/);
  assert.match(productPage, /whatsapp: store\?\.directory_verification_status === 'owner_confirmed'/);
  assert.match(productPage, /verified: store\?\.directory_verification_status === 'owner_confirmed'/);
});
