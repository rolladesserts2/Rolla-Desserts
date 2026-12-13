import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  coordinatesLabel,
  formatAddress,
  reverseGeocode,
  reverseGeocodeUrl,
} from '../../js/core/reverse-geocode.js';
import { getDict } from '../../js/store/i18n.js';

const fix = { lat: 31.200092, lng: 29.918739, accuracy: 12 };

const alexandria = {
  display_name: '12, شارع صفية زغلول, العطارين, الإسكندرية, 21500, مصر',
  address: {
    house_number: '12',
    road: 'شارع صفية زغلول',
    neighbourhood: 'العطارين',
    city: 'الإسكندرية',
    postcode: '21500',
    country: 'مصر',
    country_code: 'eg',
  },
};

/* --------------------------------------------------------------------------
   The free lookup: no key, both languages, and the right fix
   -------------------------------------------------------------------------- */

test('the lookup is the free OpenStreetMap one, in the customer language', () => {
  const ar = reverseGeocodeUrl(fix, 'ar');
  assert.ok(ar.startsWith('https://nominatim.openstreetmap.org/reverse?'), ar);
  const params = new URL(ar).searchParams;
  assert.equal(params.get('format'), 'jsonv2');
  assert.equal(params.get('lat'), '31.200092');
  assert.equal(params.get('lon'), '29.918739');
  assert.equal(params.get('addressdetails'), '1');
  assert.equal(params.get('accept-language'), 'ar,en');
  assert.equal(new URL(reverseGeocodeUrl(fix, 'en')).searchParams.get('accept-language'), 'en,ar');
  assert.equal(reverseGeocodeUrl({ lat: '31', lng: 29, accuracy: 4 }, 'en'), null);
  assert.equal(reverseGeocodeUrl(null, 'en'), null);
});

/* --------------------------------------------------------------------------
   A readable address, street and area first
   -------------------------------------------------------------------------- */

test('the address is written out as street, area and city', () => {
  assert.deepEqual(formatAddress(alexandria, 'ar'), {
    street: '12 شارع صفية زغلول',
    area: 'العطارين',
    city: 'الإسكندرية',
    full: '12 شارع صفية زغلول، العطارين، الإسكندرية',
  });

  assert.equal(
    formatAddress(
      { address: { house_number: '12', road: 'Safeya Zaghloul Street', suburb: 'Attarin', city: 'Alexandria' } },
      'en',
    ).full,
    '12 Safeya Zaghloul Street, Attarin, Alexandria',
  );
});

test('a payload without a street still gives something the customer can read', () => {
  assert.equal(formatAddress({ address: { city: 'Alexandria' } }, 'en').full, 'Alexandria');
  assert.equal(formatAddress({ display_name: 'Corniche, Alexandria' }, 'en').full, 'Corniche, Alexandria');
  assert.equal(formatAddress({ address: {} }, 'en'), null);
  assert.equal(formatAddress({}, 'ar'), null);
  assert.equal(formatAddress(null, 'ar'), null);
  assert.equal(formatAddress('nope', 'ar'), null);
});

test('the same place is never repeated in the line', () => {
  const formatted = formatAddress({ address: { road: 'Corniche', suburb: 'Corniche', city: 'Alexandria' } }, 'en');
  assert.equal(formatted.full, 'Corniche, Alexandria');
});

test('coordinates are the fallback label, at a readable precision', () => {
  assert.equal(coordinatesLabel(fix), '31.20009, 29.91874');
  assert.equal(coordinatesLabel({ lat: '31', lng: 29, accuracy: 1 }), '');
  assert.equal(coordinatesLabel(null), '');
});

/* --------------------------------------------------------------------------
   The lookup never blocks the order
   -------------------------------------------------------------------------- */

const respond = (body, ok = true) => async () => ({ ok, json: async () => body });

test('a good lookup comes back as the written address', async () => {
  const result = await reverseGeocode({ location: fix, lang: 'ar', fetchImpl: respond(alexandria) });
  assert.equal(result.ok, true);
  assert.equal(result.label, '12 شارع صفية زغلول، العطارين، الإسكندرية');
  assert.equal(result.address.area, 'العطارين');
});

test('a failed lookup degrades to the coordinates instead of failing the step', async () => {
  const serverError = await reverseGeocode({ location: fix, fetchImpl: respond({}, false) });
  assert.deepEqual(serverError, { ok: false, address: null, label: '31.20009, 29.91874' });

  const networkDown = await reverseGeocode({
    location: fix,
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(networkDown.ok, false);
  assert.equal(networkDown.label, '31.20009, 29.91874');

  const unreadable = await reverseGeocode({
    location: fix,
    fetchImpl: async () => ({
      ok: true,
      json: async () => {
        throw new Error('not json');
      },
    }),
  });
  assert.equal(unreadable.ok, false);

  const empty = await reverseGeocode({ location: fix, fetchImpl: respond({ address: {} }) });
  assert.equal(empty.ok, false);
  assert.equal(empty.label, '31.20009, 29.91874');
});

test('a slow lookup times out instead of hanging the cart', async () => {
  const hanging = (url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });

  const result = await reverseGeocode({ location: fix, fetchImpl: hanging, timeoutMs: 10 });
  assert.equal(result.ok, false);
  assert.equal(result.label, '31.20009, 29.91874');
});

test('an invalid fix is never sent to the lookup', async () => {
  let called = 0;
  const result = await reverseGeocode({
    location: { lat: 200, lng: 29, accuracy: 5 },
    fetchImpl: async () => {
      called += 1;
      return { ok: true, json: async () => alexandria };
    },
  });
  assert.equal(called, 0);
  assert.deepEqual(result, { ok: false, address: null, label: '' });
});

/* --------------------------------------------------------------------------
   Wiring: a big button, a written address, and a yes/no before the order
   -------------------------------------------------------------------------- */

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');
const cartHtml = read('cart.html');
const cartPage = read('js/ui/cartPage.js');

test('the cart shows a large location button with a pin, not a small link', () => {
  assert.match(cartHtml, /class="cart-location__button" id="useLocationBtn"/);
  assert.match(cartHtml, /class="cart-location__pin"[^>]*>📍</);
  assert.match(cartHtml, /data-i18n="cart.useCurrentLocation"/);
  assert.match(read('css/store.css'), /\.cart-location__button \{[\s\S]*?min-height: 3\.4rem/);
});

test('the cart asks "is this your address?" with a yes and a no', () => {
  assert.match(cartHtml, /id="locationConfirm"[\s\S]*?hidden/);
  assert.match(cartHtml, /id="locationConfirmAddress"/);
  assert.match(cartHtml, /data-i18n="cart.locationConfirmQuestion"/);
  assert.match(cartHtml, /id="locationConfirmYes"[\s\S]*?data-i18n="cart.locationConfirmYes"/);
  assert.match(cartHtml, /id="locationConfirmNo"[\s\S]*?data-i18n="cart.locationConfirmNo"/);
});

test('the question is asked in the customer language', () => {
  assert.equal(getDict('ar').cart.locationConfirmQuestion, 'هو ده عنوانك؟');
  assert.equal(getDict('en').cart.locationConfirmQuestion, 'Is this your address?');
  for (const key of [
    'useCurrentLocationHint',
    'locationConfirmHint',
    'locationCoordinatesHint',
    'locationConfirmYes',
    'locationConfirmNo',
    'locationConfirmFirst',
    'locationRejected',
  ]) {
    assert.ok(getDict('ar').cart[key], `missing Arabic cart.${key}`);
    assert.ok(getDict('en').cart[key], `missing English cart.${key}`);
  }
});

test('the location is stored only after the customer says yes', () => {
  assert.match(cartPage, /import \{ reverseGeocode \} from '\.\.\/core\/reverse-geocode\.js'/);

  const lookup = cartPage.slice(
    cartPage.indexOf('async function finishLocationLookup'),
    cartPage.indexOf('function confirmLocation'),
  );
  assert.match(lookup, /await reverseGeocode\(\{ location, lang \}\)/);
  assert.match(lookup, /awaitingLocationConfirm = true/);
  assert.doesNotMatch(lookup, /selectedLocation = /, 'a resolved fix must stay a draft');

  const confirm = cartPage.slice(
    cartPage.indexOf('function confirmLocation'),
    cartPage.indexOf('function rejectLocation'),
  );
  assert.match(confirm, /selectedLocation = pendingLocation/);
  assert.match(confirm, /addressField\.value = confirmedAddress/);

  const reject = cartPage.slice(
    cartPage.indexOf('function rejectLocation'),
    cartPage.indexOf('function forgetLocation'),
  );
  assert.match(reject, /selectedLocation = null/);
  assert.match(reject, /locationMessageKey = 'cart\.locationRejected'/);
});

test('no order leaves the cart while the address question is open', () => {
  assert.match(cartPage, /function blockUntilLocationConfirmed\(\)/);
  assert.match(cartPage, /placeBtn\.disabled =[\s\S]*?needsLocationConfirm/);
  for (const fn of ['placeOrder', 'orderViaWhatsApp']) {
    const start = cartPage.indexOf(`async function ${fn}(`);
    assert.ok(start > -1, `${fn} is missing`);
    assert.match(cartPage.slice(start, start + 900), /blockUntilLocationConfirmed\(\)/, `${fn} is not gated`);
  }
});
