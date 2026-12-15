import assert from 'node:assert/strict';
import test from 'node:test';

import {
  FAVOURITES_KEY,
  addFavourite,
  createFavourites,
  parseFavourites,
  removeFavourite,
  toggleInList,
} from '../../js/core/favourites.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}

test('a saved product is added once, however many times it is tapped', () => {
  let ids = [];
  ids = addFavourite(ids, 'cake');
  ids = addFavourite(ids, 'cake');
  assert.deepEqual(ids, ['cake']);
});

test('tapping a saved product takes it out again', () => {
  assert.deepEqual(toggleInList(['cake', 'roll'], 'cake'), ['roll']);
  assert.deepEqual(toggleInList(['roll'], 'cake'), ['roll', 'cake']);
  assert.deepEqual(removeFavourite(['cake', 'roll'], 'cake'), ['roll']);
});

test('a broken or empty store reads as no favourites', () => {
  assert.deepEqual(parseFavourites(null), []);
  assert.deepEqual(parseFavourites('not json'), []);
  assert.deepEqual(parseFavourites('{"a":1}'), []);
  assert.deepEqual(parseFavourites('["a","a","b"]'), ['a', 'b']);
});

test('favourites survive a page close, because they live in storage', () => {
  const storage = memoryStorage();
  const first = createFavourites({ storage });
  first.toggle('cake');
  first.toggle('roll');
  const second = createFavourites({ storage });
  assert.deepEqual(second.list(), ['cake', 'roll']);
  assert.equal(storage.map.get(FAVOURITES_KEY), JSON.stringify(['cake', 'roll']));
});

test('every open list hears about a change', () => {
  const storage = memoryStorage();
  const store = createFavourites({ storage });
  const seen = [];
  store.subscribe((ids) => seen.push(ids));
  store.toggle('cake');
  store.remove('cake');
  assert.deepEqual(seen, [[], ['cake'], []]);
});

test('a store that refuses to save still works for this visit', () => {
  const blocked = {
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {},
  };
  const store = createFavourites({ storage: blocked });
  assert.equal(store.toggle('cake'), true);
  assert.deepEqual(store.list(), ['cake']);
});
