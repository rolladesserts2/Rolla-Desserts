import { normalizeLocation } from '../../../js/store/location.js';

const CANCELLED_STATUSES = new Set(['cancelled', 'canceled', 'rejected', 'declined']);

export function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('1')) return `20${digits}`;
  return digits;
}

export function egyptPhoneNumber(value) {
  const digits = normalizePhone(value);
  return digits ? `+${digits}` : '';
}

function orderTotal(order) {
  const total = Number(order?.total);
  if (Number.isFinite(total)) return total;
  const subtotal = Number(order?.subtotal);
  if (Number.isFinite(subtotal)) return subtotal;
  return (Array.isArray(order?.items) ? order.items : []).reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );
}

function isCancelled(order) {
  return CANCELLED_STATUSES.has(String(order?.status || '').trim().toLowerCase());
}

function identityFor(order) {
  const phone = normalizePhone(order?.customer?.phone);
  if (phone) return `phone:${phone}`;

  const userId = String(order?.userId || order?.uid || '').trim();
  if (userId) return `user:${userId}`;

  const name = String(order?.customer?.fullName || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  return name ? `name:${name}` : `order:${String(order?.id || '')}`;
}

function addressOf(order) {
  const customer = order?.customer && typeof order.customer === 'object' ? order.customer : {};
  return [customer.address, customer.landmark]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .join(', ');
}

export function buildCustomers(orders) {
  const grouped = new Map();
  for (const order of orders) {
    const key = identityFor(order);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(order);
  }

  return [...grouped.entries()].map(([key, customerOrders]) => {
    const sortedOrders = [...customerOrders].sort(
      (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt),
    );
    const namedOrder = sortedOrders.find((order) => String(order?.customer?.fullName || '').trim());
    const phoneOrder = sortedOrders.find((order) => String(order?.customer?.phone || '').trim());
    const addressOrder = sortedOrders.find((order) => addressOf(order));
    const locationOrder = sortedOrders.find((order) => normalizeLocation(order?.customer?.location));

    return {
      key,
      name: String(namedOrder?.customer?.fullName || '').trim(),
      phone: String(phoneOrder?.customer?.phone || '').trim(),
      normalizedPhone: normalizePhone(phoneOrder?.customer?.phone),
      orders: sortedOrders,
      orderCount: sortedOrders.length,
      totalSpent: sortedOrders.reduce(
        (sum, order) => sum + (isCancelled(order) ? 0 : orderTotal(order)),
        0,
      ),
      lastOrderAt: sortedOrders[0]?.createdAt || null,
      lastOrderMillis: toMillis(sortedOrders[0]?.createdAt),
      hasLocation: sortedOrders.some((order) => normalizeLocation(order?.customer?.location)),
      lastDeliveryAddress: addressOrder ? addressOf(addressOrder) : '',
      lastLocation: locationOrder ? normalizeLocation(locationOrder.customer.location) : null,
    };
  });
}

export function filterCustomers(customers, { search = '', filter = 'all', now = Date.now() } = {}) {
  const needle = String(search).trim().toLocaleLowerCase();
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));

  return customers.filter((customer) => {
    if (filter === 'new-week' && customer.lastOrderMillis < startOfWeek.getTime()) return false;
    if (filter === 'returning' && customer.orderCount < 2) return false;
    if (!needle) return true;
    return [customer.name, customer.phone, customer.normalizedPhone].some((value) =>
      String(value || '').toLocaleLowerCase().includes(needle),
    );
  });
}

export function sortCustomers(customers, sort = 'last-order') {
  const compareRecent = (a, b) => b.lastOrderMillis - a.lastOrderMillis;
  return [...customers].sort((a, b) => {
    if (sort === 'total-spent' && a.totalSpent !== b.totalSpent) {
      return b.totalSpent - a.totalSpent || compareRecent(a, b);
    }
    if (sort === 'order-count' && a.orderCount !== b.orderCount) {
      return b.orderCount - a.orderCount || compareRecent(a, b);
    }
    return compareRecent(a, b);
  });
}

export function customerSummary(customers) {
  let orderCount = 0;
  let revenue = 0;
  for (const customer of customers) {
    for (const order of customer.orders) {
      if (isCancelled(order)) continue;
      orderCount += 1;
      revenue += orderTotal(order);
    }
  }
  return {
    totalCustomers: customers.length,
    returningCustomers: customers.filter((customer) => customer.orderCount >= 2).length,
    averageOrderValue: orderCount ? revenue / orderCount : 0,
  };
}

export function customerOrderTotal(order) {
  return orderTotal(order);
}
