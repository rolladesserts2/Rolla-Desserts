import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatAvailableNowBadge,
  selectAvailableNowProducts,
} from '../../js/core/available-products.js';
import { normalizePublicCatalog } from '../../js/core/public-catalog.js';
import { normalizePublicProduct } from '../../js/core/public-product.js';
import { t } from '../../js/store/i18n.js';

test('Available Now contains only explicitly flagged, visible products', () => {
  const selected = selectAvailableNowProducts([
    { id: 'listed', availableNow: true, visible: true },
    { id: 'unlimited', availableNow: true, visible: true, availableQuantity: null },
    { id: 'in-stock', availableNow: true, visible: true, availableQuantity: 3 },
    { id: 'zero-stock', availableNow: true, visible: true, availableQuantity: 0 },
    { id: 'invalid-stock', availableNow: true, visible: true, availableQuantity: 'unknown' },
    { id: 'hidden', availableNow: true, visible: false },
    { id: 'not-listed', availableNow: false, visible: true },
    { id: 'legacy', visible: true },
  ]);

  assert.deepEqual(selected.map((product) => product.id), ['listed', 'unlimited', 'in-stock']);
});

test('Available Now selector handles an absent catalog', () => {
  assert.deepEqual(selectAvailableNowProducts(null), []);
  assert.equal(t('common.noAvailableProducts', 'en'), 'No products are available right now.');
  assert.equal(t('common.noAvailableProducts', 'ar'), 'لا توجد منتجات متاحة الآن.');
});

test('Available Now badge shows configured stock and leaves unlimited stock unnumbered', () => {
  const englishLabel = t('common.availableNow', 'en');
  const arabicLabel = t('common.availableNow', 'ar');

  assert.equal(formatAvailableNowBadge(englishLabel, 4), 'Available Now · 4');
  assert.equal(formatAvailableNowBadge(arabicLabel, 4, 'ar'), 'متاح الآن · ٤');
  assert.equal(formatAvailableNowBadge(englishLabel, null), 'Available Now');
  assert.equal(formatAvailableNowBadge(englishLabel, ''), 'Available Now');
});

test('Firestore product normalization preserves Available Now and treats omitted quantity as unlimited', () => {
  const product = normalizePublicProduct({
    id: 'legacy',
    availableNow: true,
    visible: true,
    name: { en: 'Legacy product', ar: 'منتج قديم' },
  });

  assert.equal(product.availableNow, true);
  assert.equal(product.availableQuantity, null);
  assert.deepEqual(selectAvailableNowProducts([product]), [product]);
});

test('Available Now includes a visible flagged product in a hidden category', () => {
  const products = [
    {
      id: 'banana-caramel-crepe',
      sku: 'CRP-006',
      categoryId: 'crepes',
      availableNow: true,
      visible: true,
      availableQuantity: 2,
    },
  ];
  const categories = [{ id: 'crepes', name: { en: 'Crepes', ar: 'كريب' }, visible: false }];

  assert.deepEqual(normalizePublicCatalog(products, categories).dishes, []);
  const catalog = normalizePublicCatalog(products, categories, { includeHiddenCategoryProducts: true });

  assert.deepEqual(selectAvailableNowProducts(catalog.dishes).map(({ id }) => id), ['banana-caramel-crepe']);
  assert.equal(catalog.dishes[0].availableQuantity, 2);
});
