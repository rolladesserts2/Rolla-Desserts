export const ADMIN_PERMISSIONS = Object.freeze([
  'orders',
  'products',
  'messages',
  'reviews',
  'gallery',
  'offers',
  'settings',
  'customers',
  'personal-data',
]);

const MODULE_PERMISSIONS = Object.freeze({
  products: 'products',
  categories: 'products',
  orders: 'orders',
  'order-entry': 'orders',
  'order-requests': 'orders',
  customers: 'customers',
  messages: 'messages',
  reviews: 'reviews',
  offers: 'offers',
  gallery: 'gallery',
  settings: 'settings',
});

export function normalizePermissions(value = {}) {
  const permissions = value && typeof value === 'object' ? value : {};
  return Object.fromEntries(ADMIN_PERMISSIONS.map((permission) => [permission, permissions[permission] === true]));
}

export function hasPermission(access, permission) {
  if (!access?.active) return false;
  if (access.role === 'owner') return true;
  return access.role === 'admin' && ADMIN_PERMISSIONS.includes(permission) && access.permissions?.[permission] === true;
}

export function canAccessModule(access, moduleId) {
  if (!access?.active) return false;
  if (moduleId === 'overview') return true;
  if (moduleId === 'admins' || moduleId === 'activity') return access.role === 'owner';
  if (moduleId === 'bot-chat') return access.role === 'owner';
  const permission = MODULE_PERMISSIONS[moduleId];
  return permission ? hasPermission(access, permission) : false;
}

export function pendingOrders(orders = []) {
  return orders
    .filter((order) => String(order?.status || '').toLowerCase() === 'pending')
    .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
}

function timestampMillis(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function findUserByEmail(users = [], email = '') {
  const wanted = String(email).trim().toLowerCase();
  if (!wanted) return null;
  return users.find((user) => String(user?.email || '').trim().toLowerCase() === wanted) || null;
}
