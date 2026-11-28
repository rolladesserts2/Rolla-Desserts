import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

import { mapBundledCatalog, planCatalogImport } from '../../admin/js/data/bundled-catalog.js';

const bundled = {
  categories: [
    { id: 'rolls', emoji: '🍥', name: { en: 'Rolls', ar: 'رول' }, tagline: { en: 'Soft', ar: 'طري' } },
  ],
  dishes: [
    {
      id: 'lotus-roll',
      category: 'rolls',
      name: { en: 'Lotus Roll', ar: 'رول لوتس' },
      price: 195,
      img: 'assets/images/rolla/lotus.jpg',
      img2: 'assets/images/rolla/vanilla.jpg',
      available: false,
      featured: true,
      featuredOrder: 3,
      sku: 'ROLL-003',
    },
  ],
};

test('bundled catalogue mapping preserves stable IDs and requested category/product fields', () => {
  const mapped = mapBundledCatalog(bundled);

  assert.equal(mapped.categories[0].id, 'rolls');
  assert.equal(mapped.categories[0].data.sortOrder, 0);
  assert.deepEqual(mapped.categories[0].data.name, bundled.categories[0].name);
  assert.equal(mapped.products[0].id, 'lotus-roll');
  assert.deepEqual(mapped.products[0].data.name, bundled.dishes[0].name);
  assert.equal(mapped.products[0].data.categoryId, 'rolls');
  assert.equal(mapped.products[0].data.imagePath, bundled.dishes[0].img);
  assert.equal(mapped.products[0].data.available, false);
  assert.equal(mapped.products[0].data.featured, true);
  assert.equal(mapped.products[0].data.featuredOrder, 3);
  assert.equal(mapped.products[0].data.sortOrder, 0);
});

test('catalogue import planning skips all records with existing stable IDs', () => {
  const mapped = mapBundledCatalog(bundled);
  const plan = planCatalogImport(mapped, ['rolls'], ['lotus-roll']);

  assert.deepEqual(plan.categories, []);
  assert.deepEqual(plan.products, []);
  assert.equal(plan.skippedCategories, 1);
  assert.equal(plan.skippedProducts, 1);
});

test('bundled catalogue mapping rejects duplicate or unsafe stable IDs', () => {
  assert.throws(() => mapBundledCatalog({
    ...bundled,
    categories: [...bundled.categories, bundled.categories[0]],
  }), { message: 'duplicate-bundled-category-id' });
  assert.throws(() => mapBundledCatalog({
    ...bundled,
    dishes: [{ ...bundled.dishes[0], id: 'bad/id' }],
  }), { message: 'invalid-bundled-catalog-id' });
});

test('the checked-in bundled catalogue maps every category and product to stable Firestore records', () => {
  const context = { window: {} };
  runInNewContext(readFileSync(new URL('../../js/rolla-data.js', import.meta.url), 'utf8'), context);
  const mapped = mapBundledCatalog(context.window.ROLLA_DATA);

  assert.equal(mapped.categories.length, 5);
  assert.ok(mapped.products.length >= 30);
  assert.equal(new Set(mapped.categories.map((record) => record.id)).size, mapped.categories.length);
  assert.equal(new Set(mapped.products.map((record) => record.id)).size, mapped.products.length);
  assert.ok(mapped.products.every(({ data }) =>
    data.name.en && data.name.ar && data.categoryId && data.imagePath && Number.isFinite(data.price)));
});
