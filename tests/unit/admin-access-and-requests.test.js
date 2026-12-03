import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canAccessModule,
  findUserByEmail,
  hasPermission,
  normalizePermissions,
  pendingOrders,
} from '../../admin/js/modules/admins-utils.js';
import { hasOwnerAccessClaim } from '../../js/core/admin-access.js';

test('permission checks require an active account and its assigned permission', () => {
  const permissions = normalizePermissions({ orders: true, messages: 1, unknown: true });
  assert.equal(permissions.orders, true);
  assert.equal(permissions.messages, false);
  assert.equal(Object.hasOwn(permissions, 'unknown'), false);

  assert.equal(hasPermission({ role: 'admin', active: true, permissions }, 'orders'), true);
  assert.equal(hasPermission({ role: 'admin', active: true, permissions }, 'products'), false);
  assert.equal(hasPermission({ role: 'admin', active: false, permissions }, 'orders'), false);
  assert.equal(hasPermission({ role: 'owner', active: true }, 'customers'), true);
});

test('module access maps sidebar modules to permissions and keeps management owner-only', () => {
  const access = { role: 'admin', active: true, permissions: { orders: true, customers: true } };
  assert.equal(canAccessModule(access, 'overview'), true);
  assert.equal(canAccessModule(access, 'order-requests'), true);
  assert.equal(canAccessModule(access, 'customers'), true);
  assert.equal(canAccessModule(access, 'products'), false);
  assert.equal(canAccessModule(access, 'admins'), false);
  assert.equal(canAccessModule(access, 'activity'), false);
  assert.equal(canAccessModule(access, 'bot-chat'), false);
  assert.equal(canAccessModule({ ...access, active: false }, 'bot-chat'), false);
  assert.equal(canAccessModule({ ...access, role: 'owner' }, 'admins'), true);
  assert.equal(canAccessModule({ role: 'owner', active: true }, 'bot-chat'), true);
});

test('owner custom claims grant owner access without an adminUsers document', () => {
  assert.equal(hasOwnerAccessClaim({ owner: true }), true);
  assert.equal(hasOwnerAccessClaim({ admin: true }), true);
  assert.equal(hasOwnerAccessClaim({ owner: false, admin: false }), false);
  assert.equal(hasOwnerAccessClaim(null), false);
});

test('pending requests include only pending orders, newest first', () => {
  const orders = [
    { id: 'old', status: 'pending', createdAt: new Date('2026-01-01T10:00:00Z') },
    { id: 'confirmed', status: 'confirmed', createdAt: new Date('2026-01-03T10:00:00Z') },
    { id: 'new', status: 'pending', createdAt: { seconds: 1790000000 } },
    { id: 'cancelled', status: 'cancelled', createdAt: new Date('2026-01-04T10:00:00Z') },
  ];
  assert.deepEqual(pendingOrders(orders).map((order) => order.id), ['new', 'old']);
});

test('email lookup matches case-insensitively and ignores profiles without an email', () => {
  const users = [
    { id: 'missing', fullName: 'No Email' },
    { id: 'staff-1', email: 'Staff@Example.com' },
  ];
  assert.equal(findUserByEmail(users, ' staff@example.COM ').id, 'staff-1');
  assert.equal(findUserByEmail(users, 'unknown@example.com'), null);
  assert.equal(findUserByEmail(users, ''), null);
});
