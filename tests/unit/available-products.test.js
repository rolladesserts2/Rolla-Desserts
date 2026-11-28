import assert from 'node:assert/strict';
import test from 'node:test';

import { selectAvailableNowProducts } from '../../js/core/available-products.js';

test('Available Now contains only explicitly flagged, visible products', () => {
  const selected = selectAvailableNowProducts([
    { id: 'listed', availableNow: true, visible: true },
    { id: 'hidden', availableNow: true, visible: false },
    { id: 'not-listed', availableNow: false, visible: true },
    { id: 'legacy', visible: true },
  ]);

  assert.deepEqual(selected.map((product) => product.id), ['listed']);
});

test('Available Now selector handles an absent catalog', () => {
  assert.deepEqual(selectAvailableNowProducts(null), []);
});
