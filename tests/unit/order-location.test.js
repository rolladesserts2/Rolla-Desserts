import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { savedAddressLocation } from '../../js/core/order-location.js';

const addresses = [
  { id: 'a1', address: 'العجمي', landmark: '' },
  { id: 'a2', address: 'شارع ٩، سموحة', location: { lat: 31.2, lng: 29.9, accuracy: 12 } },
  { id: 'a3', address: 'سيدي بشر', location: { lat: 31.25, lng: 29.95 } },
];

test('a typed address that matches a saved one takes that saved fix', () => {
  assert.deepEqual(savedAddressLocation(addresses, 'سيدي بشر'), { lat: 31.25, lng: 29.95 });
});

test('a typed address with no match still carries the newest account fix', () => {
  assert.deepEqual(savedAddressLocation(addresses, 'عنوان جديد تماما'), { lat: 31.25, lng: 29.95 });
});

test('no saved fix means no location on the order, never an invented one', () => {
  assert.equal(savedAddressLocation([{ id: 'a1', address: 'العجمي' }], 'العجمي'), null);
  assert.equal(savedAddressLocation([], 'anything'), null);
  assert.equal(savedAddressLocation(null, 'anything'), null);
});

test('the order submission uses it when the customer did not share a location', () => {
  const cart = readFileSync(new URL('../../js/store/cart.js', import.meta.url), 'utf8');
  assert.match(cart, /savedAddressLocation\(profile\?\.addresses, details\.address\)/);
  assert.match(cart, /\.\.\.locationFields\(orderLocation\)/);
});
