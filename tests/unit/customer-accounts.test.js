import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  accountUsername,
  buildCustomerRows,
  filterCustomers,
  sortCustomers,
} from '../../admin/js/modules/customer-utils.js';

const accounts = [
  { id: 'u1', username: 'ahmed', fullName: 'Ahmed Adel', phone: '01555653466', email: 'ahmed@users.rolla-desserts.app', createdAt: { seconds: 1700000000 } },
  { id: 'u2', fullName: 'Heba', phone: '01000000002', email: 'heba@users.rolla-desserts.app', createdAt: { seconds: 1700100000 } },
  { id: 'u3', fullName: '', email: 'insttestamxoplc5o@users.rolla-desserts.app' },
];

const orders = [
  { id: 'o1', userId: 'u1', status: 'delivered', total: 100, createdAt: { seconds: 1700200000 }, customer: { phone: '01555653466', fullName: 'Ahmed Adel' } },
  { id: 'o2', userId: 'u1', status: 'pending', total: 50, createdAt: { seconds: 1700300000 }, customer: { phone: '01555653466' } },
  { id: 'o3', userId: null, status: 'pending', total: 30, createdAt: { seconds: 1700400000 }, customer: { phone: '01000000002', fullName: 'Heba' } },
];

test('the username is stored, or derived from the internal address', () => {
  assert.equal(accountUsername({ username: 'Ahmed' }), 'ahmed');
  assert.equal(accountUsername({ email: 'heba@users.rolla-desserts.app' }), 'heba');
  assert.equal(accountUsername({ email: 'not-an-address' }), '');
  assert.equal(accountUsername({}), '');
});

test('every account is a customer, ordered or not', () => {
  const rows = buildCustomerRows(accounts, orders);
  assert.equal(rows.length, 3, 'one row per account, not per order');
  const heba = rows.find((row) => row.accountId === 'u2');
  assert.equal(heba.username, 'heba');
  assert.equal(heba.orderCount, 1, 'the phone-typed order finds the account through its phone');
  assert.equal(heba.hasOrdered, true);
  const neverOrdered = rows.find((row) => row.accountId === 'u3');
  assert.equal(neverOrdered.orderCount, 0);
  assert.equal(neverOrdered.hasOrdered, false);
  assert.equal(neverOrdered.username, 'insttestamxoplc5o');
});

test('orders join their account by id, and the totals ignore cancelled ones', () => {
  const rows = buildCustomerRows(
    accounts,
    [...orders, { id: 'o4', userId: 'u1', status: 'cancelled', total: 999, createdAt: { seconds: 1700500000 } }],
  );
  const ahmed = rows.find((row) => row.accountId === 'u1');
  assert.equal(ahmed.orderCount, 3);
  assert.equal(ahmed.totalSpent, 150);
  assert.equal(ahmed.lastOrderMillis, 1700500000 * 1000);
});

test('the second view keeps only the accounts that ordered', () => {
  const rows = buildCustomerRows(accounts, orders);
  const all = filterCustomers(rows, { view: 'all' });
  const ordering = filterCustomers(rows, { view: 'ordering' });
  assert.equal(all.length, 3);
  assert.deepEqual(ordering.map((row) => row.accountId).sort(), ['u1', 'u2']);
});

test('search finds a customer by username as well as name and phone', () => {
  const rows = buildCustomerRows(accounts, orders);
  assert.deepEqual(filterCustomers(rows, { search: 'heba' }).map((row) => row.accountId), ['u2']);
  assert.deepEqual(filterCustomers(rows, { search: 'insttest' }).map((row) => row.accountId), ['u3']);
});

test('accounts with no orders sort by signup instead of dropping to the bottom as zeros', () => {
  const rows = buildCustomerRows(accounts, orders);
  const sorted = sortCustomers(rows, 'last-order').map((row) => row.accountId);
  assert.equal(sorted[0], 'u2', 'the most recent order (the phone order) comes first');
  assert.equal(sorted[sorted.length - 1], 'u3', 'no orders, no signup date, so last');
});

test('admins are added by username, and removing an admin only removes the role', () => {
  const source = readFileSync(resolve('admin/js/modules/admins.js'), 'utf8');
  assert.match(source, /name="username"/);
  assert.match(source, /where\('username', '==', username\)/);
  assert.match(source, /users\.rolla-desserts\.app/);
  assert.doesNotMatch(source, /name="email"/, 'the owner types a username, not an email');
  assert.match(source, /deleteDoc\(doc\(db, 'adminUsers', admin\.id\)\)/, 'only the admin document goes');
  assert.doesNotMatch(source, /deleteDoc\(doc\(db, 'users'/, 'the customer account is never deleted');
  /* Changed on purpose: another owner can be demoted from the dashboard now,
     and only the signed-in owner's own row is protected. */
  assert.match(source, /if \(admin\.id === actorId\)/, 'only the signed-in owner is protected');
  assert.doesNotMatch(source, /admin\.role === 'owner' \|\| admin\.id === actorId/);
});
