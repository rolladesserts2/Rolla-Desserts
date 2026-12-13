import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  PHOTO_LIMITS,
  addPhoto,
  canAddPhoto,
  estimateDataUrlBytes,
  normalizeCaption,
  photoDataUrlBytes,
  photosForStorage,
  photosTotalBytes,
  removePhoto,
  setPhotoVisibility,
  storedPhotos,
  validatePhotoFile,
  visiblePhotos,
} from '../../js/core/customer-photos.js';
import { filterPhotos, photoCounts } from '../../admin/js/modules/photos-utils.js';
import ar from '../../js/i18n/ar.js';
import en from '../../js/i18n/en.js';

const jpeg = (bytes) => `data:image/jpeg;base64,${'A'.repeat(Math.ceil((bytes * 4) / 3))}`;
const small = jpeg(3000);

/* --------------------------------------------------------------------------
   What can be added, and how big the wall can get
   -------------------------------------------------------------------------- */

test('only real photos are accepted, and huge files are refused before resizing', () => {
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 900_000 }), '');
  assert.equal(validatePhotoFile({ type: 'image/png', size: 900_000 }), '');
  assert.equal(validatePhotoFile({ type: 'image/svg+xml', size: 2000 }), 'photo.unsupported');
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 0 }), 'photo.empty');
  assert.equal(
    validatePhotoFile({ type: 'image/jpeg', size: PHOTO_LIMITS.maxFileBytes + 1 }),
    'photo.tooLarge',
  );
  assert.equal(validatePhotoFile(null), 'photo.unsupported');
});

test('a stored photo is a JPEG data URL and nothing else', () => {
  assert.ok(photoDataUrlBytes(small) > 2000);
  assert.equal(photoDataUrlBytes('https://example.com/photo.jpg'), 0);
  assert.equal(photoDataUrlBytes('data:image/png;base64,AAAA'), 0);
  assert.equal(photoDataUrlBytes('javascript:alert(1)'), 0);
  assert.equal(estimateDataUrlBytes('data:image/jpeg;base64,AAAA'), 3);
});

test('captions are trimmed, collapsed and capped', () => {
  assert.equal(normalizeCaption('  Nour   Adel '), 'Nour Adel');
  assert.equal(normalizeCaption(null), '');
  assert.equal(normalizeCaption('x'.repeat(200)).length, PHOTO_LIMITS.maxCaptionLength);
});

test('the wall refuses more photos than it can hold, and says why', () => {
  const full = Array.from({ length: PHOTO_LIMITS.maxPhotos }, (_, index) => ({ id: `p${index}`, image: small }));
  assert.equal(canAddPhoto(full, 3000).reason, 'photo.wallFull');
  assert.equal(canAddPhoto([], 3000).ok, true);

  const heavy = [{ id: 'h', image: jpeg(PHOTO_LIMITS.maxTotalBytes) }];
  assert.equal(canAddPhoto(heavy, 3000).reason, 'photo.wallTooBig');
});

/* --------------------------------------------------------------------------
   What the public page shows
   -------------------------------------------------------------------------- */

const stored = [
  { id: 'a', image: small, caption: { en: 'Birthday box', ar: 'بوكس عيد ميلاد' }, visible: true, createdAt: '2026-12-01T10:00:00Z' },
  { id: 'b', image: small, caption: { en: 'Eclairs', ar: 'إكلير' }, visible: false, createdAt: '2026-12-02T10:00:00Z' },
  { id: 'c', image: small, caption: { en: '', ar: '' }, visible: true, createdAt: '2026-12-03T10:00:00Z' },
];

test('the public wall shows visible photos only, newest first', () => {
  assert.deepEqual(
    visiblePhotos(stored).map((photo) => photo.id),
    ['c', 'a'],
  );
  assert.equal(visiblePhotos([{ id: 'x', image: 'nope', visible: true }]).length, 0);
  assert.deepEqual(visiblePhotos(null), []);
});

test('a broken entry is dropped instead of breaking the wall', () => {
  assert.equal(storedPhotos([{ id: 'x', image: 'http://example.com/a.jpg' }, stored[0]]).length, 1);
  assert.deepEqual(storedPhotos(undefined), []);
});

test('adding, hiding and removing photos keeps the list consistent', () => {
  const added = addPhoto([], { id: 'new', image: small, caption: { en: 'Hi', ar: 'أهلاً' }, visible: true });
  assert.equal(added.length, 1);
  assert.equal(added[0].id, 'new');
  assert.equal(added[0].bytes > 0, true);

  const hidden = setPhotoVisibility(added, 'new', false);
  assert.equal(hidden[0].visible, false);
  assert.equal(visiblePhotos(hidden).length, 0);

  assert.deepEqual(removePhoto(added, 'new'), []);
  assert.equal(photosTotalBytes(added), added[0].bytes);
});

test('what gets written back keeps only the stored fields', () => {
  const [entry] = photosForStorage(visiblePhotos(stored));
  assert.deepEqual(Object.keys(entry).sort(), ['caption', 'createdAt', 'id', 'image', 'visible']);
  assert.deepEqual(Object.keys(entry.caption).sort(), ['ar', 'en']);
});

test('the dashboard filters the wall by scope and caption', () => {
  const list = storedPhotos(stored);
  assert.equal(filterPhotos(list, 'all').length, 3);
  assert.equal(filterPhotos(list, 'visible').length, 2);
  assert.deepEqual(
    filterPhotos(list, 'all', 'eclair').map((photo) => photo.id),
    ['b'],
  );
  assert.deepEqual(photoCounts(stored), { total: 3, visible: 2 });
});

/* --------------------------------------------------------------------------
   Wiring: no new Firestore rules, no customer upload path
   -------------------------------------------------------------------------- */

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');
const photosPage = read('js/pages/photosPage.js');
const rules = read('firestore.rules');

test('the wall needs no new rules: it lives in a settings document', () => {
  assert.doesNotMatch(rules, /customerPhotos/);
  assert.match(read('js/core/firestore.js'), /customerPhotosDocRef = doc\(db, 'storeSettings', 'customerPhotos'\)/);
  assert.match(rules, /match \/storeSettings\/\{docId\} \{[\s\S]*?allow read: if true;[\s\S]*?allow write: if hasPerm\('settings'\);/);
});

test('both photo pages exist, read the wall, and send customers to WhatsApp instead', () => {
  for (const [file, dir, lang] of [
    ['photos.html', 'ltr', 'en'],
    ['photos-ar.html', 'rtl', 'ar'],
  ]) {
    assert.ok(existsSync(fileURLToPath(new URL(`../../${file}`, import.meta.url))), `${file} is missing`);
    const html = read(file);
    assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}"`));
    assert.match(html, /css\/photos\.css/);
    assert.match(html, /js\/pages\/photosPage\.js/);
    assert.match(html, /data-photo-grid/);
    assert.match(html, /https:\/\/wa\.me\/201286273755/);
    assert.doesNotMatch(html, /data-photo-form|type="file"/, `${file} still has an upload form`);
  }
});

test('the public page never writes, and only renders visible photos', () => {
  assert.doesNotMatch(photosPage, /addDoc|setDoc|writeBatch/);
  assert.match(photosPage, /visiblePhotos\(stored\)/);
  assert.match(photosPage, /customerPhotosDocRef/);
});

test('the dashboard adds, hides and removes photos through the same document', () => {
  const module = read('admin/js/modules/photos.js');
  assert.match(module, /setDoc\(\s*customerPhotosDocRef/);
  assert.match(module, /data-photos-add/);
  assert.match(module, /data-photo-visible=/);
  assert.match(module, /data-photo-delete=/);
  assert.match(read('admin/js/modules/registry.js'), /id: 'photos'/);
  assert.match(read('admin/js/admin-app.js'), /photos: mountPhotos/);
  assert.match(read('admin/js/modules/admins-utils.js'), /photos: 'settings'/);
  assert.match(read('admin/index.html'), /css\/photos\.css/);
  assert.equal(en.admin.photos, 'Customer photos');
  assert.equal(ar.admin.photos, 'صور العملاء');
  assert.ok(en.admin.photosPage.add && ar.admin.photosPage.add);
});

test('the nav and the home page lead into the customer photos', () => {
  for (const file of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    assert.match(read(file), /href="photos(-ar)?\.html"/, `${file} does not link to the photos page`);
  }
  assert.match(read('index.html'), /id="customer-photos"[\s\S]{0,1200}href="photos\.html"/);
  assert.match(read('ar.html'), /id="customer-photos"[\s\S]{0,1200}href="photos-ar\.html"/);
  const locale = read('js/core/public-locale.js');
  assert.match(locale, /'photos\.html': \{ ar: 'photos-ar\.html', en: 'photos\.html' \}/);
});
