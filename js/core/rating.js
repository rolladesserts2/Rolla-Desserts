/**
 * ROLLA DESSERTS — the stars on a product.
 *
 * The owner sets a rating and a rating count per product in the dashboard, on
 * the same write path as the price, because customers cannot write ratings
 * under the deployed rules. A product with no rating shows no stars at all.
 */

export const MAX_STARS = 5;

function text(value) {
  return String(value == null ? '' : value).trim();
}

/** null when the product has no rating, so nothing is drawn. */
export function normalizeRating(product) {
  const rating = Number(product?.rating);
  if (!Number.isFinite(rating) || rating <= 0) return null;
  const count = Number(product?.ratingCount);
  return {
    rating: Math.min(MAX_STARS, Math.round(rating * 10) / 10),
    count: Number.isFinite(count) && count > 0 ? Math.round(count) : 0,
  };
}

/** Five slots: full, half or empty. */
export function starStates(rating) {
  const value = Math.max(0, Math.min(MAX_STARS, Number(rating) || 0));
  return Array.from({ length: MAX_STARS }, (_, index) => {
    const filled = value - index;
    if (filled >= 0.75) return 'full';
    if (filled >= 0.25) return 'half';
    return 'empty';
  });
}

export function ratingText(rating, count, lang = 'ar') {
  const value = Number(rating) || 0;
  const shown = value.toFixed(1);
  if (!count) return shown;
  return lang === 'ar' ? `${shown} (${count} تقييم)` : `${shown} (${count} reviews)`;
}

/** The label a screen reader hears instead of the stars. */
export function ratingLabel(product, lang = 'ar') {
  const normal = normalizeRating(product);
  if (!normal) return '';
  return lang === 'ar'
    ? `التقييم ${normal.rating} من ${MAX_STARS}`
    : `Rated ${normal.rating} out of ${MAX_STARS}`;
}

export function starsMarkup(product, lang = 'ar') {
  const normal = normalizeRating(product);
  if (!normal) return '';
  const stars = starStates(normal.rating)
    .map((state) => `<span class="star star--${state}" aria-hidden="true">${state === 'empty' ? '☆' : '★'}</span>`)
    .join('');
  return `<span class="product-stars" role="img" aria-label="${text(ratingLabel(product, lang))}">${stars}<span class="product-stars__count">${text(
    ratingText(normal.rating, normal.count, lang),
  )}</span></span>`;
}
