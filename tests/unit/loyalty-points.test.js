import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  deliveredTotal,
  pointsEarned,
  pointsBalance,
  pointsRuleLine,
} from '../../js/core/loyalty-points.js';

const order = (status, total) => ({ status, total });

test('points come only from orders that were delivered, on the money actually paid', () => {
  const orders = [
    order('delivered', 250),
    order('pending', 900),
    order('cancelled', 400),
    order('delivered', 130.75),
  ];
  assert.equal(deliveredTotal(orders), 380.75);
  assert.equal(pointsEarned(orders), 38);
});

test('one point per full 10 EGP, never rounded up', () => {
  assert.equal(pointsEarned([order('delivered', 9.99)]), 0);
  assert.equal(pointsEarned([order('delivered', 10)]), 1);
  assert.equal(pointsEarned([order('delivered', 99.99)]), 9);
  assert.equal(pointsEarned([]), 0);
  assert.equal(pointsEarned(null), 0);
});

test('a zero balance is shown as a real zero with the rule beside it', () => {
  const balance = pointsBalance({ orders: [], lang: 'ar' });
  assert.equal(balance.points, 0);
  assert.equal(balance.label, '0 نقطة');
  assert.equal(balance.rule, pointsRuleLine('ar'));
  assert.match(balance.rule, /١٠٠ نقطة = ٥٠ ج\.م/);
  assert.match(balance.rule, /لما الطلب يبقى اتسلّم/);
});

test('an unreadable balance says so instead of claiming zero', () => {
  const balance = pointsBalance({ orders: [], lang: 'en', available: false });
  assert.equal(balance.available, false);
  assert.equal(balance.label, 'The balance is unavailable right now');
  assert.doesNotMatch(balance.label, /^0/);
});

test('the English line carries the same numbers as the Arabic one', () => {
  assert.match(pointsRuleLine('en'), /10 EGP earns one point/);
  assert.match(pointsRuleLine('en'), /100 points = 50 EGP off/);
  assert.match(pointsRuleLine('en'), /delivered/);
});

test('the rules accept a WhatsApp order as well as a website order', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /data\.channel in \['website', 'whatsapp'\]/);
});

test('a signed-out visitor sees no points card at all', () => {
  const page = readFileSync(new URL('../../js/ui/accountPage.js', import.meta.url), 'utf8');
  assert.match(page, /const card = balanceEl\.closest\('\.store-card'\);/);
  assert.match(page, /if \(card\) card\.hidden = !uid;/);
});
