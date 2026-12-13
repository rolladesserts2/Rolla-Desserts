import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  COUPON_LIMITS,
  couponDiscountAmount,
  couponStoreFromSettings,
  createSalt,
  findCoupon,
  hashCode,
  isCouponActive,
  normalizeCode,
  normalizeCoupon,
  normalizeCoupons,
} from '../../js/core/coupons.js';

const today = new Date('2026-12-13T09:00:00Z');
const salt = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const rounds = 10000;
const rollaHash = await hashCode('ROLLA10', salt, rounds);
const oldHash = await hashCode('OLD5', salt, rounds);
const live = { hash: rollaHash, percentage: 10, expiresAt: '2026-12-31', active: true };
const store = { coupons: [live, { hash: oldHash, percentage: 5, expiresAt: '2026-01-01', active: true }], salt, iterations: rounds };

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

test('the published coupon keeps no copy of the code', () => {
  assert.equal(normalizeCoupon({ code: 'ROLLA10', percentage: 10, expiresAt: '2026-12-31' }), null, 'a plain code is not a coupon');
  assert.equal(normalizeCoupon({ hash: 'not-a-hash', percentage: 10 }), null);
  assert.equal(normalizeCoupon(null), null);
  const stored = normalizeCoupon({ ...live, code: 'ROLLA10' });
  assert.deepEqual(Object.keys(stored).sort(), ['active', 'expiresAt', 'hash', 'percentage']);
  assert.equal(normalizeCoupon({ hash: rollaHash, percentage: 250 }).percentage, 100);
  assert.equal(normalizeCoupon({ hash: rollaHash, percentage: -5 }).percentage, 0);
  assert.deepEqual(normalizeCoupons([live, { code: '' }, null]).map((c) => c.hash), [rollaHash]);
});

test('a fingerprint is stable, salted and needs the salt', async () => {
  assert.match(rollaHash, /^[0-9a-f]{64}$/);
  assert.equal(await hashCode(' rolla 10 ', salt, rounds), rollaHash, 'the same code hashes the same way');
  assert.notEqual(await hashCode('ROLLA10', 'ffffffffffffffffffffffffffffffff', rounds), rollaHash, 'another salt gives another fingerprint');
  assert.equal(await hashCode('', salt, rounds), '');
  assert.equal(await hashCode('ROLLA10', '', rounds), '');
  assert.match(createSalt(), /^[0-9a-f]{32}$/);
  assert.notEqual(createSalt(), createSalt());
});

test('the store settings only carry what the cart needs to check a code', () => {
  assert.deepEqual(couponStoreFromSettings(null), { coupons: [], salt: '', iterations: COUPON_LIMITS.iterations });
  const parsed = couponStoreFromSettings({ coupons: [live], couponSalt: salt, couponIterations: rounds });
  assert.equal(parsed.coupons.length, 1);
  assert.equal(parsed.salt, salt);
  assert.equal(parsed.iterations, rounds);
  assert.equal(couponStoreFromSettings({ coupons: [live], couponSalt: 'zz', couponIterations: 1 }).salt, '');
  assert.equal(couponStoreFromSettings({ coupons: [live], couponSalt: 'zz', couponIterations: 1 }).iterations, COUPON_LIMITS.iterations);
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

test('what the customer typed resolves to a coupon or a reason', async () => {
  assert.equal((await findCoupon(store, ' rolla10 ', today)).coupon.hash, rollaHash);
  assert.equal((await findCoupon(store, 'NOPE', today)).reason, 'unknown');
  assert.equal((await findCoupon(store, 'OLD5', today)).reason, 'expired');
  assert.equal((await findCoupon({ ...store, coupons: [{ ...live, active: false }] }, 'ROLLA10', today)).reason, 'inactive');
  assert.equal((await findCoupon(store, '', today)).reason, 'empty');
  assert.equal((await findCoupon({ coupons: [live], salt: '', iterations: rounds }, 'ROLLA10', today)).reason, 'unknown');
  assert.equal((await findCoupon({ coupons: [], salt, iterations: rounds }, 'ROLLA10', today)).reason, 'unknown');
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
  assert.match(html, /data-coupon-box hidden/, 'the coupon box starts hidden');
  assert.match(html, /id="couponInput"/);
  assert.match(html, /id="couponApplyBtn"/);
  assert.match(html, /id="couponRemoveBtn"/);
  const page = read('js/ui/cartPage.js');
  assert.match(page, /await applyCoupon\(/);
  assert.match(page, /loadCouponSettings\(\)\.then/);
  assert.match(page, /box\.hidden = !code && !hasActiveCoupons\(\)/, 'the box follows live coupons');
  const store = read('js/store/cart.js');
  assert.match(store, /couponDiscountAmount\(pricing\.total, appliedCoupon\)/);
  assert.match(store, /Math\.max\(0, Math\.round\(\(pricing\.total - couponDiscount\)/);
});

test('coupons are managed inside the offers module and written to the public settings', () => {
  const offers = read('admin/js/modules/offers.js');
  assert.match(offers, /mountCouponsSection/);
  const coupons = read('admin/js/modules/coupons.js');
  assert.match(coupons, /doc\(db, 'storeSettings', 'site'\)/);
  assert.match(coupons, /\{ coupons: next, couponSalt: salt, couponIterations: iterations, updatedAt: serverTimestamp\(\) \}/);
  assert.match(coupons, /await hashCode\(code, salt, iterations\)/, 'the dashboard hashes the code before saving it');
  assert.doesNotMatch(coupons, /code: normalizeCode\(data\.get\('code'\)\),\s*percentage/, 'the raw code is never saved');
});

test('no page lists coupon codes for the public', () => {
  for (const file of ['cart.html', 'menu.html', 'menu-ar.html', 'index.html', 'ar.html', 'products.html', 'box.html']) {
    const html = read(file);
    assert.doesNotMatch(html, /couponList|data-coupon-code|coupons__list/i, `${file} must not show codes`);
  }
  const cartPage = read('js/ui/cartPage.js');
  assert.doesNotMatch(cartPage, /coupons\.map\(/, 'the cart never lists the codes it holds');
});

test('the offers button only exists while an offer is active', () => {
  for (const [file, label] of [['menu.html', 'Discover offers'], ['menu-ar.html', 'اكتشف العروض']]) {
    const html = read(file);
    assert.match(html, /data-offers-cta hidden/, `${file} must start hidden`);
    assert.match(html, new RegExp(label));
  }
  const page = read('js/pages/menuPage.js');
  assert.match(page, /button\.hidden = !state\.offers\.some\(\(offer\) => isOfferActive\(offer\)\)/);
  const css = read('css/rolla.css');
  assert.match(css, /\.menu-offers-btn\[hidden\]\s*\{\s*display:\s*none !important;/, 'a hidden offers button must not render');
});
