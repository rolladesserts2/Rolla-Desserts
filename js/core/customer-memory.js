/**
 * ROLLA DESSERTS — what a returning customer should not have to retype.
 *
 * Two small records live on the customer's own device: the delivery details of
 * the last order, and the items of that order so it can be placed again in one
 * tap. Everything here is pure logic over a storage object (`localStorage` in
 * the browser), so it can be exercised with Node's test runner. Nothing is sent
 * anywhere.
 */

export const CUSTOMER_KEY = 'rolla.customer';
export const LAST_ORDER_KEY = 'rolla.lastOrder';
export const ORDER_HISTORY_KEY = 'rolla.orderHistory.v1';
export const ORDER_HISTORY_LIMIT = 20;

const DETAIL_FIELDS = ['fullName', 'phone', 'address', 'landmark'];

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function targetFor(storage) {
  return storage === undefined ? defaultStorage() : storage;
}

function text(value) {
  return String(value == null ? '' : value).trim();
}

function readJson(key, storage) {
  const target = targetFor(storage);
  if (!target || typeof target.getItem !== 'function') return null;
  try {
    const raw = target.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeJson(key, value, storage) {
  const target = targetFor(storage);
  if (!target || typeof target.setItem !== 'function') return false;
  try {
    target.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key, storage) {
  const target = targetFor(storage);
  if (!target || typeof target.removeItem !== 'function') return false;
  try {
    target.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function normalizeCustomerDetails(details) {
  const source = details && typeof details === 'object' ? details : {};
  const normalized = {};
  for (const field of DETAIL_FIELDS) normalized[field] = text(source[field]);
  return normalized;
}

/** The order form requires a name, a phone and an address. */
export function isCompleteCustomerDetails(details) {
  const normalized = normalizeCustomerDetails(details);
  return Boolean(normalized.fullName && normalized.phone && normalized.address);
}

export function saveCustomerDetails(details, storage) {
  const normalized = normalizeCustomerDetails(details);
  if (!isCompleteCustomerDetails(normalized)) return false;
  return writeJson(CUSTOMER_KEY, normalized, storage);
}

export function readCustomerDetails(storage) {
  const stored = readJson(CUSTOMER_KEY, storage);
  if (!stored) return null;
  const normalized = normalizeCustomerDetails(stored);
  return isCompleteCustomerDetails(normalized) ? normalized : null;
}

export function clearCustomerDetails(storage) {
  return removeKey(CUSTOMER_KEY, storage);
}

function normalizeSavedItem(item) {
  const productId = text(item?.productId || item?.id);
  if (!productId) return null;
  return {
    productId,
    nameEn: text(item?.nameEn || item?.name?.en || item?.name) || productId,
    nameAr: text(item?.nameAr || item?.name?.ar || item?.name) || productId,
    price: Math.max(0, Number(item?.price) || 0),
    image: text(item?.image) || null,
    quantity: Math.min(99, Math.max(1, Math.floor(Number(item?.quantity) || 1))),
  };
}

function normalizeOrder(order) {
  const items = (Array.isArray(order?.items) ? order.items : [])
    .map(normalizeSavedItem)
    .filter(Boolean);
  if (!items.length) return null;
  return {
    reference: text(order?.reference),
    at: text(order?.at),
    total: Math.max(0, Number(order?.total) || 0),
    currency: text(order?.currency) || 'EGP',
    items,
  };
}

export function saveLastOrder(order, storage) {
  const normalized = normalizeOrder({ at: new Date().toISOString(), ...order });
  if (!normalized) return false;
  return writeJson(LAST_ORDER_KEY, normalized, storage);
}

export function readLastOrder(storage) {
  const stored = readJson(LAST_ORDER_KEY, storage);
  return stored ? normalizeOrder(stored) : null;
}

/**
 * Every order this browser placed, newest first. It lives on the device only:
 * the deployed rules let staff read orders, not the customer who placed one,
 * so this is the honest way to give a customer their own list.
 */
export function readOrderHistory(storage) {
  const stored = readJson(ORDER_HISTORY_KEY, storage);
  const list = Array.isArray(stored) ? stored : Array.isArray(stored?.orders) ? stored.orders : [];
  return list.map(normalizeOrder).filter(Boolean).slice(0, ORDER_HISTORY_LIMIT);
}

export function saveOrderToHistory(order, storage) {
  const normalized = normalizeOrder({ at: new Date().toISOString(), ...order });
  if (!normalized) return false;
  const reference = text(normalized.reference);
  const rest = readOrderHistory(storage).filter(
    (entry) => !reference || text(entry.reference) !== reference,
  );
  return writeJson(ORDER_HISTORY_KEY, [normalized, ...rest].slice(0, ORDER_HISTORY_LIMIT), storage);
}

export function clearOrderHistory(storage) {
  return removeKey(ORDER_HISTORY_KEY, storage);
}

export function clearLastOrder(storage) {
  return removeKey(LAST_ORDER_KEY, storage);
}

/**
 * Turn a saved order back into cart items.
 *
 * When the live catalog has loaded it wins on price, name and photo, so a
 * reorder never brings back an old price. Products that were removed or went
 * out of stock are counted as unavailable instead of being added.
 */
export function reorderLines(lastOrder, catalogDishes) {
  const catalog = new Map();
  for (const dish of Array.isArray(catalogDishes) ? catalogDishes : []) {
    const id = text(dish?.id);
    if (id) catalog.set(id, dish);
  }
  const checkCatalog = catalog.size > 0;
  const items = [];
  let unavailable = 0;

  for (const saved of normalizeOrder(lastOrder)?.items || []) {
    const dish = checkCatalog ? catalog.get(saved.productId) : null;
    if (checkCatalog && (!dish || dish.available === false)) {
      unavailable += 1;
      continue;
    }
    const livePrice = Number(dish?.price);
    items.push({
      id: saved.productId,
      name: {
        en: text(dish?.name?.en) || saved.nameEn,
        ar: text(dish?.name?.ar) || saved.nameAr,
      },
      price: Number.isFinite(livePrice) && livePrice >= 0 ? livePrice : saved.price,
      image: text(dish?.img || dish?.image) || saved.image,
      category: text(dish?.category),
      quantity: saved.quantity,
    });
  }

  return { items, unavailable };
}
