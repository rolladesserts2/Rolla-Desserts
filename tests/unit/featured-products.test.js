import assert from 'node:assert/strict';
import test from 'node:test';

import { featuredBadgeText, selectFeaturedProducts } from '../../js/core/featured-products.js';

test('featured product badge text overrides the slide copy with localized fallback', () => {
  const product = { featuredBadge: { en: 'House favorite', ar: 'مفضلنا' } };
  const fallback = { en: "Chef's Special #1", ar: 'اختيار الشيف #1' };

  assert.equal(featuredBadgeText(product, fallback, 'en'), 'House favorite');
  assert.equal(featuredBadgeText(product, fallback, 'ar'), 'مفضلنا');
});

test('empty featured badge fields retain the existing slider copy', () => {
  const fallback = { en: "Chef's Special #1", ar: 'اختيار الشيف #1' };

  assert.equal(featuredBadgeText({ featuredBadge: { en: '  ', ar: '' } }, fallback, 'en'), fallback.en);
  assert.equal(featuredBadgeText({}, fallback, 'ar'), fallback.ar);
});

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
