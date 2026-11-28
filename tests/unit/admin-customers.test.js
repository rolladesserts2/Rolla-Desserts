import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildCustomers,
  customerOrderTotal,
  customerSummary,
  egyptPhoneNumber,
  filterCustomers,
  normalizePhone,
  sortCustomers,
} from '../../admin/js/modules/customer-utils.js';

const now = new Date(2026, 10, 28, 12).getTime();

const orders = [
  {
    id: 'a',
    status: 'completed',
    createdAt: new Date(2026, 10, 28, 10),
    total: 250,
    customer: { fullName: 'Nadia Ali', phone: '0100 111 2222', address: 'Nasr City', location: { lat: 30, lng: 31, accuracy: 10 } },
  },
  {
    id: 'b',
    status: 'cancelled',
    createdAt: new Date(2026, 10, 22, 10),
    total: 100,
    customer: { fullName: 'Nadia Ali', phone: '+20 100-111-2222', address: 'Heliopolis' },
  },
  {
    id: 'c',
    status: 'delivered',
    createdAt: new Date(2026, 10, 27, 10),
    total: 300,
    userId: 'user-2',
    customer: { fullName: 'Omar Hassan' },
  },
  {
    id: 'd',
    status: 'pending',
    createdAt: new Date(2026, 10, 1, 10),
    subtotal: 120,
    userId: 'user-2',
    customer: { fullName: 'Omar Hassan' },
  },
  {
    id: 'e',
    status: 'delivered',
    createdAt: new Date(2026, 9, 15, 10),
    items: [{ price: 40, quantity: 2 }],
    customer: { fullName: 'Mona' },
  },
];

test('normalizes Egyptian phone variants into the same customer identity', () => {
  assert.equal(normalizePhone('0100 111 2222'), '201001112222');
  assert.equal(normalizePhone('+20 100-111-2222'), '201001112222');
  assert.equal(egyptPhoneNumber('0100 111 2222'), '+201001112222');
  assert.equal(buildCustomers(orders).find((customer) => customer.key.startsWith('phone:')).orderCount, 2);
});

test('groups phone-less orders by user ID and then normalized name', () => {
  const customers = buildCustomers(orders);
  assert.equal(customers.find((customer) => customer.key === 'user:user-2').orderCount, 2);
  assert.equal(customers.find((customer) => customer.key === 'name:mona').orderCount, 1);
});

test('excludes cancelled orders from spend and average order value but retains order count', () => {
  const customers = buildCustomers(orders);
  const nadia = customers.find((customer) => customer.name === 'Nadia Ali');
  assert.equal(nadia.orderCount, 2);
  assert.equal(nadia.totalSpent, 250);
  assert.equal(customerSummary(customers).averageOrderValue, 750 / 4);
  assert.equal(customerOrderTotal({ items: [{ price: 25, quantity: 2 }] }), 50);
});

test('filters by name, phone, current week, and returning-customer count', () => {
  const customers = buildCustomers(orders);
  assert.deepEqual(filterCustomers(customers, { search: '100 111' }).map((customer) => customer.name), ['Nadia Ali']);
  assert.deepEqual(filterCustomers(customers, { filter: 'new-week', now }).map((customer) => customer.name), [
    'Nadia Ali',
    'Omar Hassan',
  ]);
  assert.deepEqual(filterCustomers(customers, { filter: 'returning', now }).map((customer) => customer.name), [
    'Nadia Ali',
    'Omar Hassan',
  ]);
});

test('sorts by most recent order, total spent, or order count', () => {
  const customers = buildCustomers(orders);
  assert.equal(sortCustomers(customers)[0].name, 'Nadia Ali');
  assert.equal(sortCustomers(customers, 'total-spent')[0].name, 'Omar Hassan');
  assert.equal(sortCustomers(customers, 'order-count')[0].name, 'Nadia Ali');
});

test('retains the latest delivery address and GPS presence across orders', () => {
  const nadia = buildCustomers(orders).find((customer) => customer.name === 'Nadia Ali');
  assert.equal(nadia.lastDeliveryAddress, 'Nasr City');
  assert.equal(nadia.hasLocation, true);
  assert.deepEqual(nadia.lastLocation, { lat: 30, lng: 31, accuracy: 10 });
});
