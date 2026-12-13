import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { NEW_PRODUCT_DAYS, addedAtMillis, isNewProduct, newBadgeLabel } from '../../js/core/new-badge.js';

const now = new Date('2026-12-13T09:00:00Z');
const daysAgo = (days) => new Date(now.getTime() - days * 86400000).toISOString();

test('a product added in the last week is new', () => {
  assert.equal(isNewProduct({ createdAt: daysAgo(0) }, now), true);
  assert.equal(isNewProduct({ createdAt: daysAgo(NEW_PRODUCT_DAYS - 0.1) }, now), true);
  assert.equal(isNewProduct({ createdAt: daysAgo(NEW_PRODUCT_DAYS + 0.1) }, now), false);
  assert.equal(isNewProduct({ createdAt: daysAgo(30) }, now), false);
});

test('a product with no date, or a date in the far future, is not new', () => {
  assert.equal(isNewProduct({}, now), false);
  assert.equal(isNewProduct(null, now), false);
  assert.equal(isNewProduct({ createdAt: 'not a date' }, now), false);
  assert.equal(isNewProduct({ createdAt: daysAgo(-3) }, now), false);
});

test('a Firestore timestamp and a Date are both understood', () => {
  const stamp = { toDate: () => new Date(daysAgo(2)) };
  assert.equal(isNewProduct({ createdAt: stamp }, now), true);
  assert.equal(isNewProduct({ createdAt: new Date(daysAgo(2)) }, now), true);
  assert.ok(addedAtMillis({ createdAt: daysAgo(2) }) > 0);
  assert.equal(addedAtMillis({}), 0);
});

test('the badge speaks both languages and only the top of the card', () => {
  assert.equal(newBadgeLabel('ar'), 'جديد');
  assert.equal(newBadgeLabel('en'), 'New');
  const render = readFileSync(fileURLToPath(new URL('../../js/ui/render.js', import.meta.url)), 'utf8');
  assert.match(render, /isNewProduct\(dish\)/);
  assert.match(render, /dish-new/);
});
