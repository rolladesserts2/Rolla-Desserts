import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { isNewProduct, newBadgeLabel } from '../../js/core/new-badge.js';

test('the badge follows the owner switch, never a date', () => {
  assert.equal(isNewProduct({ isNew: true }), true);
  assert.equal(isNewProduct({ isNew: false }), false);
  assert.equal(isNewProduct({}), false);
  assert.equal(isNewProduct(null), false);
  assert.equal(isNewProduct({ isNew: 'true' }), false, 'only a real true counts');
  assert.equal(isNewProduct({ createdAt: new Date().toISOString() }), false, 'a fresh document is not enough');
});

test('the badge speaks both languages', () => {
  assert.equal(newBadgeLabel('ar'), 'جديد');
  assert.equal(newBadgeLabel('en'), 'New');
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the dashboard sets it and both surfaces draw it', () => {
  const catalog = read('admin/js/modules/catalog.js');
  assert.match(catalog, /name="isNew"/);
  assert.match(catalog, /isNew: data\.has\('isNew'\)/);
  assert.match(read('js/ui/render.js'), /isNewProduct\(dish\)/);
  assert.match(read('js/pages/menuPage.js'), /isNewProduct\(dish\)/);
});
