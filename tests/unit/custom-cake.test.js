import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CAKE_FROSTINGS,
  CAKE_LIMITS,
  CAKE_SHAPES,
  CAKE_TOPPINGS,
  cakeCartItem,
  cakeLineName,
  cakeSpecLines,
  frostingOf,
  normalizeCake,
} from '../../js/core/custom-cake.js';

test('a half-filled design still normalises to something drawable', () => {
  const cake = normalizeCake({ shape: 'nope', frosting: 'nope', filling: 'nope', toppings: ['gold', 'strawberry'] });
  assert.equal(cake.shape, 'round');
  assert.equal(cake.frosting, 'cream');
  assert.equal(cake.filling, 'strawberry');
  assert.deepEqual(cake.toppings, ['strawberry']);
  assert.deepEqual(normalizeCake({}).toppings, []);
});

test('only the allowed choices and two toppings survive', () => {
  const cake = normalizeCake({ shape: 'heart', toppings: ['strawberry', 'chocolate', 'flowers'] });
  assert.equal(cake.shape, 'heart');
  assert.equal(cake.toppings.length, CAKE_LIMITS.maxToppings);
  assert.equal(normalizeCake({ name: 'x'.repeat(80) }).name.length, CAKE_LIMITS.maxNameLength);
  assert.ok(CAKE_SHAPES.includes('heart'));
  assert.ok(CAKE_TOPPINGS.includes('flowers'));
  assert.equal(frostingOf('pink').hex.startsWith('#'), true);
  assert.equal(CAKE_FROSTINGS.length, 6);
});

test('the design is written out in both languages', () => {
  const design = { shape: 'heart', frosting: 'pink', filling: 'strawberry', toppings: ['strawberry', 'flowers'], name: 'مريم' };
  const ar = cakeSpecLines(design, 'ar');
  assert.match(ar.join(' | '), /قلب/);
  assert.match(ar.join(' | '), /وردي/);
  assert.match(ar.join(' | '), /مريم/);
  const en = cakeSpecLines(design, 'en');
  assert.match(en.join(' | '), /Heart/);
  assert.match(en.join(' | '), /Pink/);
  assert.match(cakeLineName(design, 'ar'), /كيكة مخصصة/);
  assert.match(cakeLineName(design, 'en'), /Custom cake/);
});

test('the cart line carries the design and no invented price', () => {
  const item = cakeCartItem({ shape: 'square', frosting: 'chocolate', name: 'Omar' }, 'en', 'custom-cake-1');
  assert.equal(item.id, 'custom-cake-1');
  assert.equal(item.price, 0, 'the shop quotes the price');
  assert.equal(item.quantity, 1);
  assert.equal(item.custom, true);
  assert.match(item.name.en, /Square/);
  assert.match(item.name.en, /Omar/);
  assert.ok(item.spec.length >= 5);
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the designer pages are gone and nothing links to them', () => {
  const files = ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'box.html', 'box-ar.html', 'custom.html', 'custom-ar.html', 'cart.html'];
  for (const file of files) {
    assert.doesNotMatch(read(file), /designer(-ar)?\.html/, `${file} must not link to the designer`);
  }
  assert.throws(() => read('designer-ar.html'), 'the Arabic designer page is deleted');
  assert.throws(() => read('designer.html'), 'the English designer page is deleted');
  // The cart line that understood a custom cake stays, unreachable.
  assert.match(read('js/core/custom-cake.js'), /cakeCartItem/);
  assert.match(read('js/ui/cartPage.js'), /item\.custom/);
});
