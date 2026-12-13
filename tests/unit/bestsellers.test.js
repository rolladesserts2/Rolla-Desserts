import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BESTSELLER_LIMITS,
  bestsellerRanks,
  normalizeBestsellers,
  rankBestsellers,
  sameBestsellers,
} from '../../js/core/bestsellers.js';

const order = (id, items, extra = {}) => ({ id, items, status: 'completed', ...extra });

test('orders are counted into a ranked summary', () => {
  const orders = [
    order('a', [{ id: 'p1', quantity: 2 }, { id: 'p2', quantity: 1 }]),
    order('b', [{ id: 'p1', quantity: 1 }, { id: 'p3', quantity: 5 }]),
    order('c', [{ id: 'p2', quantity: 2 }]),
  ];
  assert.deepEqual(rankBestsellers(orders), [
    { productId: 'p3', quantity: 5, rank: 1 },
    { productId: 'p1', quantity: 3, rank: 2 },
    { productId: 'p2', quantity: 3, rank: 3 },
  ]);
});

test('cancelled orders and empty lines are left out', () => {
  const orders = [
    order('a', [{ id: 'p1', quantity: 4 }]),
    order('b', [{ id: 'p2', quantity: 9 }], { status: 'cancelled' }),
    order('c', [{ id: 'p3', quantity: 0 }, { quantity: 3 }, null]),
  ];
  assert.deepEqual(rankBestsellers(orders).map((entry) => entry.productId), ['p1']);
  assert.deepEqual(rankBestsellers(null), []);
});

test('a quantity is read from quantity or qty, and a missing one counts as one', () => {
  const orders = [order('a', [{ id: 'p1', qty: 2 }, { id: 'p2' }])];
  const ranks = rankBestsellers(orders);
  assert.equal(ranks.find((entry) => entry.productId === 'p1').quantity, 2);
  assert.equal(ranks.find((entry) => entry.productId === 'p2').quantity, 1);
});

test('only the top three are badged, and the list is capped', () => {
  const list = Array.from({ length: 20 }, (_, index) => ({ productId: `p${index}`, quantity: 20 - index }));
  const ranks = bestsellerRanks(list);
  assert.equal(ranks.size, BESTSELLER_LIMITS.badgeTop);
  assert.equal(ranks.get('p0'), 1);
  assert.equal(ranks.has('p3'), false);
  assert.equal(normalizeBestsellers(list).length, BESTSELLER_LIMITS.max);
});

test('the summary is normalised before it is trusted', () => {
  assert.deepEqual(normalizeBestsellers(null), []);
  assert.deepEqual(normalizeBestsellers([{ productId: '' }, null, { quantity: 2 }]), []);
  assert.deepEqual(normalizeBestsellers([{ productId: 'p1', quantity: 'x' }]), [{ productId: 'p1', quantity: 0, rank: 1 }]);
  assert.equal(sameBestsellers([{ productId: 'p1', quantity: 2 }], [{ productId: 'p1', quantity: 2 }]), true);
  assert.equal(sameBestsellers([{ productId: 'p1', quantity: 2 }], [{ productId: 'p1', quantity: 3 }]), false);
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the dashboard writes the summary and the site badges it', () => {
  const orders = read('admin/js/modules/orders.js');
  assert.match(orders, /syncBestsellers\(orders\)/);
  assert.match(orders, /\{ bestsellers: next, bestsellersUpdatedAt: serverTimestamp\(\) \}/);
  const render = read('js/ui/render.js');
  assert.match(render, /bestsellerRanks\(bestsellers\)/);
  assert.match(render, /dish-bestseller/);
  assert.match(read('js/pages/menuPage.js'), /bestsellers: state\.bestsellers/);
  assert.match(read('js/ui/homepage-catalog.js'), /loadBestsellers\(\)/);
});
