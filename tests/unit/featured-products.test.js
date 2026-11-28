import assert from 'node:assert/strict';
import test from 'node:test';

import { selectFeaturedProducts } from '../../js/core/featured-products.js';

test('featured products sort by the admin order and ignore hidden items', () => {
  const selected = selectFeaturedProducts([
    { id: 'later', featured: true, featuredOrder: 5 },
    { id: 'hidden', featured: true, featuredOrder: 0, visible: false },
    { id: 'first', featured: true, featuredOrder: 1 },
  ]);
  assert.deepEqual(selected.map((product) => product.id), ['first', 'later']);
});

test('the current slider items are used when no product is featured', () => {
  const selected = selectFeaturedProducts([
    { id: 'first', visible: true },
    { id: 'hidden', visible: false },
    { id: 'unselected', visible: true },
  ], ['hidden', 'first', 'missing']);
  assert.deepEqual(selected.map((product) => product.id), ['first']);
});
