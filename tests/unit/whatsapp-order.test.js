import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildOrderMessage, whatsappOrderUrl } from '../../js/core/whatsapp-order.js';

const order = {
  reference: 'RD-20261213050000-ABCD',
  customer: {
    fullName: 'Ahmed Adel',
    phone: '01000000000',
    address: '12 Corniche Road',
    landmark: 'Third floor',
    notes: 'Ring the bell',
  },
  items: [
    { name: 'Nutella eclair', price: 30, quantity: 2, lineTotal: 60 },
    { name: 'Small fudge', price: 50, quantity: 1, lineTotal: 50 },
  ],
  subtotal: 110,
  discountTotal: 0,
  total: 110,
  currency: 'EGP',
};

test('the message carries every item with its unit price, quantity and line total', () => {
  const message = buildOrderMessage(order, 'en');

  assert.match(message, /Nutella eclair × 2 — 30 EGP = 60 EGP/);
  assert.match(message, /Small fudge × 1 — 50 EGP = 50 EGP/);
  assert.match(message, /Subtotal: 110 EGP/);
  assert.match(message, /Total: 110 EGP/);
});

test('the message carries the order reference so it matches the dashboard record', () => {
  assert.match(buildOrderMessage(order, 'en'), /Order: RD-20261213050000-ABCD/);
  assert.match(buildOrderMessage(order, 'ar'), /رقم الطلب: RD-20261213050000-ABCD/);
});

test('a discount is shown only when there is one', () => {
  assert.doesNotMatch(buildOrderMessage(order, 'en'), /Discount/);

  const discounted = buildOrderMessage(
    { ...order, subtotal: 110, discountTotal: 10, total: 100 },
    'en',
  );
  assert.match(discounted, /Discount: -10 EGP/);
  assert.match(discounted, /Total: 100 EGP/);
});

test('the message carries the delivery details the customer typed', () => {
  const message = buildOrderMessage(order, 'en');
  assert.match(message, /Name: Ahmed Adel/);
  assert.match(message, /Phone: 01000000000/);
  assert.match(message, /Address: 12 Corniche Road/);
  assert.match(message, /Landmark: Third floor/);
  assert.match(message, /Notes: Ring the bell/);
});

test('the Arabic message is written in Arabic, with the same numbers', () => {
  const message = buildOrderMessage(order, 'ar');
  assert.match(message, /أريد أن أطلب|عايز أطلب/);
  assert.match(message, /الإجمالي: 110 ج\.م/);
  assert.match(message, /الاسم: Ahmed Adel/);
  assert.match(message, /Nutella eclair × 2 — 30 ج\.م = 60 ج\.م/);
});

test('a line without a stored line total still adds up from the unit price', () => {
  const message = buildOrderMessage(
    { ...order, items: [{ name: 'Muffin', price: 35, quantity: 3 }] },
    'en',
  );
  assert.match(message, /Muffin × 3 — 35 EGP = 105 EGP/);
});

test('the WhatsApp link is built from the business number and the message', () => {
  const url = whatsappOrderUrl('+20 128 627 3755', 'hello there & welcome');
  assert.match(url, /^https:\/\/wa\.me\/201286273755\?text=/);
  assert.match(url, /hello%20there%20%26%20welcome/);
});

/* --------------------------------------------------------------------------
   Wiring: no guest orders, and the WhatsApp button is a real order
   -------------------------------------------------------------------------- */

const cartHtml = readFileSync(fileURLToPath(new URL('../../cart.html', import.meta.url)), 'utf8');
const cartPage = readFileSync(fileURLToPath(new URL('../../js/ui/cartPage.js', import.meta.url)), 'utf8');
const cartStore = readFileSync(fileURLToPath(new URL('../../js/store/cart.js', import.meta.url)), 'utf8');

test('a guest is sent to sign in and comes back to the cart', () => {
  assert.match(cartHtml, /id="signInGate"[^>]*hidden/);
  assert.match(cartHtml, /href="sign-in\.html\?next=cart\.html"/);
  assert.match(cartHtml, /href="sign-up\.html\?next=cart\.html"/);
  assert.match(cartPage, /function goToSignIn\(\)/);
  assert.match(cartPage, /sign-in\.html\?next=cart\.html&lang=/);
});

test('the order buttons are hidden until the customer is signed in', () => {
  assert.match(cartPage, /placeBtn\.hidden = !signedIn/);
  assert.match(cartPage, /whatsappLink\.hidden = closed \|\| !signedIn/);
  assert.match(cartPage, /if \(!signedIn\) \{\n    goToSignIn\(\);/);
});

test('an order without a signed-in customer is refused by the store', () => {
  assert.match(cartStore, /if \(!user\) \{[\s\S]*?error\.code = 'auth-required'/);
  assert.match(cartStore, /if \(!cart\.items\.length\)/);
});

test('the WhatsApp order is written with the same shape, marked as WhatsApp', () => {
  assert.match(cartStore, /channel: details\.channel === 'whatsapp' \? 'whatsapp' : 'website'/);
  assert.match(cartPage, /submitOrder\(\{ \.\.\.withCouponNote\(details\), lang, channel: 'whatsapp' \}\)/);
  assert.match(cartPage, /withCouponNote/);
  assert.match(cartPage, /whatsappOrderUrl\(/);
  assert.match(cartPage, /buildWhatsAppMessage\(\{ \.\.\.details, reference: result\.reference \}, lang\)/);
});
