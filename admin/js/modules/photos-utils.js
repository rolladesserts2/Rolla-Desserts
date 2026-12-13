/**
 * ROLLA DESSERTS — customer photo moderation.
 *
 * Nothing a customer sends is public until it is approved here. The photo
 * itself lives in its own document, so opening the dashboard never touches
 * the product documents.
 */

import { photoStatus, sortPhotosNewestFirst } from '../../../js/core/customer-photos.js';

export function filterPhotos(photos = [], status = 'pending', search = '') {
  const wanted = String(status || 'all').trim().toLowerCase();
  const query = String(search || '').trim().toLowerCase();
  const sorted = sortPhotosNewestFirst(photos);
  return sorted.filter((photo) => {
    const photoState = photoStatus(photo);
    const matchesStatus = wanted === 'all' || photoState === wanted;
    const name = String(photo?.name || '').toLowerCase();
    return matchesStatus && (!query || name.includes(query));
  });
}

export function pendingPhotoCount(photos = []) {
  return photos.filter((photo) => photoStatus(photo) === 'pending').length;
}
