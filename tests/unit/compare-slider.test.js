import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { clampPercent, compareBackLabel, compareLabel } from '../../js/ui/compare-slider.js';

test('the handle stays inside the frame', () => {
  assert.equal(clampPercent(0), 0);
  assert.equal(clampPercent(50), 50);
  assert.equal(clampPercent(100), 100);
  assert.equal(clampPercent(-20), 0);
  assert.equal(clampPercent(140), 100);
  assert.equal(clampPercent('x'), 50);
});

test('the control speaks the page language', () => {
  assert.equal(compareLabel('ar'), 'قارن');
  assert.equal(compareLabel('en'), 'Compare');
  assert.equal(compareBackLabel('ar'), 'رجوع');
  assert.equal(compareBackLabel('en'), 'Back');
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('compare appears only with two photos and leaves the gallery alone', () => {
  const page = read('js/pages/menuPage.js');
  assert.match(page, /modalImages\.length >= 2/);
  assert.match(page, /createCompareView\(\{/);
  assert.match(page, /images: modalImages\.slice\(0, 2\)/);
  assert.match(page, /stepPhotoIndex\(state\.modalPhoto, step/, 'the swipe stays wired');
  const css = read('css/rolla.css');
  assert.match(css, /\.compare__img \{[^}]*object-fit: cover;/s);
  assert.match(css, /\.modal__media\.is-comparing \.modal__thumbs/);
});
