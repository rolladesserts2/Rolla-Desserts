import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  compactCount,
  favouriteCountText,
  normaliseFavouriteCount,
  toArabicDigits,
} from '../../js/core/favourites-count.js';

test('a count is a whole number that never goes below zero', () => {
  assert.equal(normaliseFavouriteCount(0), 0);
  assert.equal(normaliseFavouriteCount(-4), 0);
  assert.equal(normaliseFavouriteCount('3'), 3);
  assert.equal(normaliseFavouriteCount(2.7), 2);
  assert.equal(normaliseFavouriteCount(undefined), 0);
});

test('big numbers are compact, the way a social app draws them', () => {
  assert.equal(compactCount(51), '51');
  assert.equal(compactCount(999), '999');
  assert.equal(compactCount(1000), '1K');
  assert.equal(compactCount(1200), '1.2K');
  assert.equal(compactCount(51000), '51K');
  assert.equal(compactCount(1200000), '1.2M');
});

test('Arabic uses Arabic numerals with alef and million, matching his example', () => {
  assert.equal(toArabicDigits('120'), '١٢٠');
  assert.equal(favouriteCountText(3, 'ar'), '٣');
  assert.equal(favouriteCountText(51, 'ar'), '٥١');
  assert.equal(favouriteCountText(12000, 'ar'), '١٢ ألف');
  assert.equal(favouriteCountText(1200000, 'ar'), '١.٢ مليون');
});

test('nothing is drawn at zero, and the sentence he rejected is gone', () => {
  assert.equal(favouriteCountText(0, 'ar'), '');
  assert.equal(favouriteCountText(0, 'en'), '');
  for (const value of [1, 51, 12000, 1200000]) {
    for (const lang of ['ar', 'en']) {
      const text = favouriteCountText(value, lang);
      assert.doesNotMatch(text, /محفوظ|Saved by|customers/);
    }
  }
});

test('the dialog draws the number under the heart, not a line under the price', () => {
  const ui = readFileSync(new URL('../../js/ui/favourites-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /favouriteCountText/);
  assert.match(ui, /heart\.insertAdjacentElement\('afterend', el\)/);
  assert.doesNotMatch(ui, /favouriteCountLabel/);
  const css = readFileSync(new URL('../../css/rolla.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('.modal__fav-count {'), css.indexOf('}', css.indexOf('.modal__fav-count {')));
  assert.match(block, /position: absolute/);
  assert.doesNotMatch(block, /border-radius|background/, 'the number must not sit inside a box');
  assert.match(block, /top: 3\.62rem/);
});
