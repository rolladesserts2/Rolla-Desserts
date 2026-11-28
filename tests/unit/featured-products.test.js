import assert from 'node:assert/strict';
import test from 'node:test';

import { featuredBadgeText, selectFeaturedProducts } from '../../js/core/featured-products.js';
import { normalizePublicCatalog, normalizePublicCategory } from '../../js/core/public-catalog.js';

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

test('an explicitly unfeatured Firestore product is not revived by static slider fallback', () => {
  const selected = selectFeaturedProducts([
    { id: 'unfeatured-static-item', featured: false, visible: true },
    { id: 'unspecified-static-item', visible: true },
  ], ['unfeatured-static-item', 'unspecified-static-item']);

  assert.deepEqual(selected.map((product) => product.id), ['unspecified-static-item']);
});

test('public catalog normalization returns localized categories and featured Firestore products', () => {
  const catalog = normalizePublicCatalog(
    [{ id: 'first', name: { en: 'First', ar: 'الأول' }, featured: true, categoryId: 'rolls' }],
    [{ id: 'rolls', name: { en: 'Rolls', ar: 'رولات' }, tagline: { en: 'Soft', ar: 'طرية' } }],
  );

  assert.deepEqual(catalog.categories[0].name, { en: 'Rolls', ar: 'رولات' });
  assert.deepEqual(catalog.dishes.map((product) => product.id), ['first']);
  assert.equal(catalog.dishes[0].featured, true);
});

test('public catalog exports the category normalizer used by the store adapter', () => {
  const category = normalizePublicCategory({
    id: 'rolls',
    name: { en: 'Rolls', ar: 'رولات' },
    visible: true,
  });

  assert.equal(category.id, 'rolls');
  assert.deepEqual(category.name, { en: 'Rolls', ar: 'رولات' });
});
