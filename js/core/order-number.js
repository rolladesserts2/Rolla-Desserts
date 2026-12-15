/**
 * ROLLA DESSERTS — the short order number the customer and the shop say out loud.
 *
 * #1, #2, #3. It is taken from a counter document inside a transaction, so two
 * orders placed at the same moment can never receive the same number. The long
 * reference stays on the document underneath for anything that already uses it.
 */

export function formatOrderNumber(order) {
  const number = Number(order?.orderNumber);
  if (Number.isFinite(number) && number >= 1) return `#${Math.floor(number)}`;
  return String(order?.reference || '');
}

/** The order number for display, or the long reference when an old order has none. */
export function displayReference(order) {
  const short = formatOrderNumber(order);
  return short || '—';
}
