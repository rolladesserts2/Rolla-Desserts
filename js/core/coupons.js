/**
 * ROLLA DESSERTS — coupon codes.
 *
 * The family types a code in the dashboard (ROLLA10, EID25 …) with a percentage
 * and an expiry date. The code itself is never written anywhere: the public
 * store settings document only carries a salted, slow one-way fingerprint of it,
 * so the cart can check what a customer typed while nobody who reads the site's
 * data can read a code out of it. Nothing here needs a new Firestore rule.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;

export const COUPON_LIMITS = Object.freeze({
  maxCodeLength: 24,
  minCodeLength: 10,
  maxCoupons: 20,
  iterations: 210000,
  minIterations: 10000,
  maxIterations: 2000000,
  saltBytes: 16,
});

/** Codes are compared upper-case, without spaces: "rolla 10" is "ROLLA10". */
export function normalizeCode(value) {
  return String(value == null ? '' : value)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, COUPON_LIMITS.maxCodeLength);
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  const hex = String(value == null ? '' : value).trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(hex) || hex.length % 2 !== 0) return new Uint8Array(0);
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/** A fresh random salt for the whole code list. */
export function createSalt() {
  const bytes = new Uint8Array(COUPON_LIMITS.saltBytes);
  const webcrypto = globalThis.crypto;
  if (webcrypto && typeof webcrypto.getRandomValues === 'function') webcrypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  return toHex(bytes);
}

/**
 * One-way fingerprint of a code. Deliberately slow: a published fingerprint
 * should not be cheap to work backwards from.
 */
export async function hashCode(code, salt, iterations = COUPON_LIMITS.iterations) {
  const normalized = normalizeCode(code);
  const saltBytes = fromHex(salt);
  const api = globalThis.crypto && globalThis.crypto.subtle;
  if (!normalized || !saltBytes.length || !api) return '';
  const rounds = Number(iterations);
  const roundsToUse = Number.isFinite(rounds) && rounds >= COUPON_LIMITS.minIterations
    ? Math.min(COUPON_LIMITS.maxIterations, Math.round(rounds))
    : COUPON_LIMITS.iterations;
  const key = await api.importKey('raw', new TextEncoder().encode(normalized), 'PBKDF2', false, ['deriveBits']);
  const bits = await api.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: roundsToUse, hash: 'SHA-256' }, key, 256);
  return toHex(new Uint8Array(bits));
}

/** A published coupon: a fingerprint, the discount and its dates. Never a code. */
export function normalizeCoupon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hash = String(raw.hash == null ? '' : raw.hash).trim().toLowerCase();
  if (!HASH_PATTERN.test(hash)) return null;
  const percentage = Number(raw.percentage);
  return {
    hash,
    percentage: Number.isFinite(percentage) ? Math.min(100, Math.max(0, percentage)) : 0,
    expiresAt: DATE_PATTERN.test(String(raw.expiresAt || '')) ? String(raw.expiresAt) : '',
    active: raw.active !== false,
  };
}

export function normalizeCoupons(list) {
  return (Array.isArray(list) ? list : [])
    .map(normalizeCoupon)
    .filter(Boolean)
    .slice(0, COUPON_LIMITS.maxCoupons);
}

/** What the cart needs from the store settings: the coupons, the salt, the rounds. */
export function couponStoreFromSettings(settings) {
  const salt = String((settings && settings.couponSalt) || '').trim().toLowerCase();
  const rounds = Number(settings && settings.couponIterations);
  return {
    coupons: normalizeCoupons(settings && settings.coupons),
    salt: /^[0-9a-f]{2,128}$/.test(salt) ? salt : '',
    iterations: Number.isFinite(rounds) && rounds >= COUPON_LIMITS.minIterations
      ? Math.min(COUPON_LIMITS.maxIterations, Math.round(rounds))
      : COUPON_LIMITS.iterations,
  };
}

function cairoToday(now = new Date()) {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo',
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
        .formatToParts(now)
        .map(({ type, value }) => [type, value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** A coupon counts only while it is switched on and not past its last day. */
export function isCouponActive(coupon, now = new Date()) {
  if (!coupon || coupon.active === false) return false;
  if (!DATE_PATTERN.test(String(coupon.expiresAt || ''))) return false;
  return coupon.expiresAt >= cairoToday(now);
}

/**
 * What the customer typed, resolved against the published fingerprints.
 * `reason` is an i18n key suffix: unknown, expired, inactive or empty.
 */
export async function findCoupon(store, code, now = new Date()) {
  const wanted = normalizeCode(code);
  if (!wanted) return { coupon: null, reason: 'empty' };
  const coupons = normalizeCoupons(store && store.coupons);
  if (!coupons.length) return { coupon: null, reason: 'unknown' };
  const fingerprint = await hashCode(wanted, store && store.salt, store && store.iterations);
  if (!fingerprint) return { coupon: null, reason: 'unknown' };
  const match = coupons.find((coupon) => coupon.hash === fingerprint);
  if (!match) return { coupon: null, reason: 'unknown' };
  if (!isCouponActive(match, now)) {
    return { coupon: null, reason: match.active === false ? 'inactive' : 'expired' };
  }
  return { coupon: match, reason: '' };
}

/** The money a coupon takes off, never more than the amount itself. */
export function couponDiscountAmount(amount, coupon) {
  const base = Number(amount);
  const percentage = Number(coupon && coupon.percentage);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(percentage) || percentage <= 0) return 0;
  const discount = Math.round(((base * percentage) / 100 + Number.EPSILON) * 100) / 100;
  return Math.min(base, Math.max(0, discount));
}
