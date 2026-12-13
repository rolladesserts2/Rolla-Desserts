/**
 * ROLLA DESSERTS — the "جديد" badge.
 *
 * The badge is the owner's call, not a date: the product dialog has a جديد
 * switch, and a card or product window shows the badge only while that switch
 * is on. Nothing is derived from when the document was created, because a
 * product that is new to the site is not necessarily new to the shop.
 */

export function isNewProduct(product) {
  return Boolean(product && product.isNew === true);
}

export function newBadgeLabel(lang) {
  return lang === 'ar' ? 'جديد' : 'New';
}
