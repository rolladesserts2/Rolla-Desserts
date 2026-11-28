import assert from 'node:assert/strict';
import test from 'node:test';

import { galleryFitsFirestoreDocument, orderedGallery } from '../../admin/js/modules/gallery-utils.js';
import { normalizeVideoUrl, officialVideoEmbedUrl } from '../../js/core/video-embed.js';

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

test('video URLs accept only HTTPS links from the supported hosts', () => {
  assert.equal(normalizeVideoUrl('https://www.youtube.com/watch?v=abc123'), 'https://www.youtube.com/watch?v=abc123');
  assert.equal(normalizeVideoUrl('http://youtube.com/watch?v=abc123'), '');
  assert.equal(normalizeVideoUrl('https://youtube.com.evil.example/watch?v=abc123'), '');
  assert.equal(normalizeVideoUrl('https://evil.example/?next=https://youtube.com'), '');
});

test('video links are converted to official YouTube, TikTok and Instagram embeds', () => {
  assert.equal(officialVideoEmbedUrl('https://youtu.be/abc123'), 'https://www.youtube.com/embed/abc123');
  assert.equal(officialVideoEmbedUrl('https://www.youtube.com/watch?v=abc123'), 'https://www.youtube.com/embed/abc123');
  assert.equal(officialVideoEmbedUrl('https://www.tiktok.com/@chef/video/12345'), 'https://www.tiktok.com/player/v1/12345');
  assert.equal(officialVideoEmbedUrl('https://www.instagram.com/reel/abc123/'), 'https://www.instagram.com/reel/abc123/embed');
  assert.equal(officialVideoEmbedUrl('https://www.instagram.com/profile/abc123/'), '');
});
