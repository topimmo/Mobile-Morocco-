import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/components/admin/AdminModerationQueue.tsx', import.meta.url), 'utf8');

test('opening moderation queue does not load product images for every pending item', () => {
  assert.match(source, /setItems\(itemsResult\.data \|\| \[\]\)/);
  assert.doesNotMatch(source, /images:item_images\(/);
  assert.match(source, /const loadItemImages = async \(id: string\)/);
  assert.match(source, /onClick=\{\(\) => void loadItemImages\(item\.id\)\}/);
});

test('product approval stays blocked until its images have been loaded and reviewed', () => {
  assert.match(source, /const reviewedImages = itemImagesById\[id\]/);
  assert.match(source, /Vérifiez les photos d’abord/);
  assert.match(source, /table === 'items' && !Object\.prototype\.hasOwnProperty\.call\(itemImagesById, row\.id\)/);
  assert.match(source, /if \(!reviewedImages\.length\)/);
});

test('secure profile and store media previews remain explicitly requested', () => {
  assert.match(source, /const loadMediaPreview = async \(id: string\)/);
  assert.match(source, /onClick=\{\(\) => void loadMediaPreview\(entry\.id\)\}/);
  assert.match(source, /action: 'preview', id/);
  assert.match(source, /previewLoadingId === entry\.id/);
  assert.match(source, /disabled=\{actionId===entry\.id \|\| !entry\.previewUrl\}/);
});

test('moderation summary cards use exact pending totals and disclose the 100-row display cap', () => {
  assert.match(source, /select\\([^\\n]+, \\{ count: 'exact' \\}\\)/);
  assert.match(source, /repairShopCountResult\\.count/);
  assert.match(source, /setPendingCounts\\(/);
  assert.match(source, /pendingCounts\\.items\\.toLocaleString/);
  assert.match(source, /pendingCounts\\.media\\.toLocaleString/);
  assert.match(source, /القائمة محدودة حالياً بـ100 عنصر/);
  assert.match(source, /la liste est limitée à 100 éléments/);
});
