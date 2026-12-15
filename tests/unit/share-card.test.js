import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { STORY_SIZE, shareCaption, shareFilename, storyLayout } from '../../js/core/share-card.js';

const dish = { id: '1jdpLT0nc3BFxtiKXXxK', name: { ar: 'مافن', en: 'Muffin' } };

test('the caption speaks the page language and carries the price', () => {
  const ar = shareCaption(dish, 'ar', '35 ج.م');
  assert.match(ar, /مافن/);
  assert.match(ar, /35 ج.م/);
  assert.match(ar, /rolladesserts2\.github\.io/);
  const en = shareCaption(dish, 'en', '35 EGP');
  assert.match(en, /Muffin/);
  assert.match(en, /35 EGP/);
  assert.doesNotMatch(shareCaption(dish, 'en', ''), /Price/);
});

test('the file name is safe and predictable', () => {
  assert.equal(shareFilename(dish), 'rolla-1jdpLT0nc3BFxtiKXXxK.png');
  assert.equal(shareFilename({ id: 'a/b c?' }), 'rolla-abc.png');
  assert.equal(shareFilename(null), 'rolla-rolla.png');
});

test('the story card is a 1080x1920 phone story', () => {
  assert.deepEqual(STORY_SIZE, { width: 1080, height: 1920 });
  const layout = storyLayout();
  assert.ok(layout.photo.y + layout.photo.height < layout.title.y, 'the photo sits above the title');
  assert.ok(layout.title.y < layout.price.y && layout.price.y < layout.footer.y);
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the product dialog no longer offers a share button', () => {
  // Ahmed asked for the "Share this product" button to go (Dec 15), so the
  // dialog must not mount it any more.
  assert.doesNotMatch(read('js/pages/menuPage.js'), /mountShareButton/);
  assert.doesNotMatch(read('menu.html'), /data-share-product/);
  assert.doesNotMatch(read('menu-ar.html'), /data-share-product/);
});
