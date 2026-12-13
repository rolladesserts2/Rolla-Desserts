/**
 * ROLLA DESSERTS — customer photo helpers for the dashboard.
 */

import { storedPhotos, visiblePhotos } from '../../../js/core/customer-photos.js';

export function filterPhotos(photos = [], scope = 'all', search = '') {
  const query = String(search || '').trim().toLowerCase();
  const list = scope === 'visible' ? visiblePhotos(photos) : storedPhotos(photos);
  return list.filter((photo) => {
    if (!query) return true;
    const caption = `${photo.caption?.ar || ''} ${photo.caption?.en || ''}`.toLowerCase();
    return caption.includes(query);
  });
}

export function photoCounts(photos = []) {
  const list = storedPhotos(photos);
  return { total: list.length, visible: list.filter((photo) => photo.visible).length };
}
