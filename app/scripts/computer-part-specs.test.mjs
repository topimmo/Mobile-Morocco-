import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const form = read('../src/components/dashboards/CreateItemForm.tsx');
const productPage = read('../src/components/pages/ProductPage.tsx');

test('computer part form captures technical and compatibility details', () => {
  for (const field of [
    'computer_part_category',
    'computer_part_type',
    'computer_part_capacity',
    'computer_part_speed',
    'computer_part_compatible_models',
    'computer_part_stock_quantity',
  ]) {
    assert.match(form, new RegExp(field));
  }
});

test('computer part details are persisted in the existing JSONB column', () => {
  assert.match(form, /form\.item_type === 'computer_part' \? \{/);
  assert.match(form, /computer_details: \['computer', 'computer_part'\]\.includes\(form\.item_type\)/);
  assert.match(form, /computer_part: buildComputerDetails\(\)/);
});

test('public product page renders saved computer part details', () => {
  assert.match(productPage, /item\.item_type === 'computer_part'/);
  for (const field of ['part_category', 'part_type', 'capacity', 'speed', 'compatible_models', 'stock_quantity']) {
    assert.match(productPage, new RegExp('storedPartDetails\\.' + field));
  }
});
