/**
 * ROLLA DESSERTS — public photo gallery wiring for the dish modal.
 *
 * The modal shows the product cover straight away and then loads the extra
 * photos from the `productImages` collection. Nothing is invented: when a
 * product has one photo the thumbnail strip stays hidden.
 */

import { productGallery } from '../core/product-gallery.js';
import { loadProductGallery } from '../store/product-images.js';
import { renderModalThumbs } from './modal-thumbs.js';

export { renderModalThumbs };

/**
 * Build the full photo list for a dish and call back once the extras arrive.
 * The callback only runs while `isCurrent()` still reports the same dish, so a
 * quick close/open cannot paint stale photos into the modal.
 */
export function loadDishGallery(dish, onUpdate, isCurrent) {
  const cover = String(dish?.img || '');
  const initial = cover ? [cover] : [];
  const expected = Number(dish?.imageCount) || initial.length;
  if (expected <= 1) {
    onUpdate(initial);
    return Promise.resolve(initial);
  }
  onUpdate(initial);
  return loadProductGallery(dish.id).then((extras) => {
    if (typeof isCurrent === 'function' && !isCurrent()) return initial;
    const images = productGallery(cover, extras);
    onUpdate(images);
    return images;
  });
}
