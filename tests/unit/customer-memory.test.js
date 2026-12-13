import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CUSTOMER_KEY,
  LAST_ORDER_KEY,
  clearCustomerDetails,
  clearLastOrder,
  isCompleteCustomerDetails,
  normalizeCustomerDetails,
  readCustomerDetails,
  readLastOrder,
  reorderLines,
  saveCustomerDetails,
  saveLastOrder,
} from '../../js/core/customer-memory.js';

function memoryStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    read: (key) => data.get(key),
  };
}

const details = {
  fullName: ' Ahmed Adel ',
  phone: ' 01000000000 ',
  address: ' 12 Corniche Road ',
  landmark: ' Third floor ',
  notes: 'not remembered',
};

const lastOrder = {
  reference: 'RD-20261213050000-ABCD',
  at: '2026-12-13T02:00:00.000Z',
  total: 250,
  currency: 'EGP',
  items: [
    { productId: 'p1', nameEn: 'Lotus eclair', nameAr: 'إكلير لوتس', price: 40, image: 'a.jpg', quantity: 2 },
    { productId: 'p2', nameEn: 'Mini cake', nameAr: 'ميني تورتة', price: 170, image: null, quantity: 1 },
  ],
};

/* --------------------------------------------------------------------------
   Saved delivery details
   -------------------------------------------------------------------------- */

test('details are trimmed and only the delivery fields are kept', () => {
  assert.deepEqual(normalizeCustomerDetails(details), {
    fullName: 'Ahmed Adel',
    phone: '01000000000',
    address: '12 Corniche Road',
    landmark: 'Third floor',
  });
});

test('name, phone and address are all required before anything is saved', () => {
  assert.equal(isCompleteCustomerDetails(details), true);
  assert.equal(isCompleteCustomerDetails({ ...details, phone: '   ' }), false);
  assert.equal(isCompleteCustomerDetails({ ...details, address: undefined }), false);
  assert.equal(isCompleteCustomerDetails(null), false);
});

test('details saved after one order come back for the next one', () => {
  const storage = memoryStorage();
  assert.equal(saveCustomerDetails(details, storage), true);
  assert.deepEqual(readCustomerDetails(storage), {
    fullName: 'Ahmed Adel',
    phone: '01000000000',
    address: '12 Corniche Road',
    landmark: 'Third floor',
  });
  assert.equal(saveCustomerDetails({ ...details, fullName: '' }, storage), false, 'an incomplete form is never saved');
  assert.equal(readCustomerDetails(storage).fullName, 'Ahmed Adel', 'the earlier good copy survives');
});

test('clearing saved details forgets them on this device', () => {
  const storage = memoryStorage();
  saveCustomerDetails(details, storage);
  assert.equal(clearCustomerDetails(storage), true);
  assert.equal(readCustomerDetails(storage), null);
  assert.equal(storage.read(CUSTOMER_KEY), undefined);
});

test('a missing or broken store is treated as no saved details', () => {
  assert.equal(readCustomerDetails(memoryStorage()), null);
  assert.equal(readCustomerDetails(memoryStorage({ [CUSTOMER_KEY]: 'not json' })), null);
  assert.equal(readCustomerDetails(memoryStorage({ [CUSTOMER_KEY]: '{"fullName":"Ahmed"}' })), null);
  assert.equal(saveCustomerDetails(details, null), false);
  assert.equal(readCustomerDetails(null), null);
});

/* --------------------------------------------------------------------------
   Last order + one-tap reorder
   -------------------------------------------------------------------------- */

test('the last order keeps its items, quantities and total', () => {
  const storage = memoryStorage();
  assert.equal(saveLastOrder(lastOrder, storage), true);
  const stored = readLastOrder(storage);
  assert.equal(stored.reference, lastOrder.reference);
  assert.equal(stored.total, 250);
  assert.deepEqual(
    stored.items.map((item) => [item.productId, item.quantity, item.price]),
    [
      ['p1', 2, 40],
      ['p2', 1, 170],
    ],
  );
});

test('an order with no usable items is not remembered', () => {
  const storage = memoryStorage();
  assert.equal(saveLastOrder({ ...lastOrder, items: [] }, storage), false);
  assert.equal(readLastOrder(storage), null);
  assert.equal(readLastOrder(memoryStorage({ [LAST_ORDER_KEY]: '{"items":[]}' })), null);
  const cleared = memoryStorage();
  saveLastOrder(lastOrder, cleared);
  assert.equal(clearLastOrder(cleared), true);
  assert.equal(readLastOrder(cleared), null);
});

test('a reorder brings the items back with the live price and name', () => {
  const catalog = [
    { id: 'p1', name: { en: 'Lotus eclair', ar: 'إكلير لوتس' }, price: 45, img: 'new-a.jpg', category: 'eclair', available: true },
    { id: 'p2', name: { en: 'Mini cake', ar: 'ميني تورتة' }, price: 180, img: 'new-b.jpg', category: 'mini', available: true },
  ];
  const { items, unavailable } = reorderLines(lastOrder, catalog);

  assert.equal(unavailable, 0);
  assert.deepEqual(items, [
    { id: 'p1', name: { en: 'Lotus eclair', ar: 'إكلير لوتس' }, price: 45, image: 'new-a.jpg', category: 'eclair', quantity: 2 },
    { id: 'p2', name: { en: 'Mini cake', ar: 'ميني تورتة' }, price: 180, image: 'new-b.jpg', category: 'mini', quantity: 1 },
  ]);
});

test('products that were removed or sold out are reported, not added', () => {
  const catalog = [
    { id: 'p1', name: { en: 'Lotus eclair' }, price: 45, available: true },
    { id: 'p2', name: { en: 'Mini cake' }, price: 180, available: false },
  ];
  const { items, unavailable } = reorderLines(lastOrder, catalog);

  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'p1');
  assert.equal(unavailable, 1);
});

test('before the catalog loads the saved order still fills the cart', () => {
  const { items, unavailable } = reorderLines(lastOrder, []);
  assert.equal(unavailable, 0);
  assert.deepEqual(
    items.map((item) => [item.id, item.price, item.name.ar, item.quantity]),
    [
      ['p1', 40, 'إكلير لوتس', 2],
      ['p2', 170, 'ميني تورتة', 1],
    ],
  );
});

test('a broken saved order never produces cart lines', () => {
  assert.deepEqual(reorderLines(null, []), { items: [], unavailable: 0 });
  assert.deepEqual(reorderLines({ items: 'nope' }, []), { items: [], unavailable: 0 });
  assert.deepEqual(reorderLines({ items: [{ quantity: 3 }] }, []), { items: [], unavailable: 0 });
});

/* --------------------------------------------------------------------------
   The cart page wires both features
   -------------------------------------------------------------------------- */

const cartHtml = readFileSync(fileURLToPath(new URL('../../cart.html', import.meta.url)), 'utf8');
const cartPage = readFileSync(fileURLToPath(new URL('../../js/ui/cartPage.js', import.meta.url)), 'utf8');

test('the cart page offers a one-tap reorder and a way to forget saved details', () => {
  assert.match(cartHtml, /id="reorderCard"[^>]*hidden/);
  assert.match(cartHtml, /id="reorderBtn"/);
  assert.match(cartHtml, /id="reorderSummary"/);
  assert.match(cartHtml, /id="savedDetailsBar"[^>]*hidden/);
  assert.match(cartHtml, /id="clearSavedDetailsBtn"/);
  assert.match(cartPage, /reorderLines\(order, catalogDishes\)/);
  assert.match(cartPage, /saveCustomerDetails\(details\)/);
  assert.match(cartPage, /saveLastOrder\(/);
  assert.match(cartPage, /clearCustomerDetails\(\)/);
});
