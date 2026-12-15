import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { newOrderReference } from '../../admin/js/modules/order-utils.js';
import {
  buildWhatsAppOrderPayload,
  entryTotals,
  normalizeEntryLines,
} from '../../js/core/whatsapp-order-entry.js';

test('a typed order gets a reference in the same shape the storefront writes', () => {
  const reference = newOrderReference(Date.UTC(2026, 11, 15, 17, 2, 10), 0.42);
  assert.match(reference, /^RD-\d{14}-[0-9A-Z]{4}$/);
  assert.ok(reference.startsWith('RD-20261215170210-'), reference);
  assert.notEqual(newOrderReference(Date.now(), 0.1), newOrderReference(Date.now(), 0.9));
});

test('a typed order carries the storefront totals and the whatsapp channel', () => {
  const lines = normalizeEntryLines([
    { productId: 'a', price: 35, quantity: 2, name: { en: 'Muffin', ar: 'مافن' } },
    { productId: 'b', price: 30, quantity: 1, name: { en: 'Fudge', ar: 'فادج' } },
  ]);
  const totals = entryTotals(lines, 0);
  assert.deepEqual(totals, { subtotal: 100, discountTotal: 0, total: 100 });

  const built = buildWhatsAppOrderPayload({
    reference: 'RD-20261215170210-F4BI',
    customer: { fullName: 'أحمد', phone: '01555653466', address: 'الإسكندرية', landmark: '', notes: '' },
    lines,
    discountTotal: 0,
    locale: 'ar',
  });
  assert.equal(built.error, undefined);
  assert.equal(built.data.channel, 'whatsapp');
  assert.equal(built.data.status, 'pending');
  assert.equal(built.data.paymentMethod, 'confirm-with-team');
  assert.equal(built.data.total, built.data.subtotal, 'no discount keeps subtotal == total');
  assert.equal('discountTotal' in built.data, false, 'the rules only compare when a discount is there');
  assert.equal(built.data.customer.phone, '01555653466');
  assert.equal(built.data.items.length, 2);
});

test('a discount is subtracted, never baked into a line price', () => {
  const lines = normalizeEntryLines([{ productId: 'a', price: 100, quantity: 1, name: 'Cake' }]);
  const built = buildWhatsAppOrderPayload({
    reference: 'RD-20261215170210-F4BI',
    customer: { phone: '01000000000' },
    lines,
    discountTotal: 15,
    locale: 'en',
  });
  assert.equal(built.data.discountTotal, 15);
  assert.equal(built.data.total, 85);
  assert.equal(built.data.items[0].price, 100, 'the line keeps the catalogue price');
});

test('a typed order without a phone or without items is refused before it is saved', () => {
  assert.equal(buildWhatsAppOrderPayload({ customer: { phone: '' }, lines: [] }).error, 'items');
  assert.equal(
    buildWhatsAppOrderPayload({ customer: { phone: '' }, lines: [{ productId: 'a', price: 10, quantity: 1 }] }).error,
    'phone',
  );
});

test('the dashboard screen is wired: registry, mount and the same counter as the site', () => {
  const registry = readFileSync(resolve('admin/js/modules/registry.js'), 'utf8');
  assert.match(registry, /id: 'order-entry'/);
  const app = readFileSync(resolve('admin/js/admin-app.js'), 'utf8');
  assert.match(app, /mountOrderEntry/);
  assert.match(app, /'order-entry': mountOrderEntry/);
  const module = readFileSync(resolve('admin/js/modules/order-entry.js'), 'utf8');
  assert.match(module, /counters', 'orders'/);
  assert.match(module, /addDoc\(ordersRef/);
  assert.match(module, /channel/);
});
