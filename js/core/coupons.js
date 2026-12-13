/**
 * ROLLA DESSERTS — coupon codes.
 *
 * The family creates a code from the dashboard (ROLLA10, EID25 …) with a
 * percentage and an expiry date. The cart checks it against the list the
 * dashboard publishes in the public store settings, so nothing here needs a
 * new Firestore rule.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const COUPON_LIMITS = Object.freeze({
  maxCodeLength: 24,
  maxCoupons: 20,
});

/** Codes are compared upper-case, without spaces: "rolla 10" is "ROLLA10". */
export function normalizeCode(value) {
  return String(value == null ? '' : value)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, COUPON_LIMITS.maxCodeLength);
}

export function normalizeCoupon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const code = normalizeCode(raw.code);
  if (!code) return null;
  const percentage = Number(raw.percentage);
  return {
    code,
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
 * What the customer typed, resolved against the published list.
 * `reason` is an i18n key suffix: unknown, expired, inactive or empty.
 */
export function findCoupon(coupons, code, now = new Date()) {
  const wanted = normalizeCode(code);
  if (!wanted) return { coupon: null, reason: 'empty' };
  const list = normalizeCoupons(coupons);
  const match = list.find((coupon) => coupon.code === wanted);
  if (!match) return { coupon: null, reason: 'unknown' };
  if (!isCouponActive(match, now)) return { coupon: null, reason: match.active === false ? 'inactive' : 'expired' };
  return { coupon: match, reason: '' };
}

export function couponsFromSettings(settings) {
  return normalizeCoupons(settings && settings.coupons);
}

/** The money a coupon takes off, never more than the amount itself. */
export function couponDiscountAmount(amount, coupon) {
  const base = Number(amount);
  const percentage = Number(coupon?.percentage);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(percentage) || percentage <= 0) return 0;
  const discount = Math.round(((base * percentage) / 100 + Number.EPSILON) * 100) / 100;
  return Math.min(base, Math.max(0, discount));
}
