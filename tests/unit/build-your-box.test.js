import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  boxCartItems,
  boxTotal,
  buildBox,
  eligibleBoxProducts,
  swapBoxItem,
} from '../../js/core/build-your-box.js';

const products = [
  { id: 'muffin', name: { en: 'Muffin', ar: 'مافن' }, price: 35, available: true },
  { id: 'fudge', name: { en: 'Small fudge', ar: 'فادج' }, price: 30, available: true },
  { id: 'eclair', name: { en: 'Nutella eclair', ar: 'إكلير نوتيلا' }, price: 30, available: true },
  { id: 'cookies', name: { en: 'Chocolate cookies', ar: 'كوكيز' }, price: 300, available: true },
  { id: 'gateau', name: { en: 'Vanilla gateau', ar: 'جاتوه' }, price: 30, available: true },
  { id: 'soldout', name: { en: 'Mango roll', ar: 'سويسرول مانجا' }, price: 10, available: false, soldOut: true },
  { id: 'hidden', name: { en: 'Hidden item' }, price: 20, visible: false },
  { id: 'free', name: { en: 'No price' }, price: 0 },
];

test('a sold-out product never goes into a box, and neither does a hidden or priceless one', () => {
  const ids = eligibleBoxProducts(products).map((product) => product.id);
  assert.deepEqual(ids, ['eclair', 'fudge', 'gateau', 'muffin', 'cookies']);
});

test('the box never costs more than the budget, for any budget and headcount', () => {
  for (const budget of [40, 60, 100, 175, 250, 400, 600, 1000]) {
    for (const people of [1, 2, 3, 5, 8, 12]) {
      const box = buildBox({ budget, people, products });
      assert.ok(box.total <= budget, `budget ${budget}, people ${people} produced ${box.total}`);
      assert.equal(box.total, boxTotal(box.items, products));
      assert.ok(!box.items.some((item) => item.id === 'soldout'), 'sold out in the box');
    }
  }
});

test('a small budget still buys something', () => {
  const box = buildBox({ budget: 65, people: 1, products });
  assert.equal(box.empty, false);
  assert.ok(box.items.length >= 1);
  assert.ok(box.total <= 65);
});

test('a budget below the cheapest item builds nothing and says what it costs', () => {
  const box = buildBox({ budget: 20, people: 2, products });
  assert.equal(box.empty, true);
  assert.deepEqual(box.items, []);
  assert.equal(box.total, 0);
  assert.equal(box.cheapest, 30);
  assert.equal(box.remaining, 20);
});

test('the box grows with the number of people, and caps at twenty pieces', () => {
  const small = buildBox({ budget: 2000, people: 1, products });
  const big = buildBox({ budget: 2000, people: 6, products });
  assert.equal(small.pieces, 6, 'one person still gets a box of six pieces');
  assert.equal(big.pieces, 20, 'pieces cap at twenty');
});

test('the box uses the budget the customer set instead of leaving it half empty', () => {
  const box = buildBox({ budget: 250, people: 2, products });
  assert.ok(box.total > 250 * 0.6, `only ${box.total} of 250 used`);
  assert.ok(box.total <= 250);
});

test('the box prefers variety before doubling up', () => {
  const box = buildBox({ budget: 400, people: 3, products });
  const ids = box.items.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'no product appears twice as a line');
  assert.equal(box.pieces, 12);
});

test('a swap replaces one piece with another that still fits the budget', () => {
  const box = buildBox({ budget: 250, people: 2, products });
  const first = box.items[0];
  const swapped = swapBoxItem(box, 0, products);

  assert.notEqual(swapped.items[0].id, first.id, 'the piece changed');
  assert.equal(swapped.items[0].quantity, first.quantity, 'the quantity is kept');
  assert.ok(swapped.total <= box.budget);
  assert.equal(swapped.total, boxTotal(swapped.items, products));
});

test('swapping never breaks the budget, even when only the cheap items fit', () => {
  const box = buildBox({ budget: 100, people: 1, products });
  let current = box;
  for (let i = 0; i < 6; i += 1) {
    current = swapBoxItem(current, 0, products);
    assert.ok(current.total <= current.budget, `total ${current.total} over ${current.budget}`);
    assert.ok(!current.items.some((item) => item.id === 'soldout'));
  }
});

test('the finished box maps to cart lines with the live product and its quantity', () => {
  const box = buildBox({ budget: 250, people: 2, products });
  const lines = boxCartItems(box, products);
  assert.equal(lines.length, box.items.length);
  for (const line of lines) {
    assert.ok(line.product.id);
    assert.ok(line.quantity >= 1);
  }
});

/* --------------------------------------------------------------------------
   The pages exist, speak both languages, and are reachable
   -------------------------------------------------------------------------- */

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('both box pages exist in the site style and link to each other', () => {
  for (const [file, other, dir] of [
    ['box.html', 'box-ar.html', 'ltr'],
    ['box-ar.html', 'box.html', 'rtl'],
  ]) {
    assert.ok(existsSync(fileURLToPath(new URL(`../../${file}`, import.meta.url))), `${file} is missing`);
    const html = read(file);
    assert.match(html, new RegExp(`<html lang="(?:en|ar)" dir="${dir}"`));
    assert.match(html, /css\/store\.css/);
    assert.match(html, /js\/pages\/boxPage\.js/);
    assert.match(html, new RegExp(`href="${other}"`));
    for (const id of ['boxBudget', 'boxChips', 'boxPeople', 'boxList', 'boxTotal', 'boxAdd']) {
      assert.match(html, new RegExp(`id="${id}"`), `${file} is missing #${id}`);
    }
  }
});

test('the menu and the main navigation lead into the box builder', () => {
  assert.match(read('menu.html'), /href="box\.html"/);
  assert.match(read('menu-ar.html'), /href="box-ar\.html"/);
  assert.match(read('menu-ar.html'), /class="box-promo" href="box-ar\.html"/);
  for (const file of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    assert.match(read(file), /href="box(-ar)?\.html"/, `${file} does not link to the box page`);
  }
});
