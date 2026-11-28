import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterOrders,
  newOrdersCount,
  orderReference,
  statusId,
} from '../../admin/js/modules/order-utils.js';

const now = new Date(2026, 10, 28, 12).getTime();
const orders = [
  {
    id: 'abc123456789',
    reference: 'RD-NEW',
    status: 'pending',
    createdAt: new Date(2026, 10, 28, 8),
    customer: { fullName: 'Nadia Ali', phone: '0100 111 2222' },
  },
  {
    id: 'second-order',
    reference: 'RD-OLD',
    status: 'confirmed',
    createdAt: new Date(2026, 10, 22, 8),
    customer: { fullName: 'Omar Hassan', phone: '0100 333 4444' },
  },
  {
    id: 'third-order',
    status: 'delivered',
    createdAt: new Date(2026, 10, 20, 8),
    customer: { fullName: 'Nadia Saleh', phone: '0100 555 6666' },
  },
];

test('normalizes persisted and legacy order statuses for the workflow', () => {
  assert.equal(statusId('pending'), 'new');
  assert.equal(statusId('accepted'), 'confirmed');
  assert.equal(statusId('completed'), 'delivered');
  assert.equal(statusId('out-for-delivery'), 'out-for-delivery');
  assert.equal(statusId('unknown-value'), 'unknown');
});

test('filters by status, local today, last seven days, and searchable order/customer fields', () => {
  assert.deepEqual(filterOrders(orders, { status: 'new', now }).map((order) => order.id), [
    'abc123456789',
  ]);
  assert.deepEqual(filterOrders(orders, { date: 'today', now }).map((order) => order.id), [
    'abc123456789',
  ]);
  assert.deepEqual(filterOrders(orders, { date: '7', now }).map((order) => order.id), [
    'abc123456789',
    'second-order',
  ]);
  assert.equal(filterOrders(orders, { search: '0100 333', now })[0].id, 'second-order');
  assert.equal(filterOrders(orders, { search: 'RD-OLD', now })[0].id, 'second-order');
  assert.equal(filterOrders(orders, { search: 'NADIA', now }).length, 2);
});

test('counts new orders and falls back to a stable order number', () => {
  assert.equal(newOrdersCount(orders), 1);
  assert.equal(orderReference({ id: 'abc123456789' }), '#ABC12345');
});
