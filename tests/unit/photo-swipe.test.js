import assert from 'node:assert/strict';
import test from 'node:test';

import { swipeStep } from '../../js/ui/photo-swipe.js';

test('a left drag steps forward on an English page', () => {
  assert.equal(swipeStep(-90, 320, { rtl: false }), 1);
  assert.equal(swipeStep(90, 320, { rtl: false }), -1);
});

test('a right drag steps forward on an Arabic page, so the gesture matches the reading direction', () => {
  assert.equal(swipeStep(90, 320, { rtl: true }), 1);
  assert.equal(swipeStep(-90, 320, { rtl: true }), -1);
});

test('a short drag is not a step', () => {
  assert.equal(swipeStep(-12, 320), 0);
  assert.equal(swipeStep(12, 320, { rtl: true }), 0);
  assert.equal(swipeStep(0, 320), 0);
});

test('the threshold follows the photo width but never drops below 40px', () => {
  assert.equal(swipeStep(-100, 1000), 0);
  assert.equal(swipeStep(-130, 1000), 1);
  assert.equal(swipeStep(-45, 0), 1);
  assert.equal(swipeStep(-30, 0), 0);
});

test('a broken measurement is never a step', () => {
  assert.equal(swipeStep(Number.NaN, 320), 0);
  assert.equal(swipeStep(undefined, 320), 0);
});
