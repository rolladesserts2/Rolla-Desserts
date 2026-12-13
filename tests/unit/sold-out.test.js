import assert from 'node:assert/strict';
import test from 'node:test';

import { isSoldOut, soldOutLineIds } from '../../js/core/available-products.js';
import { normalizePublicProduct } from '../../js/core/public-product.js';
import { renderDishCards } from '../../js/ui/render.js';

/* --------------------------------------------------------------------------
   Only the owner's "available" checkbox makes a product sold out.
   -------------------------------------------------------------------------- */

test('a product is sold out only when available is explicitly false', () => {
  assert.equal(isSoldOut({ id: 'a', available: false }), true);
  assert.equal(isSoldOut({ id: 'b', available: true }), false);
  assert.equal(isSoldOut({ id: 'c' }), false, 'a missing field stays orderable');
  assert.equal(isSoldOut(null), false);
});

test('availableNow and a quantity are not a sold-out signal', () => {
  assert.equal(isSoldOut({ available: true, availableNow: false }), false);
  assert.equal(isSoldOut({ available: true, availableNow: true, availableQuantity: 0 }), false);
  assert.equal(isSoldOut({ available: true, availableQuantity: null }), false);
});

test('the normalised product keeps sold out tied to the dashboard checkbox', () => {
  assert.equal(normalizePublicProduct({ id: 'a', available: false }).soldOut, true);
  assert.equal(normalizePublicProduct({ id: 'b', available: true }).soldOut, false);
  assert.equal(normalizePublicProduct({ id: 'c' }).soldOut, false, 'no field means available');
  assert.equal(
    normalizePublicProduct({ id: 'd', inStock: false }).soldOut,
    false,
    'the legacy stock flag alone does not make it sold out',
  );
});

test('cart lines are flagged only for products the owner marked unavailable', () => {
  const lines = [{ id: 'a' }, { id: 'b' }, { id: 'gone' }];
  const dishes = [
    { id: 'a', available: false, soldOut: true },
    { id: 'b', available: true, soldOut: false },
  ];
  assert.deepEqual(soldOutLineIds(lines, dishes), ['a']);
  assert.deepEqual(soldOutLineIds([], dishes), []);
  assert.deepEqual(soldOutLineIds(lines, []), [], 'before the catalog loads nothing is flagged');
});

/* --------------------------------------------------------------------------
   The menu card carries the badge and stays visible.
   -------------------------------------------------------------------------- */

function render(dishes, options = {}) {
  const container = { innerHTML: '', querySelectorAll: () => [] };
  renderDishCards(dishes, container, options);
  return container.innerHTML;
}

test('an unavailable product keeps its card and gets a sold-out badge', () => {
  const html = render(
    [{ id: 'a', name: { en: 'Lotus eclair', ar: 'إكلير لوتس' }, desc: {}, price: 40, available: false }],
    { lang: 'en', currency: 'EGP', ui: { soldOut: 'Sold out' } },
  );

  assert.match(html, /data-id="a"/, 'the product is still on the menu');
  assert.match(html, /class="dish-card reveal is-visible is-sold-out"/);
  assert.match(html, /dish-stock dish-stock--out">Sold out</);
});

test('the sold-out label follows the page language', () => {
  const html = render(
    [{ id: 'a', name: { ar: 'إكلير لوتس' }, desc: {}, price: 40, available: false }],
    { lang: 'ar', currency: 'ج.م' },
  );
  assert.match(html, /dish-stock--out">خلصان</);
});

test('a normal product and an Available Now product carry no sold-out badge', () => {
  const html = render(
    [
      { id: 'a', name: { en: 'Muffin' }, desc: {}, price: 35, available: true },
      { id: 'b', name: { en: 'Mini tart' }, desc: {}, price: 50, available: true, availableNow: true, availableQuantity: 3 },
    ],
    { lang: 'en', currency: 'EGP', ui: { soldOut: 'Sold out' } },
  );

  assert.doesNotMatch(html, /is-sold-out/);
  assert.doesNotMatch(html, /dish-stock/);
});
