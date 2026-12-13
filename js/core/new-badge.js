/**
 * ROLLA DESSERTS — the "جديد" badge.
 *
 * A product counts as new for a week after it was added. The date is the
 * createdAt the dashboard already stamps on every product, so nothing new is
 * stored and no rule changes.
 */

export const NEW_PRODUCT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_SLACK_MS = 60 * 60 * 1000;

/** A Firestore Timestamp, a Date or an ISO string, as milliseconds. */
export function addedAtMillis(product) {
  const value = product?.createdAt ?? product?.addedAt ?? null;
  if (!value) return 0;
  if (typeof value.toDate === 'function') {
    try {
      return value.toDate().getTime();
    } catch {
      return 0;
    }
  }
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isNewProduct(product, now = new Date()) {
  const added = addedAtMillis(product);
  if (!added) return false;
  const age = now.getTime() - added;
  return age <= NEW_PRODUCT_DAYS * DAY_MS && age >= -CLOCK_SLACK_MS;
}

export function newBadgeLabel(lang) {
  return lang === 'ar' ? 'جديد' : 'New';
}
