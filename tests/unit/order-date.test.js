import assert from 'node:assert/strict';
import test from 'node:test';

import {
  earliestOrderDate,
  formatOrderDate,
  isValidOrderDate,
  toISODate,
} from '../../js/core/order-date.js';

const now = new Date(2026, 11, 15, 22, 30); // 15 Dec 2026, late evening, local time

test('a local date never slips a day, even late in the evening', () => {
  assert.equal(toISODate(now), '2026-12-15');
});

test('the earliest order day is tomorrow', () => {
  assert.equal(earliestOrderDate(now), '2026-12-16');
});

test('today and the past are refused, tomorrow and later are accepted', () => {
  assert.equal(isValidOrderDate('2026-12-15', now), false);
  assert.equal(isValidOrderDate('2026-12-16', now), true);
  assert.equal(isValidOrderDate('2027-01-05', now), true);
});

test('a date that does not exist is refused', () => {
  assert.equal(isValidOrderDate('2026-02-30', now), false);
  assert.equal(isValidOrderDate('not-a-date', now), false);
  assert.equal(isValidOrderDate('2026-1-5', now), false);
});

test('the date reads as a day, in both languages', () => {
  assert.equal(formatOrderDate('2026-12-17', 'ar'), 'الخميس 17 ديسمبر');
  assert.equal(formatOrderDate('2026-12-17', 'en'), 'Thursday 17 December');
  assert.equal(formatOrderDate('nope', 'ar'), '');
});
