import assert from 'node:assert/strict';
import test from 'node:test';

import { depthOffset } from '../../js/ui/scroll-depth.js';
import { nextLightPosition } from '../../js/ui/pointer-light.js';

test('a layer in the middle of the viewport sits at rest', () => {
  assert.equal(depthOffset(800, { top: 300, height: 200 }, 0.1), 0);
});

test('a layer above the middle drifts down, and one below drifts up', () => {
  assert.ok(depthOffset(800, { top: 0, height: 200 }, 0.1) > 0);
  assert.ok(depthOffset(800, { top: 600, height: 200 }, 0.1) < 0);
});

test('the drift never exceeds the clamp, however far the layer is', () => {
  assert.equal(depthOffset(4000, { top: 0, height: 200 }, 0.5, 12), 12);
  assert.equal(depthOffset(4000, { top: 9000, height: 200 }, 0.5, 12), -12);
});

test('a missing measurement or a zero factor leaves the layer alone', () => {
  assert.equal(depthOffset(800, null, 0.1), 0);
  assert.equal(depthOffset(800, { top: 100, height: 100 }, 0), 0);
  assert.equal(depthOffset(Number.NaN, { top: 100, height: 100 }, 0.1), 0);
});

test('the light eases toward the pointer without overshooting', () => {
  const half = nextLightPosition(0, 100);
  assert.ok(half > 0 && half < 100);
  assert.equal(nextLightPosition(0, 100, 1), 100);
  assert.equal(nextLightPosition(40, 40), 40);
});

test('the light snaps once it is close enough', () => {
  assert.equal(nextLightPosition(99.8, 100), 100);
});
