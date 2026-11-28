import assert from 'node:assert/strict';
import test from 'node:test';

import {
  geolocationErrorKey,
  googleMapsUrl,
  locationFields,
  normalizeLocation,
} from '../../js/store/location.js';

test('normalizes only finite numeric coordinates in range', () => {
  assert.deepEqual(normalizeLocation({ lat: 30.0444, lng: 31.2357, accuracy: 18 }), {
    lat: 30.0444,
    lng: 31.2357,
    accuracy: 18,
  });
  assert.deepEqual(normalizeLocation({ lat: -90, lng: 180, accuracy: 0 }), {
    lat: -90,
    lng: 180,
    accuracy: 0,
  });
  assert.equal(normalizeLocation({ lat: '30', lng: 31, accuracy: 5 }), null);
  assert.equal(normalizeLocation({ lat: 91, lng: 31, accuracy: 5 }), null);
  assert.equal(normalizeLocation({ lat: 30, lng: -181, accuracy: 5 }), null);
  assert.equal(normalizeLocation({ lat: 30, lng: 31, accuracy: -1 }), null);
  assert.equal(normalizeLocation({ lat: Infinity, lng: 31, accuracy: 5 }), null);
});

test('omits missing/invalid coordinates and builds the exact Google Maps URL', () => {
  assert.deepEqual(locationFields(undefined), {});
  assert.deepEqual(locationFields({ lat: 200, lng: 31, accuracy: 5 }), {});
  assert.deepEqual(locationFields({ lat: 30, lng: 31, accuracy: 5 }), {
    location: { lat: 30, lng: 31, accuracy: 5 },
  });
  assert.equal(
    googleMapsUrl({ lat: 30.0444, lng: 31.2357, accuracy: 18 }),
    'https://www.google.com/maps?q=30.0444,31.2357',
  );
  assert.equal(googleMapsUrl(null), null);
});

test('maps geolocation permission and timeout failures to friendly translations', () => {
  assert.equal(geolocationErrorKey(1), 'cart.locationDenied');
  assert.equal(geolocationErrorKey(3), 'cart.locationTimeout');
  assert.equal(geolocationErrorKey(2), 'cart.locationUnavailable');
  assert.equal(geolocationErrorKey(99), 'cart.locationError');
});
