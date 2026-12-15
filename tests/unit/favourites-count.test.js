import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { favouriteCountLabel, normaliseFavouriteCount } from '../../js/core/favourites-count.js';

test('a count is a whole number that never goes below zero', () => {
  assert.equal(normaliseFavouriteCount(0), 0);
  assert.equal(normaliseFavouriteCount(-4), 0);
  assert.equal(normaliseFavouriteCount('3'), 3);
  assert.equal(normaliseFavouriteCount(2.7), 2);
  assert.equal(normaliseFavouriteCount(undefined), 0);
  assert.equal(normaliseFavouriteCount('nonsense'), 0);
});

test('a signed-in customer sees how many accounts saved the dish, in both languages', () => {
  assert.equal(favouriteCountLabel(3, 'ar', { signedIn: true }), 'محفوظ عند 3 من العملاء');
  assert.equal(favouriteCountLabel(1, 'en', { signedIn: true }), 'Saved by 1 customer');
  assert.equal(favouriteCountLabel(4, 'en', { signedIn: true }), 'Saved by 4 customers');
  assert.equal(favouriteCountLabel(0, 'ar', { signedIn: true }), '');
  assert.equal(favouriteCountLabel(0, 'en', { signedIn: true }), '');
});

test('a guest is told plainly that the number counts accounts only', () => {
  assert.equal(
    favouriteCountLabel(9, 'ar', { signedIn: false }),
    'محفوظ على جهازك — العدد بيعَدّ الحسابات بس',
  );
  assert.equal(
    favouriteCountLabel(9, 'en', { signedIn: false }),
    'Saved on your device — the number counts accounts only',
  );
});

test('the rules keep who-saved-what private and only move the counter by one', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');

  const favourites = rules.slice(rules.indexOf('match /favourites/'), rules.indexOf('match /favouriteCounts/'));
  assert.match(favourites, /allow get, list: if signedIn\(\) && resource\.data\.uid == request\.auth\.uid/);
  assert.match(favourites, /favouriteId == request\.auth\.uid \+ '_' \+ request\.resource\.data\.productId/);
  assert.match(favourites, /allow delete: if signedIn\(\) && resource\.data\.uid == request\.auth\.uid/);
  assert.match(favourites, /allow update: if false/);

  const counts = rules.slice(rules.indexOf('match /favouriteCounts/'));
  assert.match(counts, /allow read: if true/);
  assert.match(counts, /request\.resource\.data\.count == resource\.data\.count \+ 1/);
  assert.match(counts, /existsAfter\(\/databases\/\$\(database\)\/documents\/favourites\//);
  assert.match(counts, /request\.resource\.data\.count == resource\.data\.count - 1/);
  assert.match(counts, /!existsAfter\(/);
  assert.match(counts, /allow delete: if false/);
});

test('the dialog paints the count and covers the menu cards too', () => {
  const ui = readFileSync(new URL('../../js/ui/favourites-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /favouriteCountLabel/);
  assert.match(ui, /data-fav-count/);
  assert.match(ui, /\.dish-card\[data-id\], \.dish-card\[data-dish-id\]/);
  assert.match(ui, /mirror\(id, store\.has\(id\)\)/);
});
