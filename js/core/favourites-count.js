/**
 * ROLLA DESSERTS — the "saved by" line in the product dialog.
 *
 * The number counts accounts only. A guest's heart stays on their device, so a
 * guest is told that plainly instead of being shown a number that will not move.
 */

export function normaliseFavouriteCount(value) {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

export function favouriteCountLabel(count, lang = 'ar', { signedIn = false } = {}) {
  const n = normaliseFavouriteCount(count);
  if (!signedIn) {
    return lang === 'ar'
      ? 'محفوظ على جهازك — العدد بيعَدّ الحسابات بس'
      : 'Saved on your device — the number counts accounts only';
  }
  if (n === 0) return '';
  if (lang === 'ar') return `محفوظ عند ${n} من العملاء`;
  return n === 1 ? 'Saved by 1 customer' : `Saved by ${n} customers`;
}
