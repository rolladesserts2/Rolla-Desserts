import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderPayload,
  entryTotals,
  normalizeEntryLines,
} from '../../js/core/whatsapp-order-entry.js';

const lines = [
  { productId: 'p1', name: { en: 'Cheesecake', ar: 'شيز كيك' }, price: 50, quantity: 2 },
  { productId: 'p2', name: { en: 'Eclair', ar: 'اكلير' }, price: 30, quantity: 1 },
];

test('lines take the catalogue price and add up honestly', () => {
  const normalized = normalizeEntryLines(lines);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].lineTotal, 100);
  const totals = entryTotals(normalized, 0);
  assert.deepEqual(totals, { subtotal: 130, discountTotal: 0, total: 130 });
});

test('a discount never exceeds the subtotal and the total follows it', () => {
  const totals = entryTotals(normalizeEntryLines(lines), 500);
  assert.equal(totals.discountTotal, 130);
  assert.equal(totals.total, 0);
});

test('the payload is the same shape the site writes, with channel whatsapp', () => {
  const { data, error } = buildWhatsAppOrderPayload({
    reference: 'ROLLA-123456',
    customer: { fullName: 'أحمد', phone: '01000000000', address: 'سموحة', landmark: 'عمارة ٤', notes: '' },
    lines,
    locale: 'ar',
  });
  assert.equal(error, undefined);
  assert.equal(data.channel, 'whatsapp');
  assert.equal(data.status, 'pending');
  assert.equal(data.paymentMethod, 'confirm-with-team');
  assert.equal(data.currency, 'EGP');
  assert.equal(data.userId, null);
  assert.equal(data.subtotal, 130);
  assert.equal(data.total, 130);
  assert.equal('discountTotal' in data, false, 'no discount means subtotal == total');
  assert.equal(data.items.length, 2);
  assert.equal(data.customer.phone, '01000000000');
});

test('an order with no items or no phone is refused instead of written', () => {
  assert.equal(buildWhatsAppOrderPayload({ customer: { phone: '1' }, lines: [] }).error, 'items');
  assert.equal(buildWhatsAppOrderPayload({ customer: {}, lines }).error, 'phone');
});
