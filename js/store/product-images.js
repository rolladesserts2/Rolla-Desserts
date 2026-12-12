/**
 * ROLLA DESSERTS — extra product photos for the storefront.
 *
 * Reads the `productImages` collection for one product at a time, so browsing
 * the menu never downloads a whole gallery. Results are cached per page view.
 */

import { getProductImages } from '../core/firestore.js';
import { normalizeGalleryImages } from '../core/product-gallery.js';

const cache = new Map();

export function loadProductGallery(productId) {
  const id = String(productId || '').trim();
  if (!id) return Promise.resolve([]);
  if (!cache.has(id)) {
    cache.set(
      id,
      getProductImages(id)
        .then((photos) => normalizeGalleryImages(photos.map((photo) => photo.src)))
        .catch(() => []),
    );
  }
  return cache.get(id);
}

export function clearProductGalleryCache(productId) {
  if (productId === undefined) cache.clear();
  else cache.delete(String(productId || '').trim());
}
