export const ORDER_STATUSES = Object.freeze([
  { value: 'pending', key: 'admin.orderStatusNew', id: 'new' },
  { value: 'confirmed', key: 'admin.orderStatusConfirmed', id: 'confirmed' },
  { value: 'preparing', key: 'admin.orderStatusPreparing', id: 'preparing' },
  { value: 'out-for-delivery', key: 'admin.orderStatusOutForDelivery', id: 'out-for-delivery' },
  { value: 'delivered', key: 'admin.orderStatusDelivered', id: 'delivered' },
  { value: 'cancelled', key: 'admin.orderStatusCancelled', id: 'cancelled' },
]);

export function statusId(status) {
  const value = String(status || '').trim().toLowerCase();
  if (value === 'pending' || value === 'new') return 'new';
  if (value === 'accepted' || value === 'confirmed') return 'confirmed';
  if (value === 'preparing' || value === 'ready') return 'preparing';
  if (value === 'out-for-delivery' || value === 'out_for_delivery') return 'out-for-delivery';
  if (value === 'completed' || value === 'delivered') return 'delivered';
  if (value === 'cancelled' || value === 'canceled' || value === 'rejected') return 'cancelled';
  return 'unknown';
}

export function orderReference(order) {
  const number = Number(order?.orderNumber);
  if (Number.isFinite(number) && number >= 1) return `#${Math.floor(number)}`;
  return String(order?.reference || `#${String(order?.id || '').slice(0, 8).toUpperCase()}`);
}

/**
 * A new order reference, in the same shape the storefront writes:
 * RD-<UTC yyyymmddhhmmss>-<4 random>. It is what the customer is told on
 * WhatsApp, and the short number sits next to it.
 */
export function newOrderReference(now = Date.now(), random = Math.random) {
  const stamp = new Date(now).toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const suffix = Math.floor(Math.max(0, Math.min(0.999999, Number(random) || 0)) * 36 ** 4)
    .toString(36)
    .toUpperCase()
    .padStart(4, '0')
    .slice(-4);
  return `RD-${stamp}-${suffix}`;
}

export function customerName(order) {
  return String(order?.customer?.fullName || '').trim();
}

export function newOrdersCount(orders) {
  return orders.filter((order) => statusId(order.status) === 'new').length;
}

function createdMillis(order) {
  const value = order?.createdAt;
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function filterOrders(orders, { status = 'all', date = 'all', search = '', now = Date.now() } = {}) {
  const needle = String(search).trim().toLocaleLowerCase();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const dateStart =
    date === 'today'
      ? today.getTime()
      : date === '7'
        ? now - 7 * 24 * 60 * 60 * 1000
        : 0;

  return orders.filter((order) => {
    if (status !== 'all' && statusId(order.status) !== status) return false;
    const created = createdMillis(order);
    if (date !== 'all' && (!created || created < dateStart)) return false;
    if (!needle) return true;
    return [
      orderReference(order),
      order.id,
      customerName(order),
      order?.customer?.phone,
    ].some((value) => String(value || '').toLocaleLowerCase().includes(needle));
  });
}
