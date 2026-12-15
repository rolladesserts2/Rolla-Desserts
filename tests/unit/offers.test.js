import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  bestProductOffer,
  calculateCartPricing,
  isOfferActive,
  normalizeOffer,
  offerDiscount,
  validateOffer,
} from '../../js/core/offers.js';
import { normalizePublicProduct } from '../../js/core/public-product.js';
import { MODULES } from '../../admin/js/modules/registry.js';
import { renderDishCards } from '../../js/ui/render.js';

const today = new Date('2026-03-10T12:00:00Z');

const productOffer = {
  id: 'product-discount',
  title: { en: 'Product special', ar: 'عرض المنتج' },
  discountType: 'percentage',
  discountValue: 20,
  startDate: '2026-03-01',
  endDate: '2026-03-10',
  appliesTo: 'product',
  targetId: 'cake',
  enabled: true,
};

test('offers are active only while enabled and within the inclusive date window', () => {
  assert.equal(isOfferActive(productOffer, today), true);
  assert.equal(isOfferActive({ ...productOffer, enabled: false }, today), false);
  assert.equal(isOfferActive({ ...productOffer, startDate: '2026-03-11' }, today), false);
  assert.equal(isOfferActive({ ...productOffer, endDate: '2026-03-09' }, today), false);
});

test('date-only offers use the current calendar day in Africa/Cairo at both boundaries', () => {
  const cairoDayOffer = {
    ...productOffer,
    startDate: '2026-03-10',
    endDate: '2026-03-10',
  };

  assert.equal(isOfferActive(cairoDayOffer, new Date('2026-03-09T21:59:59Z')), false);
  assert.equal(isOfferActive(cairoDayOffer, new Date('2026-03-09T22:00:00Z')), true);
  assert.equal(isOfferActive(cairoDayOffer, new Date('2026-03-10T21:59:59Z')), true);
  assert.equal(isOfferActive(cairoDayOffer, new Date('2026-03-10T22:00:00Z')), false);
});

test('an admin-selected Firestore product ID matches its normalized storefront product', () => {
  const product = normalizePublicProduct({
    id: 42,
    categoryId: 'desserts',
    price: 100,
  });
  const offer = normalizeOffer({ ...productOffer, targetId: '42' });

  assert.equal(product.id, '42');
  assert.equal(bestProductOffer(product, [offer], today), offer);
});

test('offer validation enforces bilingual titles, valid targets, positive discounts, and date order', () => {
  assert.deepEqual(validateOffer({
    ...productOffer,
    discountValue: 100,
  }), {});
  assert.deepEqual(validateOffer({
    ...productOffer,
    title: { en: '', ar: 'عرض' },
    discountValue: 101,
    endDate: '2026-02-28',
    targetId: '',
  }), {
    'title.en': 'required',
    discountValue: 'value',
    endDate: 'range',
    targetId: 'target',
  });
  assert.deepEqual(validateOffer({
    ...productOffer,
    appliesTo: 'order',
    targetId: '',
  }), {});
});

test('percentage and fixed discounts are capped at the original price', () => {
  assert.equal(offerDiscount(100, { discountType: 'percentage', discountValue: 15 }), 15);
  assert.equal(offerDiscount(40, { discountType: 'fixed', discountValue: 50 }), 40);
});

test('public product cards display the original and discounted price with a localized offer title', () => {
  const container = { innerHTML: '', querySelectorAll: () => [] };
  const currentOffer = {
    ...productOffer,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
  };
  renderDishCards([{
    id: 'cake',
    category: 'desserts',
    name: { en: 'Cake', ar: 'كيك' },
    desc: { en: 'Rich cake', ar: 'كيك غني' },
    price: 100,
  }], container, {
    offers: [currentOffer],
    categories: [],
    lang: 'en',
    currency: 'EGP',
  });
  assert.match(container.innerHTML, /100 EGP/);
  assert.match(container.innerHTML, /80 EGP/);
  assert.match(container.innerHTML, /Product special/);
});

test('missing or inactive offers leave product cards and cart prices unchanged', () => {
  const product = {
    id: 'cake',
    category: 'desserts',
    name: { en: 'Cake', ar: 'كيك' },
    desc: { en: 'Rich cake', ar: 'كيك غني' },
    price: 100,
  };
  const container = { innerHTML: '', querySelectorAll: () => [] };
  renderDishCards([product], container, {
    offers: [{ ...productOffer, enabled: false }],
    categories: [],
    lang: 'en',
    currency: 'EGP',
  });

  assert.match(container.innerHTML, /100 EGP/);
  assert.doesNotMatch(container.innerHTML, /dish-price--offer|Product special/);
  assert.equal(bestProductOffer(product, [], today), null);
  assert.equal(calculateCartPricing([{ ...product, quantity: 2 }], [], today).total, 200);
});

test('product and category offers choose the best matching discount per item', () => {
  const offers = [
    productOffer,
    { ...productOffer, id: 'category-discount', appliesTo: 'category', targetId: 'desserts', discountValue: 25 },
  ];
  assert.equal(bestProductOffer({ id: 'cake', category: 'desserts', price: 100 }, offers, today).id, 'category-discount');
  assert.equal(bestProductOffer({ id: 'drink', category: 'drinks', price: 100 }, offers, today), null);
});

test('cart chooses the larger order-wide or per-item savings without stacking', () => {
  const items = [
    { id: 'cake', category: 'desserts', price: 100, quantity: 2 },
    { id: 'drink', category: 'drinks', price: 50, quantity: 1 },
  ];
  const productDiscount = calculateCartPricing(items, [productOffer], today);
  assert.deepEqual(
    { subtotal: productDiscount.subtotal, discount: productDiscount.discountTotal, total: productDiscount.total },
    { subtotal: 250, discount: 40, total: 210 },
  );
  assert.equal(productDiscount.lines[0].price, 80);

  const orderOffer = {
    ...productOffer,
    id: 'order-discount',
    appliesTo: 'order',
    targetId: '',
    discountValue: 25,
  };
  const orderDiscount = calculateCartPricing(items, [productOffer, orderOffer], today);
  assert.equal(orderDiscount.discountTotal, 62.5);
  assert.equal(orderDiscount.total, 187.5);
  assert.equal(orderDiscount.appliedOffer.id, 'order-discount');
  assert.equal(orderDiscount.lines[0].price, 100);
});

test('offers are registered as a working admin module and writes use the offers permission', () => {
  assert.equal(MODULES.find((module) => module.id === 'offers')?.ready, true);
  const adminApp = readFileSync(fileURLToPath(new URL('../../admin/js/admin-app.js', import.meta.url)), 'utf8');
  assert.match(adminApp, /import \{ mountOffers \} from '\.\/modules\/offers\.js'/);
  assert.match(adminApp, /offers:\s*mountOffers/);
  assert.match(adminApp, /canManage: canAccessModule\(signedInAccess, 'offers'\)/);
  const offersModule = readFileSync(fileURLToPath(new URL('../../admin/js/modules/offers.js', import.meta.url)), 'utf8');
  assert.match(offersModule, /import \{ writeAdminActivity \} from '\.\/activity-log\.js'/);
  assert.doesNotMatch(offersModule, /stageAdminActivity/);
  assert.match(offersModule, /relabel\(\)\s*\{\s*if \(!destroyed\) render\(\);/);
  const rules = readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8');
  const offerRules = rules.match(/match \/offers\/\{offerId\} \{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(offerRules);
  assert.match(offerRules, /allow get, list: if hasPerm\('offers'\) \|\| resource\.data\.enabled == true/);
  assert.match(offerRules, /allow create: if hasPerm\('offers'\) && validOffer/);
  assert.match(offerRules, /allow update: if hasPerm\('offers'\)/);
  assert.match(offerRules, /allow delete: if hasPerm\('offers'\)/);
  assert.match(rules, /'offer\.disabled', 'offer\.deleted'\s*\]\s*&& hasPerm\('offers'\)/);
  assert.match(rules, /'offer\.created', 'offer\.edited', 'offer\.enabled'/);
});

test('the countdown follows a real running offer and hides when nothing runs', async () => {
  const { countdownOffer, offerEndsAt } = await import('../../js/core/offers.js');
  const now = new Date('2026-12-15T12:00:00+02:00');
  const running = { id: 'a', enabled: true, startDate: '2026-12-15', endDate: '2026-12-15', title: { en: 'Today', ar: 'اليوم' } };
  const later = { id: 'b', enabled: true, startDate: '2026-12-15', endDate: '2026-12-20', title: { en: 'Week', ar: 'الأسبوع' } };
  const expired = { id: 'c', enabled: true, startDate: '2026-12-10', endDate: '2026-12-12', title: { en: 'Old', ar: 'قديم' } };
  const disabled = { id: 'd', enabled: false, startDate: '2026-12-15', endDate: '2026-12-15', title: { en: 'Off', ar: 'مقفول' } };

  assert.equal(countdownOffer([], now), null, 'nothing published means no block');
  assert.equal(countdownOffer([expired, disabled], now), null, 'an expired or disabled offer never counts down');
  assert.equal(countdownOffer([later, running], now).offer.id, 'a', 'the offer that ends soonest wins');
  assert.equal(offerEndsAt(running).toISOString(), '2026-12-15T21:59:59.000Z', 'it ends at the end of its last day in Cairo');
  assert.equal(offerEndsAt({ endDate: 'nope' }), null);
});
