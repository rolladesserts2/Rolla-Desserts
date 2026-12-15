import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ORDER_HISTORY_LIMIT,
  ORDER_HISTORY_KEY,
  clearOrderHistory,
  readOrderHistory,
  reorderLines,
  saveOrderToHistory,
} from '../../js/core/customer-memory.js';

function storage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

const order = (reference, total = 100) => ({
  reference,
  total,
  currency: 'EGP',
  items: [{ productId: 'p1', nameEn: 'Cake', nameAr: 'كيك', price: 50, quantity: 2 }],
});

test('every order this browser places is kept, newest first', () => {
  const store = storage();
  assert.deepEqual(readOrderHistory(store), []);
  saveOrderToHistory(order('R-1'), store);
  saveOrderToHistory(order('R-2'), store);
  assert.deepEqual(readOrderHistory(store).map((entry) => entry.reference), ['R-2', 'R-1']);
});

test('the same reference is not stored twice', () => {
  const store = storage();
  saveOrderToHistory(order('R-1', 100), store);
  saveOrderToHistory(order('R-1', 120), store);
  const list = readOrderHistory(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].total, 120);
});

test('the list is capped and can be cleared', () => {
  const store = storage();
  for (let index = 0; index < ORDER_HISTORY_LIMIT + 5; index += 1) saveOrderToHistory(order(`R-${index}`), store);
  assert.equal(readOrderHistory(store).length, ORDER_HISTORY_LIMIT);
  assert.equal(readOrderHistory(store)[0].reference, `R-${ORDER_HISTORY_LIMIT + 4}`);
  clearOrderHistory(store);
  assert.deepEqual(readOrderHistory(store), []);
});

test('junk in storage never becomes a fake order', () => {
  const store = storage();
  store.setItem(ORDER_HISTORY_KEY, 'not json');
  assert.deepEqual(readOrderHistory(store), []);
  store.setItem(ORDER_HISTORY_KEY, JSON.stringify([{ reference: 'x', items: [] }, null]));
  assert.deepEqual(readOrderHistory(store), []);
  assert.equal(saveOrderToHistory({ reference: 'y', items: [] }, store), false);
});

test('a saved order can be placed again from the live catalog', () => {
  const { items } = reorderLines(order('R-1'), [{ id: 'p1', name: { en: 'Cake', ar: 'كيك' }, price: 60, available: true }]);
  assert.equal(items.length, 1);
  assert.equal(items[0].price, 60, 'the live price wins');
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the account page keeps the device list, and reads the customer\'s own orders only for the points', () => {
  const page = read('js/ui/accountPage.js');
  assert.match(page, /readOrderHistory\(\)/);
  assert.match(page, /data-reorder=/);
  assert.match(page, /reorderFromHistory/);
  /* The list stays device-local. The points balance has to come from the real
     orders, because only the shop knows which ones were delivered; the rules
     let a signed-in customer read the orders carrying their own user id. */
  assert.match(page, /getUserOrders\(uid\)/);
  const rules = read('firestore.rules');
  assert.match(rules, /signedIn\(\) && resource\.data\.userId == request\.auth\.uid/);
  const cart = read('js/ui/cartPage.js');
  assert.match(cart, /saveOrderToHistory\(saved\)/);
  const html = read('account.html');
  assert.match(html, /saved on this device/i);
});
