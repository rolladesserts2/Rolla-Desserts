/**
 * ROLLA DESSERTS — bestsellers.
 *
 * The dashboard reads the orders it already loads, counts how many of each
 * product were ordered, and writes only the summary (product id, quantity,
 * rank) into the public store settings document. The site then badges the top
 * three cards. Nothing here needs a new Firestore rule, and no customer data
 * is published: only product ids and counts.
 */

export const BESTSELLER_LIMITS = Object.freeze({ max: 12, badgeTop: 3 });

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toDate === 'function') {
    try {
      return value.toDate().getTime();
    } catch {
      return 0;
    }
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeBestsellers(list) {
  return (Array.isArray(list) ? list : [])
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const productId = String(raw.productId || raw.id || '').trim();
      if (!productId) return null;
      const quantity = Number(raw.quantity);
      return { productId, quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 0 };
    })
    .filter(Boolean)
    .sort((a, b) => b.quantity - a.quantity || a.productId.localeCompare(b.productId))
    .slice(0, BESTSELLER_LIMITS.max)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

/** Counts the quantity of each product across the orders that still count. */
export function rankBestsellers(orders, options = {}) {
  const since = options.since ? toMillis(options.since) : 0;
  const skip = new Set(['cancelled', 'canceled', 'ملغي', 'rejected']);
  const counts = new Map();
  for (const order of Array.isArray(orders) ? orders : []) {
    if (!order || skip.has(String(order.status || '').toLowerCase())) continue;
    if (since && toMillis(order.createdAt) < since) continue;
    for (const item of Array.isArray(order.items) ? order.items : []) {
      const productId = String(item?.id || item?.productId || '').trim();
      if (!productId) continue;
      const quantity = Number(item?.quantity ?? item?.qty ?? 1);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      counts.set(productId, (counts.get(productId) || 0) + quantity);
    }
  }
  return normalizeBestsellers([...counts.entries()].map(([productId, quantity]) => ({ productId, quantity })));
}

/** productId -> rank, for the products the site should badge. */
export function bestsellerRanks(list) {
  const ranks = new Map();
  for (const entry of normalizeBestsellers(list)) {
    if (entry.rank <= BESTSELLER_LIMITS.badgeTop) ranks.set(entry.productId, entry.rank);
  }
  return ranks;
}

/** True when two summaries say the same thing, so nothing needs writing. */
export function sameBestsellers(left, right) {
  const key = (list) => normalizeBestsellers(list).map((entry) => `${entry.productId}:${entry.quantity}`).join('|');
  return key(left) === key(right);
}
