import assert from 'node:assert/strict';
import test from 'node:test';

import { planImageSync } from '../../admin/js/data/product-image-plan.js';
import { MAX_PRODUCT_IMAGES } from '../../js/core/product-gallery.js';

test('a new gallery only creates documents', () => {
  const plan = planImageSync([], [
    { src: 'b.jpg', docId: null },
    { src: 'c.jpg', docId: null },
  ]);
  assert.deepEqual(plan.removals, []);
  assert.deepEqual(plan.writes, [
    { docId: null, src: 'b.jpg', order: 0, changed: true },
    { docId: null, src: 'c.jpg', order: 1, changed: true },
  ]);
});

test('unchanged photos are left alone and removed ones are deleted', () => {
  const existing = [
    { docId: 'img-b', src: 'b.jpg', order: 0 },
    { docId: 'img-c', src: 'c.jpg', order: 1 },
  ];
  const plan = planImageSync(existing, [
    { src: 'b.jpg', docId: 'img-b' },
    { src: 'c.jpg', docId: 'img-c' },
  ]);
  assert.deepEqual(plan.removals, []);
  assert.deepEqual(plan.writes, []);

  const dropped = planImageSync(existing, [{ src: 'c.jpg', docId: 'img-c' }]);
  assert.deepEqual(dropped.removals, ['img-b']);
  assert.deepEqual(dropped.writes, [{ docId: 'img-c', src: 'c.jpg', order: 0, changed: true }]);
});

test('reordering rewrites the order field of every moved photo', () => {
  const existing = [
    { docId: 'img-b', src: 'b.jpg', order: 0 },
    { docId: 'img-c', src: 'c.jpg', order: 1 },
  ];
  const plan = planImageSync(existing, [
    { src: 'c.jpg', docId: 'img-c' },
    { src: 'b.jpg', docId: 'img-b' },
  ]);
  assert.deepEqual(plan.removals, []);
  assert.deepEqual(plan.writes, [
    { docId: 'img-c', src: 'c.jpg', order: 0, changed: true },
    { docId: 'img-b', src: 'b.jpg', order: 1, changed: true },
  ]);
});

test('the plan never stores more than the maximum number of photos', () => {
  const extras = Array.from({ length: MAX_PRODUCT_IMAGES + 5 }, (_, index) => ({
    src: `p${index}.jpg`,
    docId: null,
  }));
  const plan = planImageSync([], extras);
  assert.equal(plan.writes.length, MAX_PRODUCT_IMAGES - 1);
});
