/**
 * ROLLA DESSERTS — turn a GPS fix into a written address.
 *
 * The cart asks the customer to confirm the address we read from their
 * location before the order goes out, so a wrong pin is caught by the
 * customer and not by the delivery guy on the doorstep.
 *
 * The lookup is OpenStreetMap's Nominatim: free, no API key, CORS-enabled.
 * When it fails the page keeps the coordinates and the customer's own
 * typing instead of blocking the order.
 */

import { normalizeLocation } from '../store/location.js';

const NOMINATIM_REVERSE = 'https://nominatim.openstreetmap.org/reverse';

const STREET_KEYS = ['road', 'pedestrian', 'footway', 'residential', 'street', 'square', 'path'];
const AREA_KEYS = ['neighbourhood', 'quarter', 'suburb', 'city_district', 'district', 'borough'];
const CITY_KEYS = ['city', 'town', 'village', 'municipality', 'county', 'state'];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function firstOf(address, keys) {
  for (const key of keys) {
    const value = text(address[key]);
    if (value) return value;
  }
  return '';
}

/** "30.04442, 31.23571" — what we show when the street name cannot be read. */
export function coordinatesLabel(value) {
  const location = normalizeLocation(value);
  if (!location) return '';
  return `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`;
}

/** The free lookup URL for one fix, in the customer's language. */
export function reverseGeocodeUrl(value, lang = 'en') {
  const location = normalizeLocation(value);
  if (!location) return null;
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(location.lat),
    lon: String(location.lng),
    zoom: '18',
    addressdetails: '1',
    'accept-language': lang === 'ar' ? 'ar,en' : 'en,ar',
  });
  return `${NOMINATIM_REVERSE}?${params.toString()}`;
}

/**
 * A Nominatim payload into street / area / city plus one readable line.
 * Falls back to the provider's own display name, and to null when the
 * payload carries nothing a customer could recognise.
 */
export function formatAddress(payload, lang = 'en') {
  if (!payload || typeof payload !== 'object') return null;
  const address = payload.address && typeof payload.address === 'object' ? payload.address : {};

  const road = firstOf(address, STREET_KEYS);
  const houseNumber = text(address.house_number);
  const street = [houseNumber, road].filter(Boolean).join(' ');
  const area = firstOf(address, AREA_KEYS);
  const city = firstOf(address, CITY_KEYS);

  const parts = [street, area, city].filter((part, index, all) => part && all.indexOf(part) === index);
  const joiner = lang === 'ar' ? '، ' : ', ';
  const full = parts.length ? parts.join(joiner) : text(payload.display_name);

  if (!full) return null;
  return { street: street || full, area, city, full };
}

/**
 * Never throws and never blocks the order: a failed lookup comes back with
 * `ok: false` and the coordinates as the label.
 */
export async function reverseGeocode({
  location,
  lang = 'en',
  fetchImpl,
  timeoutMs = 6000,
} = {}) {
  const coordinates = coordinatesLabel(location);
  if (!coordinates) return { ok: false, address: null, label: '' };

  const url = reverseGeocodeUrl(location, lang);
  const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!url || !doFetch) return { ok: false, address: null, label: coordinates };

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await doFetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller ? controller.signal : undefined,
    });
    if (!response || !response.ok) return { ok: false, address: null, label: coordinates };
    const payload = await response.json();
    const address = formatAddress(payload, lang);
    return address
      ? { ok: true, address, label: address.full }
      : { ok: false, address: null, label: coordinates };
  } catch {
    return { ok: false, address: null, label: coordinates };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
