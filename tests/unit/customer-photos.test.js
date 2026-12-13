import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  PHOTO_LIMITS,
  approvedPhotos,
  estimateDataUrlBytes,
  normalizePhotoName,
  photoDataUrlBytes,
  photoStatus,
  sortPhotosNewestFirst,
  validatePhotoFile,
} from '../../js/core/customer-photos.js';
import { filterPhotos, pendingPhotoCount } from '../../admin/js/modules/photos-utils.js';
import ar from '../../js/i18n/ar.js';
import en from '../../js/i18n/en.js';

const JPEG = `data:image/jpeg;base64,${'A'.repeat(4000)}`;

/* --------------------------------------------------------------------------
   What a customer is allowed to send
   -------------------------------------------------------------------------- */

test('only real photos are accepted, and huge files are refused before resizing', () => {
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 900_000 }), '');
  assert.equal(validatePhotoFile({ type: 'image/png', size: 900_000 }), '');
  assert.equal(validatePhotoFile({ type: 'image/webp', size: 900_000 }), '');
  assert.equal(validatePhotoFile({ type: 'image/svg+xml', size: 2000 }), 'photo.unsupported');
  assert.equal(validatePhotoFile({ type: 'application/pdf', size: 2000 }), 'photo.unsupported');
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 0 }), 'photo.empty');
  assert.equal(
    validatePhotoFile({ type: 'image/jpeg', size: PHOTO_LIMITS.maxFileBytes + 1 }),
    'photo.tooLarge',
  );
  assert.equal(validatePhotoFile(null), 'photo.unsupported');
});

test('a stored photo is a JPEG data URL and nothing else', () => {
  assert.ok(photoDataUrlBytes(JPEG) > 2000);
  assert.equal(photoDataUrlBytes('https://example.com/photo.jpg'), 0);
  assert.equal(photoDataUrlBytes('data:image/png;base64,AAAA'), 0);
  assert.equal(photoDataUrlBytes('javascript:alert(1)'), 0);
  assert.equal(photoDataUrlBytes(''), 0);
  assert.equal(estimateDataUrlBytes('data:image/jpeg;base64,AAAA'), 3);
});

test('the name on the photo card is trimmed, collapsed and capped', () => {
  assert.equal(normalizePhotoName('  Ahmed   Adel '), 'Ahmed Adel');
  assert.equal(normalizePhotoName('', 'Rolla customer'), 'Rolla customer');
  assert.equal(normalizePhotoName('   ', 'Rolla customer'), 'Rolla customer');
  assert.equal(normalizePhotoName('x'.repeat(200)).length, PHOTO_LIMITS.maxNameLength);
});

/* --------------------------------------------------------------------------
   Nothing reaches the public page unless it was approved
   -------------------------------------------------------------------------- */

const photos = [
  { id: 'a', name: 'Nour', status: 'approved', createdAt: { seconds: 100 } },
  { id: 'b', name: 'Hana', status: 'pending', createdAt: { seconds: 300 } },
  { id: 'c', name: 'Omar', status: 'approved', createdAt: { seconds: 200 } },
  { id: 'd', name: 'Mai', status: 'rejected', createdAt: { seconds: 400 } },
  { id: 'e', name: 'Bad', status: 'weird', createdAt: { seconds: 500 } },
];

test('the public wall lists approved photos only, newest first', () => {
  assert.deepEqual(
    approvedPhotos(photos).map((photo) => photo.id),
    ['c', 'a'],
  );
  assert.deepEqual(approvedPhotos([]), []);
});

test('an unknown or missing status is never treated as published', () => {
  assert.equal(photoStatus({ status: 'approved' }), 'approved');
  assert.equal(photoStatus({ status: 'APPROVED' }), 'approved');
  assert.equal(photoStatus({ status: 'hidden' }), 'unknown');
  assert.equal(photoStatus({}), 'unknown');
  assert.deepEqual(approvedPhotos([{ id: 'x', status: 'hidden' }]), []);
});

test('sorting survives Firestore timestamps, dates and missing values', () => {
  const sorted = sortPhotosNewestFirst([
    { id: 'old', createdAt: new Date('2026-12-01T10:00:00Z') },
    { id: 'new', createdAt: { seconds: 1797000000 } },
    { id: 'none' },
  ]);
  assert.deepEqual(
    sorted.map((photo) => photo.id),
    ['new', 'old', 'none'],
  );
});

/* --------------------------------------------------------------------------
   The dashboard moderation view
   -------------------------------------------------------------------------- */

test('the dashboard filters photos by status and by customer name', () => {
  assert.deepEqual(
    filterPhotos(photos, 'pending').map((photo) => photo.id),
    ['b'],
  );
  assert.deepEqual(
    filterPhotos(photos, 'approved').map((photo) => photo.id),
    ['c', 'a'],
  );
  assert.deepEqual(
    filterPhotos(photos, 'all', 'om').map((photo) => photo.id),
    ['c'],
  );
  assert.equal(pendingPhotoCount(photos), 1);
});

/* --------------------------------------------------------------------------
   Wiring: pages, entry points, moderation, and the rules behind them
   -------------------------------------------------------------------------- */

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');
const photosPage = read('js/pages/photosPage.js');
const rules = read('firestore.rules');

test('both photo pages exist and share one page script', () => {
  for (const [file, dir, lang] of [
    ['photos.html', 'ltr', 'en'],
    ['photos-ar.html', 'rtl', 'ar'],
  ]) {
    assert.ok(existsSync(fileURLToPath(new URL(`../../${file}`, import.meta.url))), `${file} is missing`);
    const html = read(file);
    assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}"`));
    assert.match(html, /css\/photos\.css/);
    assert.match(html, /js\/pages\/photosPage\.js/);
    for (const marker of [
      'data-photo-gate',
      'data-photo-form',
      'data-photo-file',
      'data-photo-name',
      'data-photo-submit',
      'data-photo-grid',
      'data-photo-empty',
    ]) {
      assert.match(html, new RegExp(marker), `${file} is missing ${marker}`);
    }
  }
});

test('the language switch knows the new pair of pages', () => {
  const locale = read('js/core/public-locale.js');
  assert.match(locale, /'photos\.html': \{ ar: 'photos-ar\.html', en: 'photos\.html' \}/);
  assert.match(locale, /'photos-ar\.html': \{ ar: 'photos-ar\.html', en: 'photos\.html' \}/);
});

test('the nav and the home page lead into the customer photos', () => {
  for (const file of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    assert.match(read(file), /href="photos(-ar)?\.html"/, `${file} does not link to the photos page`);
  }
  assert.match(read('index.html'), /id="customer-photos"[\s\S]{0,1200}href="photos\.html"/);
  assert.match(read('ar.html'), /id="customer-photos"[\s\S]{0,1200}href="photos-ar\.html"/);
});

test('the page reads approved photos only and sends new ones as pending', () => {
  assert.match(photosPage, /where\('status', '==', 'approved'\)/);
  assert.doesNotMatch(photosPage, /where\('status', '==', 'pending'\)/);
  assert.match(photosPage, /status: 'pending'/);
  assert.match(photosPage, /watchAuth\(/);
  assert.match(photosPage, /createPhotoDataUrl\(file\)/);
});

test('the dashboard can approve, reject and delete a photo', () => {
  const module = read('admin/js/modules/photos.js');
  assert.match(module, /data-photo-action="approve"/);
  assert.match(module, /data-photo-action="reject"/);
  assert.match(module, /data-photo-action="delete"/);
  assert.match(module, /type: `photo\.\$\{status\}`/);
  assert.match(module, /type: 'photo\.deleted'/);
  assert.match(read('admin/js/modules/registry.js'), /id: 'photos'/);
  assert.match(read('admin/js/admin-app.js'), /photos: mountPhotos/);
  assert.match(read('admin/js/modules/admins-utils.js'), /photos: 'reviews'/);
  assert.match(read('admin/index.html'), /css\/photos\.css/);
  assert.equal(en.admin.photos, 'Customer photos');
  assert.equal(ar.admin.photos, 'صور العملاء');
  assert.ok(en.admin.photosPage.intro && ar.admin.photosPage.intro);
  assert.ok(en.admin.activityPage.deletedPhotoDescription && ar.admin.activityPage.deletedPhotoDescription);
});

test('the rules keep a photo pending until staff approve it', () => {
  assert.match(rules, /match \/customerPhotos\/\{photoId\} \{/);
  assert.match(rules, /allow create: if signedIn\(\) && validCustomerPhoto\(request\.resource\.data\)/);
  assert.match(rules, /allow get, list: if canManageReviews\(\) \|\| resource\.data\.status == 'approved'/);
  assert.match(rules, /data\.userId == request\.auth\.uid/);
  assert.match(rules, /data\.status == 'pending'/);
  assert.match(rules, /request\.resource\.data\.status in \['approved', 'rejected'\]/);
  assert.match(rules, /allow delete: if canManageReviews\(\);/);
  assert.match(rules, /'photo\.approved', 'photo\.rejected', 'photo\.deleted'/);
});
