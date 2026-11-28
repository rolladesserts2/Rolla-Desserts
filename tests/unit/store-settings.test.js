import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_STORE_SETTINGS,
  internationalPhoneDigits,
  normalizeStoreSettings,
  orderEligibility,
  validateStoreSettings,
} from '../../js/store/settings-utils.js';

test('normalizes partial settings while preserving explicit off and closed states', () => {
  const settings = normalizeStoreSettings({
    business: { name: { en: 'Sweet Shop' } },
    openingHours: { monday: { closed: true } },
    delivery: { acceptingOrders: false, fee: 12.5 },
  });

  assert.equal(settings.business.name.en, 'Sweet Shop');
  assert.equal(settings.business.name.ar, DEFAULT_STORE_SETTINGS.business.name.ar);
  assert.equal(settings.openingHours.monday.closed, true);
  assert.equal(settings.openingHours.tuesday.closed, false);
  assert.equal(settings.delivery.acceptingOrders, false);
  assert.equal(settings.delivery.fee, 12.5);
  assert.equal(settings.delivery.minimumOrder, 0);
});

test('validates phone, email, web URLs, nonnegative amounts, and paired opening times', () => {
  const settings = normalizeStoreSettings();
  assert.deepEqual(validateStoreSettings(settings), {});

  settings.business.phone = 'call me';
  settings.business.email = 'not-an-email';
  settings.business.mapsUrl = 'javascript:alert(1)';
  settings.social.instagram = 'instagram';
  settings.delivery.fee = -1;
  settings.delivery.minimumOrder = Number.NaN;
  settings.openingHours.monday.open = '09:00';

  assert.deepEqual(validateStoreSettings(settings), {
    'business.phone': 'phone',
    'business.email': 'email',
    'business.mapsUrl': 'url',
    'social.instagram': 'url',
    'delivery.fee': 'number',
    'delivery.minimumOrder': 'number',
    'openingHours.monday': 'hours',
  });
});

test('order eligibility blocks closed stores and minimums but allows the exact threshold', () => {
  const settings = normalizeStoreSettings({
    delivery: { acceptingOrders: false, minimumOrder: 250 },
  });

  assert.deepEqual(orderEligibility(settings, 300), {
    allowed: false,
    reason: 'closed',
    minimumOrder: 250,
  });

  settings.delivery.acceptingOrders = true;
  assert.equal(orderEligibility(settings, 249.99).reason, 'minimum');
  assert.equal(orderEligibility(settings, 250).allowed, true);
});

test('normalizes Egyptian local phone numbers for tel and WhatsApp URLs', () => {
  assert.equal(internationalPhoneDigits('0128 627 3755'), '201286273755');
  assert.equal(internationalPhoneDigits('+20 (12) 8627-3755'), '201286273755');
  assert.equal(internationalPhoneDigits('00201286273755'), '201286273755');
});
