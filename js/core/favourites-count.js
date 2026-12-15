/**
 * ROLLA DESSERTS — the number under the heart in the product dialog.
 *
 * The number counts accounts only. It is shown compact, the way social apps
 * show a heart with its count underneath: 51, 1.2K, ١٢ ألف. There is no
 * sentence, and a count of zero shows nothing at all.
 */

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);
}

function oneDecimal(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function normaliseFavouriteCount(value) {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

/** 999 -> 999, 1200 -> 1.2K, 51000 -> 51K, 1200000 -> 1.2M */
export function compactCount(count) {
  const value = normaliseFavouriteCount(count);
  if (value < 1000) return String(value);
  if (value < 1000000) return `${oneDecimal(value / 1000)}K`;
  return `${oneDecimal(value / 1000000)}M`;
}

/** The number as it is drawn under the heart, or '' when there is nothing to draw. */
export function favouriteCountText(count, lang = 'ar') {
  const value = normaliseFavouriteCount(count);
  if (value === 0) return '';
  if (lang === 'ar') {
    if (value < 1000) return toArabicDigits(value);
    if (value < 1000000) return `${toArabicDigits(oneDecimal(value / 1000))} ألف`;
    return `${toArabicDigits(oneDecimal(value / 1000000))} مليون`;
  }
  return compactCount(value);
}
