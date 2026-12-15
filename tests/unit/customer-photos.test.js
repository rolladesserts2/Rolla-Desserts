import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  NAME_STORAGE_KEY,
  customerPhotoCopy,
  customerPhotoGridMarkup,
  normalizeCustomerPhoto,
} from '../../js/core/customer-photos.js';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

test('a customer photo needs a name, an opinion and a picture', () => {
  assert.deepEqual(
    normalizeCustomerPhoto({ name: '  منة ', text: '  التحفة دي خلصت في دقيقة  ', image: JPEG }),
    { name: 'منة', text: 'التحفة دي خلصت في دقيقة', image: JPEG },
  );

  for (const input of [
    { name: '', text: 'رأي', image: JPEG },
    { name: 'منة', text: '   ', image: JPEG },
    { name: 'منة', text: 'رأي', image: '' },
    { name: 'منة', text: 'رأي', image: 'data:image/png;base64,AAA' },
  ]) {
    assert.throws(() => normalizeCustomerPhoto(input), { message: 'invalid-customer-photo' });
  }
});

test('name and opinion are cut to the limits the rules allow', () => {
  const photo = normalizeCustomerPhoto({
    name: 'ن'.repeat(90),
    text: 'ك'.repeat(600),
    image: JPEG,
  });
  assert.equal(photo.name.length, 60);
  assert.equal(photo.text.length, 400);
});

test('a card reads the photo, then the opinion, then the name', () => {
  const copy = customerPhotoCopy('ar');
  const markup = customerPhotoGridMarkup([{ name: 'منة', text: 'حلو أوي', image: JPEG }], copy);
  assert.ok(markup.indexOf('customer-photo-card__photo') < markup.indexOf('حلو أوي'));
  assert.ok(markup.indexOf('حلو أوي') < markup.indexOf('منة'));
});

test('the page says something friendly before there are any photos', () => {
  assert.match(customerPhotoGridMarkup([], customerPhotoCopy('ar')), /لسه مفيش صور/);
  assert.match(customerPhotoGridMarkup([], customerPhotoCopy('en')), /No customer photos yet/);
});

test('both pages carry the upload form and the grid, and the rules accept a customer photo', () => {
  for (const page of ['photos.html', 'photos-ar.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.match(html, /data-customer-photo-form/, `${page} has the upload form`);
    assert.match(html, /data-customer-photo-grid/, `${page} has the photo grid`);
    assert.match(html, /data-customer-photo-input/, `${page} has the photo picker`);
    assert.match(html, /data-name-identity/, `${page} shows who you post as`);
    assert.match(html, /data-name-field/, `${page} keeps the name field for the first visit`);
  }
  for (const page of ['index.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.match(html, /photos(-ar)?\.html/, `${page} links to the customer photos tab`);
  }
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /match \/customerPhotos\/\{photoId\}/);
  assert.match(rules, /request\.resource\.data\.image\.size\(\) <= 400000/);
});

test('the name a device posts under is remembered, not retyped', () => {
  assert.equal(NAME_STORAGE_KEY, 'rolla.customerPhotoName');
});

test('one remembered name is shared by every public form', () => {
  const feedback = readFileSync(new URL('../../js/ui/public-feedback.js', import.meta.url), 'utf8');
  const reviews = readFileSync(new URL('../../js/ui/product-reviews.js', import.meta.url), 'utf8');
  const photos = readFileSync(new URL('../../js/ui/customer-photos.js', import.meta.url), 'utf8');
  for (const source of [feedback, reviews, photos]) {
    assert.match(source, /bindNameField/, 'the form uses the shared name field');
  }
  for (const page of ['index.html', 'ar.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.match(html, /data-name-input/, `${page} review form reads the remembered name`);
  }
});
