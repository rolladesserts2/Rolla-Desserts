import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { displayReference, formatOrderNumber } from '../../js/core/order-number.js';

test('a short number is drawn as #n', () => {
  assert.equal(formatOrderNumber({ orderNumber: 1 }), '#1');
  assert.equal(formatOrderNumber({ orderNumber: 42 }), '#42');
});

test('an old order without a number keeps its long reference', () => {
  assert.equal(formatOrderNumber({ reference: 'RD-20261215165310-3339' }), 'RD-20261215165310-3339');
  assert.equal(formatOrderNumber({}), '');
  assert.equal(displayReference({}), '—');
});

test('the number comes from a transaction, so two orders cannot share one', () => {
  const cart = readFileSync(new URL('../../js/store/cart.js', import.meta.url), 'utf8');
  assert.match(cart, /runTransaction\(db, async \(transaction\) => \{/);
  assert.match(cart, /const next = Math\.floor\(current\) \+ 1;/);
  assert.match(cart, /payload\.orderNumber = orderNumber;/);
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /match \/counters\/\{counterId\}/);
  assert.match(rules, /request\.resource\.data\.value == resource\.data\.value \+ 1/);
  assert.match(rules, /data\.orderNumber is int/);
});

test('the dashboard and the customer both show the short number', () => {
  const admin = readFileSync(new URL('../../admin/js/modules/order-utils.js', import.meta.url), 'utf8');
  assert.match(admin, /orderNumber/);
  const page = readFileSync(new URL('../../js/ui/accountPage.js', import.meta.url), 'utf8');
  assert.match(page, /formatOrderNumber\(order\)/);
});
