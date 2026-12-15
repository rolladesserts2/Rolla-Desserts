import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_PRODUCT_IMAGES,
  coverImage,
  legacySecondImage,
  normalizeGalleryImages,
  photoCountLabel,
  productGallery,
  productImageCount,
} from '../../js/core/product-gallery.js';
import { normalizePublicProduct } from '../../js/core/public-product.js';
import { renderDishCards } from '../../js/ui/render.js';
import { renderModalThumbs, stepPhotoIndex } from '../../js/ui/modal-thumbs.js';

test('gallery sources are trimmed, de-duplicated and capped at the maximum', () => {
  assert.deepEqual(normalizeGalleryImages([' a.jpg ', '', 'a.jpg', null, 'b.jpg']), ['a.jpg', 'b.jpg']);
  const many = Array.from({ length: 40 }, (_, index) => `p${index}.jpg`);
  assert.equal(normalizeGalleryImages(many).length, MAX_PRODUCT_IMAGES);
  assert.equal(normalizeGalleryImages('not-an-array').length, 0);
});

test('the cover photo wins over aliases and the legacy second photo is still read', () => {
  assert.equal(coverImage({ img: 'cover.jpg', imagePath: 'path.jpg' }), 'cover.jpg');
  assert.equal(coverImage({ imagePath: 'path.jpg' }), 'path.jpg');
  assert.equal(legacySecondImage({ img: 'cover.jpg', img2: 'second.jpg' }), 'second.jpg');
  assert.equal(legacySecondImage({ img: 'cover.jpg', imagePath2: 'cover.jpg' }), '');
});

test('a product reports its real photo count from the photos it actually stores', () => {
  assert.equal(productImageCount({ img: 'cover.jpg' }), 1);
  assert.equal(productImageCount({ img: 'cover.jpg', images: ['b.jpg', 'c.jpg'] }), 3);
  assert.equal(productImageCount({ img: 'cover.jpg', img2: 'second.jpg' }), 2);
  assert.equal(productImageCount({}), 0);
  // A stale stored total never invents photos that are not there.
  assert.equal(productImageCount({ img: 'cover.jpg', imageCount: 6 }), 1);
});

test('the cover comes first and the stored extras follow it', () => {
  assert.deepEqual(productGallery({ img: 'cover.jpg', images: ['b.jpg', 'c.jpg'] }), ['cover.jpg', 'b.jpg', 'c.jpg']);
  assert.deepEqual(productGallery({ img: 'cover.jpg', images: ['cover.jpg'] }), ['cover.jpg']);
  assert.deepEqual(productGallery({ images: ['b.jpg'] }), ['b.jpg']);
  assert.deepEqual(productGallery({}), []);
});

test('photo labels follow Arabic and English counting rules', () => {
  assert.equal(photoCountLabel(1, 'en'), '1 photo');
  assert.equal(photoCountLabel(4, 'en'), '4 photos');
  assert.equal(photoCountLabel(1, 'ar'), 'صورة واحدة');
  assert.equal(photoCountLabel(2, 'ar'), 'صورتان');
  assert.equal(photoCountLabel(5, 'ar'), '5 صور');
  assert.equal(photoCountLabel(12, 'ar'), '12 صورة');
  assert.equal(photoCountLabel(3, 'ar', '{n} صورة'), '3 صورة');
});

test('public products carry the cover, the extra photos and the real total', () => {
  const product = normalizePublicProduct({
    id: 'roll-1',
    name: { en: 'Roll', ar: 'رول' },
    price: '60',
    imagePath: 'assets/images/rolla/roll.jpg',
    images: ['assets/images/rolla/roll-2.jpg', 'assets/images/rolla/roll-3.jpg'],
    imageCount: 9,
  });
  assert.equal(product.img, 'assets/images/rolla/roll.jpg');
  assert.deepEqual(product.images, ['assets/images/rolla/roll-2.jpg', 'assets/images/rolla/roll-3.jpg']);
  assert.equal(product.imageCount, 3);

  const legacy = normalizePublicProduct({ id: 'roll-2', img: 'a.jpg', img2: 'b.jpg' });
  assert.equal(legacy.imageCount, 2);
});

test('product cards show the real photo count instead of a fixed two photos', () => {
  const container = { innerHTML: '', querySelectorAll: () => [] };
  renderDishCards([{
    id: 'cake',
    category: 'desserts',
    name: { en: 'Cake', ar: 'كيك' },
    desc: { en: 'Rich cake', ar: 'كيك غني' },
    price: 100,
    img: 'cake.jpg',
    images: ['cake-2.jpg', 'cake-3.jpg'],
  }], container, { lang: 'en', currency: 'EGP' });
  assert.match(container.innerHTML, /3 photos/);
  assert.doesNotMatch(container.innerHTML, /2 photos/);

  const single = { innerHTML: '', querySelectorAll: () => [] };
  renderDishCards([{
    id: 'cake',
    category: 'desserts',
    name: { en: 'Cake', ar: 'كيك' },
    desc: { en: 'Rich cake', ar: 'كيك غني' },
    price: 100,
    img: 'cake.jpg',
  }], single, { lang: 'en', currency: 'EGP' });
  assert.match(single.innerHTML, /1 photo/);
});

test('the modal thumbnail strip only appears when a product has more than one photo', () => {
  const container = { innerHTML: 'stale', hidden: false };
  renderModalThumbs(container, ['only.jpg'], 0, 'Photo');
  assert.equal(container.innerHTML, '');
  assert.equal(container.hidden, true);

  renderModalThumbs(container, ['a.jpg', 'b.jpg', 'c.jpg'], 1, 'صورة');
  assert.equal(container.hidden, false);
  assert.equal((container.innerHTML.match(/modal-thumb/g) || []).length, 3);
  assert.match(container.innerHTML, /class="modal-thumb is-active" data-photo="1"/);
  assert.match(container.innerHTML, /aria-label="صورة 3"/);
  assert.doesNotMatch(container.innerHTML, /Photo 1|صورة 1" data-photo="0" aria-current/);
});

test('an empty photo list keeps the strip hidden', () => {
  const container = { innerHTML: 'x', hidden: false };
  renderModalThumbs(container, [], 0);
  assert.equal(container.hidden, true);
  renderModalThumbs(null, ['a.jpg', 'b.jpg'], 0);
});

test('arrow steps wrap around and stay inside the gallery', () => {
  assert.equal(stepPhotoIndex(0, 1, 4), 1);
  assert.equal(stepPhotoIndex(3, 1, 4), 0);
  assert.equal(stepPhotoIndex(0, -1, 4), 3);
  assert.equal(stepPhotoIndex(2, -1, 4), 1);
  assert.equal(stepPhotoIndex(0, 1, 1), 0);
});

test('in Arabic the forward arrow moves to the left and points left, so it always points the way the photos travel', () => {
  const css = readFileSync(new URL('../../css/rolla.css', import.meta.url), 'utf8');
  /* English keeps back on the left and forward on the right. */
  for (const selector of ['.modal__nav {', '.special-arrows {']) {
    const start = css.indexOf(selector);
    assert.ok(start > -1, `${selector} is missing`);
    const block = css.slice(start, css.indexOf('}', start));
    assert.match(block, /direction:\s*ltr/, `${selector} must keep back on the left in English`);
  }
  /* Arabic flips the pair and mirrors the chevrons, so the arrow a person
     presses points the way the strip and the dots move. */
  assert.match(
    css,
    /\[dir="rtl"\] \.special-arrows,\s*\[dir="rtl"\] \.modal__nav \{\s*direction: rtl/,
    'Arabic must put the forward control on the left',
  );
  assert.match(
    css,
    /\[dir="rtl"\] \.special-arrow svg,\s*\[dir="rtl"\] \.modal-nav-btn svg \{\s*transform: scaleX\(-1\)/,
    'the chevrons must mirror in Arabic so the arrow points where the photos go',
  );
  for (const page of ['index.html', 'ar.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    const prev = html.match(/id="specialPrev"[\s\S]*?<path d="([^"]+)"/);
    const next = html.match(/id="specialNext"[\s\S]*?<path d="([^"]+)"/);
    assert.equal(prev[1], 'M15 6l-6 6 6 6', `${page} back arrow must point left`);
    assert.equal(next[1], 'M9 6l6 6-6 6', `${page} forward arrow must point right`);
  }
});
