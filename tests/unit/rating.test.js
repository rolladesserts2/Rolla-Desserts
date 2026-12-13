import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  MAX_STARS,
  normalizeRating,
  ratingLabel,
  ratingText,
  starStates,
  starsMarkup,
} from '../../js/core/rating.js';

test('a product with no rating shows nothing at all', () => {
  assert.equal(normalizeRating({}), null);
  assert.equal(normalizeRating({ rating: 0 }), null);
  assert.equal(normalizeRating({ rating: 'x' }), null);
  assert.equal(starsMarkup({}, 'ar'), '');
  assert.equal(starsMarkup({ rating: 0 }, 'en'), '');
  assert.equal(ratingLabel({}, 'ar'), '');
});

test('a rating is clamped to five stars and one decimal', () => {
  assert.deepEqual(normalizeRating({ rating: 4.56, ratingCount: 12 }), { rating: 4.6, count: 12 });
  assert.deepEqual(normalizeRating({ rating: 9 }), { rating: 5, count: 0 });
  assert.deepEqual(normalizeRating({ rating: 4, ratingCount: -3 }), { rating: 4, count: 0 });
  assert.equal(MAX_STARS, 5);
});

test('the stars fill, half-fill and empty in the right places', () => {
  assert.deepEqual(starStates(4.6), ['full', 'full', 'full', 'full', 'half']);
  assert.deepEqual(starStates(5), ['full', 'full', 'full', 'full', 'full']);
  assert.deepEqual(starStates(2.2), ['full', 'full', 'empty', 'empty', 'empty']);
  assert.deepEqual(starStates(0), ['empty', 'empty', 'empty', 'empty', 'empty']);
  assert.equal(starStates(3).length, 5);
});

test('the count and the label speak both languages', () => {
  assert.equal(ratingText(4.6, 128, 'ar'), '4.6 (128 تقييم)');
  assert.equal(ratingText(4.6, 128, 'en'), '4.6 (128 reviews)');
  assert.equal(ratingText(4.6, 0, 'en'), '4.6');
  assert.match(ratingLabel({ rating: 4.6 }, 'ar'), /التقييم 4.6 من 5/);
  assert.match(ratingLabel({ rating: 4.6 }, 'en'), /Rated 4.6 out of 5/);
  const markup = starsMarkup({ rating: 4.6, ratingCount: 128 }, 'ar');
  assert.match(markup, /product-stars/);
  assert.match(markup, /star--half/);
  assert.match(markup, /128/);
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the dashboard sets the rating and the storefront draws it', () => {
  const catalog = read('admin/js/modules/catalog.js');
  assert.match(catalog, /name="rating"/);
  assert.match(catalog, /name="ratingCount"/);
  assert.match(catalog, /ratingFields\(data\)/);
  assert.match(read('js/ui/render.js'), /starsMarkup\(dish, lang\)/);
  assert.match(read('js/pages/menuPage.js'), /starsMarkup\(dish, lang\)/);
});
