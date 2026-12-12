/**
 * ROLLA DESSERTS — pure planning for the extra product photos.
 *
 * Kept free of Firebase imports so it can be unit tested in Node.
 */

import { MAX_PRODUCT_IMAGES } from '../../../js/core/product-gallery.js';

export function planImageSync(existing, next) {
  const current = (Array.isArray(existing) ? existing : [])
    .filter((item) => item && item.docId);
  const target = (Array.isArray(next) ? next : [])
    .slice(0, Math.max(0, MAX_PRODUCT_IMAGES - 1));
  const keep = new Set(target.map((item) => item.docId).filter(Boolean));
  const removals = current
    .filter((item) => !keep.has(item.docId))
    .map((item) => item.docId);
  const currentById = new Map(current.map((item) => [item.docId, item]));
  const writes = target
    .map((item, index) => {
      const previous = item.docId ? currentById.get(item.docId) : null;
      return {
        docId: item.docId || null,
        src: String(item.src || ''),
        order: index,
        changed: !previous || previous.order !== index,
      };
    })
    .filter((item) => item.src && item.changed);
  return { removals, writes };
}
