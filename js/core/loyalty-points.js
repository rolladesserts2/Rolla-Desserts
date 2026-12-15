/**
 * ROLLA DESSERTS — loyalty points.
 *
 * The numbers are Ahmed's, approved on Dec 15 and recorded in
 * docs/loyalty-points.md: one point for every 10 EGP actually paid, 100 points
 * worth 50 EGP off the next order, credited only when an order is delivered.
 *
 * Nothing here writes anything. The balance is read from the customer's own
 * delivered orders, and the reward is still applied by the owner as a coupon he
 * controls.
 */

export const EGP_PER_POINT = 10;
export const POINTS_PER_REWARD = 100;
export const REWARD_EGP = 50;

/** The money the customer actually paid on orders that were delivered. */
export function deliveredTotal(orders) {
  if (!Array.isArray(orders)) return 0;
  return orders.reduce((sum, order) => {
    if (!order || String(order.status || '') !== 'delivered') return sum;
    const total = Number(order.total);
    return Number.isFinite(total) && total > 0 ? sum + total : sum;
  }, 0);
}

/** One point per full 10 EGP paid on delivered orders. */
export function pointsEarned(orders) {
  return Math.floor(deliveredTotal(orders) / EGP_PER_POINT);
}

/** The rule in the owner's own words, so the customer and his father read the same sentence. */
export function pointsRuleLine(lang = 'ar') {
  return lang === 'ar'
    ? 'كل ١٠ ج.م بتعمل نقطة، و١٠٠ نقطة = ٥٠ ج.م خصم على طلبك الجاي. النقط بتتحسب لما الطلب يبقى اتسلّم.'
    : 'Every 10 EGP earns one point, and 100 points = 50 EGP off your next order. Points are counted when an order is delivered.';
}

/**
 * What the profile shows. A balance that could not be read is never shown as
 * zero: zero is a claim, and an unreadable balance is not a zero.
 */
export function pointsBalance({ orders, lang = 'ar', available = true } = {}) {
  const points = available ? pointsEarned(orders) : 0;
  const label = !available
    ? (lang === 'ar' ? 'الرصيد مش متاح دلوقتي' : 'The balance is unavailable right now')
    : (lang === 'ar' ? `${points} نقطة` : `${points} ${points === 1 ? 'point' : 'points'}`);
  return { points, label, rule: pointsRuleLine(lang), available: Boolean(available) };
}
