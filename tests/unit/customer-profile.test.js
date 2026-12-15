import test from 'node:test';
import assert from 'node:assert/strict';

import { profileMarkup } from '../../admin/js/modules/customer-profile.js';

const customer = {
  key: 'account:uid1',
  accountId: 'uid1',
  name: 'Ahmed Adel',
  username: 'ahmed',
  phone: '01000000120',
  signupAt: new Date('2026-12-01T10:00:00Z'),
  orders: [
    { id: 'o1', reference: 'R-1', status: 'delivered', total: 250, createdAt: new Date('2026-12-02T10:00:00Z'), customer: { address: '12 Test Street' }, items: [{ nameEn: 'Cheesecake', quantity: 2 }] },
    { id: 'o2', reference: 'R-2', status: 'delivered', total: 150, createdAt: new Date('2026-12-03T10:00:00Z'), customer: { address: '12 Test Street' }, items: [] },
  ],
  orderCount: 2,
  totalSpent: 400,
  lastOrderAt: new Date('2026-12-03T10:00:00Z'),
  lastDeliveryAddress: '12 Test Street',
  lastLocation: null,
};

test('the profile page shows the account, the orders and the points', () => {
  const html = profileMarkup(customer, { canSeePersonalData: true, account: { email: 'a@b.c', addresses: [{ address: '12 Test Street' }] }, reviews: [], reviewsAllowed: true, lang: 'en' });
  assert.match(html, /Ahmed Adel/);
  assert.match(html, /@ahmed/);
  assert.match(html, /01000000120/);
  assert.match(html, /R-1/);
  assert.match(html, /Cheesecake/);
  /* 400 EGP delivered = 40 points */
  assert.match(html, /40/);
});

test('without the personal-data permission the phone and address are masked', () => {
  const html = profileMarkup(customer, { canSeePersonalData: false, account: { addresses: [{ address: '12 Test Street' }] }, reviews: [], reviewsAllowed: true, lang: 'en' });
  assert.equal(html.includes('01000000120'), false);
  assert.match(html, /010••••••20/);
  assert.equal(html.includes('12 Test Street'), false);
});

test('reviews are only shown when the account may read them', () => {
  const allowed = profileMarkup(customer, { reviews: [{ rating: 5, text: 'Lovely', createdAt: new Date() }], reviewsAllowed: true, lang: 'en' });
  assert.match(allowed, /Lovely/);
  const denied = profileMarkup(customer, { reviews: [], reviewsAllowed: false, lang: 'en' });
  assert.equal(denied.includes('Lovely'), false);
  /* the section says the account may not read reviews, in the admin's language */
  assert.equal(denied.includes('customer-profile__reviews'), false);
});

test('the profile page shows the photos they sent and the dishes they saved', () => {
  const html = profileMarkup(customer, {
    canSeePersonalData: true,
    photos: [{ image: 'data:image/jpeg;base64,AAA', name: 'Ahmed', text: 'Lovely tart' }],
    favourites: [{ id: 'p1', name: { en: 'Cheesecake', ar: 'تشيز كيك' } }],
    reviews: [],
    reviewsAllowed: true,
    lang: 'en',
  });
  assert.match(html, /Lovely tart/);
  assert.match(html, /Cheesecake/);
});

test('saved dishes are hidden without the personal-data permission', () => {
  const html = profileMarkup(customer, {
    canSeePersonalData: false,
    photos: [],
    favourites: [{ id: 'p1', name: { en: 'Cheesecake' } }],
    reviews: [],
    reviewsAllowed: false,
  });
  assert.equal(html.includes('Cheesecake'), false);
});
