import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  COUPON_LIMITS,
  couponDiscountAmount,
  couponsFromSettings,
  findCoupon,
  isCouponActive,
  normalizeCode,
  normalizeCoupon,
  normalizeCoupons,
} from '../../js/core/coupons.js';

const today = new Date('2026-12-13T09:00:00Z');
const live = { code: 'ROLLA10', percentage: 10, expiresAt: '2026-12-31', active: true };

/* --------------------------------------------------------------------------
   Codes
   -------------------------------------------------------------------------- */

test('codes are compared upper-case and without stray characters', () => {
  assert.equal(normalizeCode('rolla10'), 'ROLLA10');
  assert.equal(normalizeCode(' rolla 10 '), 'ROLLA10');
  assert.equal(normalizeCode('eid-25!'), 'EID-25');
  assert.equal(normalizeCode('x'.repeat(60)).length, COUPON_LIMITS.maxCodeLength);
  assert.equal(normalizeCode(null), '');
});

test('a coupon without a code or a usable percentage is dropped', () => {
  assert.equal(normalizeCoupon({ percentage: 10 }), null);
  assert.equal(normalizeCoupon(null), null);
  assert.equal(normalizeCoupon({ code: 'A', percentage: 250 }).percentage, 100);
  assert.equal(normalizeCoupon({ code: 'A', percentage: -5 }).percentage, 0);
  assert.deepEqual(normalizeCoupons([live, { code: '' }, null]).map((c) => c.code), ['ROLLA10']);
  assert.equal(couponsFromSettings({ coupons: [live] }).length, 1);
  assert.deepEqual(couponsFromSettings(null), []);
});

/* --------------------------------------------------------------------------
   Only a live coupon counts
   -------------------------------------------------------------------------- */

test('an expired or switched-off coupon is not active', () => {
  assert.equal(isCouponActive(live, today), true);
  assert.equal(isCouponActive({ ...live, expiresAt: '2026-12-13' }, today), true, 'last day still counts');
  assert.equal(isCouponActive({ ...live, expiresAt: '2026-12-12' }, today), false);
  assert.equal(isCouponActive({ ...live, active: false }, today), false);
  assert.equal(isCouponActive({ ...live, expiresAt: '' }, today), false);
});

test('what the customer typed resolves to a coupon or a reason', () => {
  const list = [live, { code: 'OLD5', percentage: 5, expiresAt: '2026-01-01', active: true }];
  assert.equal(findCoupon(list, ' rolla10 ', today).coupon.code, 'ROLLA10');
  assert.equal(findCoupon(list, 'NOPE', today).reason, 'unknown');
  assert.equal(findCoupon(list, 'OLD5', today).reason, 'expired');
  assert.equal(findCoupon([{ ...live, active: false }], 'ROLLA10', today).reason, 'inactive');
  assert.equal(findCoupon(list, '', today).reason, 'empty');
});

test('the discount never exceeds the amount it is taken from', () => {
  assert.equal(couponDiscountAmount(200, { percentage: 10 }), 20);
  assert.equal(couponDiscountAmount(0, { percentage: 10 }), 0);
  assert.equal(couponDiscountAmount(200, { percentage: 0 }), 0);
  assert.equal(couponDiscountAmount(50, { percentage: 100 }), 50);
  assert.equal(couponDiscountAmount(-10, { percentage: 10 }), 0);
});

/* --------------------------------------------------------------------------
   Wiring: cart, dashboard and the offers button
   -------------------------------------------------------------------------- */

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the cart has a coupon box and applies it through the cart store', () => {
  const html = read('cart.html');
  assert.match(html, /id="couponInput"/);
  assert.match(html, /id="couponApplyBtn"/);
  assert.match(html, /id="couponRemoveBtn"/);
  const page = read('js/ui/cartPage.js');
  assert.match(page, /applyCoupon\(/);
  assert.match(page, /setCartCoupons\(couponsFromSettings\(settings\)\)/);
  const store = read('js/store/cart.js');
  assert.match(store, /couponDiscountAmount\(pricing\.total, appliedCoupon\)/);
  assert.match(store, /Math\.max\(0, Math\.round\(\(pricing\.total - couponDiscount\)/);
});

test('coupons are managed inside the offers module and written to the public settings', () => {
  const offers = read('admin/js/modules/offers.js');
  assert.match(offers, /mountCouponsSection/);
  const coupons = read('admin/js/modules/coupons.js');
  assert.match(coupons, /doc\(db, 'storeSettings', 'site'\)/);
  assert.match(coupons, /\{ coupons: next, updatedAt: serverTimestamp\(\) \},\s*\{ merge: true \}/);
});

test('the offers button only exists while an offer is active', () => {
  for (const [file, label] of [['menu.html', 'Discover offers'], ['menu-ar.html', 'اكتشف العروض']]) {
    const html = read(file);
    assert.match(html, /data-offers-cta hidden/, `${file} must start hidden`);
    assert.match(html, new RegExp(label));
  }
  const page = read('js/pages/menuPage.js');
  assert.match(page, /button\.hidden = !state\.offers\.some\(\(offer\) => isOfferActive\(offer\)\)/);
});
