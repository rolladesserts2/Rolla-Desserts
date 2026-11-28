import assert from 'node:assert/strict';
import test from 'node:test';

import { galleryFitsFirestoreDocument, orderedGallery } from '../../admin/js/modules/gallery-utils.js';

test('gallery items are ordered by sort order with a stable ID tie-breaker', () => {
  const result = orderedGallery([
    { id: 'b', sortOrder: 1 },
    { id: 'c', sortOrder: 1 },
    { id: 'a', sortOrder: 0 },
  ]);
  assert.deepEqual(result.map((item) => item.id), ['a', 'b', 'c']);
});

test('gallery image payloads are kept within the safe Firestore document size', () => {
  const payload = { image: `data:image/jpeg;base64,${'a'.repeat(900_000)}`, caption: { en: 'Photo', ar: 'صورة' } };
  assert.equal(galleryFitsFirestoreDocument(null, payload), false);
  assert.equal(galleryFitsFirestoreDocument(null, { ...payload, image: `data:image/jpeg;base64,${'a'.repeat(500_000)}` }), true);
});
