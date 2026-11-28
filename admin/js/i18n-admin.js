/**
 * ROLLA DESSERTS — admin i18n and formatting helpers.
 *
 * Reuses the core i18n runtime (js/core/i18n.js) and adds admin-only
 * formatting for numbers, EGP currency, dates and order statuses.
 */

import { getLocale, t } from '../../js/core/i18n.js';

export { getLocale, initI18n, setLocale, t } from '../../js/core/i18n.js';

function localeTag() {
  // Latin digits keep large KPI numbers unambiguous in Arabic while the
  // currency label, month names and separators stay localised.
  return getLocale() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
}

/** Convert a Firestore Timestamp, Date, ISO string or millis value to millis. */
export function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  try {
    return new Intl.NumberFormat(localeTag()).format(number);
  } catch {
    return String(number);
  }
}

export function formatCurrency(value) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? number : 0;
  let amount;
  try {
    amount = new Intl.NumberFormat(localeTag(), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    amount = String(safe);
  }
  return `${amount} ${t('common.egp')}`;
}

export function formatDate(value) {
  const millis = toMillis(value);
  if (!millis) return '—';
  try {
    return new Intl.DateTimeFormat(localeTag(), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(millis));
  } catch {
    return new Date(millis).toLocaleString();
  }
}

export function formatTime(millis) {
  if (!millis) return '—';
  try {
    return new Intl.DateTimeFormat(localeTag(), { timeStyle: 'short' }).format(new Date(millis));
  } catch {
    return new Date(millis).toLocaleTimeString();
  }
}

const STATUS_TONES = {
  pending: 'pending',
  review: 'review',
  accepted: 'accepted',
  completed: 'completed',
  cancelled: 'cancelled',
  unknown: 'unknown',
};

const STATUS_KEYS = {
  pending: 'admin.statusPending',
  review: 'admin.statusReview',
  accepted: 'admin.statusAccepted',
  completed: 'admin.statusCompleted',
  cancelled: 'admin.statusCancelled',
  unknown: 'admin.statusUnknown',
};

/**
 * Normalise the status values used across the storefront and owner tools.
 * Unknown values stay visible as "Unknown" — they are never silently mapped
 * to a status the data does not support.
 */
export function normalizeStatus(status) {
  const value = String(status || '').trim().toLowerCase();
  if (value === 'pending' || value === 'new') return 'pending';
  if (value === 'review' || value === 'reviewing' || value === 'under-review') return 'review';
  if (value === 'accepted' || value === 'confirmed') return 'accepted';
  if (value === 'completed' || value === 'delivered') return 'completed';
  if (value === 'cancelled' || value === 'canceled' || value === 'rejected' || value === 'declined') {
    return 'cancelled';
  }
  return 'unknown';
}

export function statusMeta(status) {
  const tone = normalizeStatus(status);
  return { tone: STATUS_TONES[tone], key: STATUS_KEYS[tone] };
}
