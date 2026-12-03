import assert from 'node:assert/strict';
import test from 'node:test';

import { ACTIVITY_TYPES, filterActivityEntries } from '../../admin/js/modules/activity-utils.js';

const entries = [
  { type: 'product.created', id: 'a' },
  { type: 'order.statusChanged', id: 'b' },
  { type: 'product.deleted', id: 'c' },
];

test('activity filter selects one exact action type and preserves entry order', () => {
  assert.deepEqual(filterActivityEntries(entries, 'product.deleted'), [entries[2]]);
  assert.deepEqual(filterActivityEntries(entries).map((entry) => entry.id), ['a', 'b', 'c']);
});

test('activity filters cover implemented product, order, settings, gallery, review, and offer events uniquely', () => {
  const values = ACTIVITY_TYPES.map((entry) => entry.value);
  assert.equal(new Set(values).size, values.length);
  for (const required of [
    'product.created',
    'product.edited',
    'product.deleted',
    'order.statusChanged',
    'settings.saved',
    'gallery.created',
    'gallery.edited',
    'gallery.visibilityChanged',
    'gallery.reordered',
    'gallery.deleted',
    'admin.added',
    'admin.updated',
    'admin.removed',
    'review.approved',
    'review.rejected',
    'offer.created',
    'offer.edited',
    'offer.enabled',
    'offer.disabled',
    'offer.deleted',
  ]) {
    assert.ok(values.includes(required));
  }
});
