/**
 * ROLLA DESSERTS — extra product photos (admin side).
 *
 * The cover photo stays on the product document. Extra photos are stored as one
 * small document each in `productImages`, so product listings never download a
 * whole gallery. This module works out which of those documents change when the
 * owner saves a product, and applies the changes.
 */

import {
  createDocument,
  deleteDocument,
  productImagesRef,
  updateDocument,
} from '../../../js/core/firestore.js';
import { planImageSync } from './product-image-plan.js';

export { planImageSync };

export async function applyImageSync(productId, existing, next) {
  const plan = planImageSync(existing, next);
  const id = String(productId || '').trim();
  const result = { ...plan, created: [], updated: [], removed: [], errors: [], stored: 0 };
  if (!id) return result;

  const target = Array.isArray(next) ? next : [];

  for (const docId of plan.removals) {
    try {
      await deleteDocument(productImagesRef, docId);
      result.removed.push(docId);
    } catch (error) {
      result.errors.push(error);
    }
  }

  for (const write of plan.writes) {
    try {
      if (write.docId) {
        await updateDocument(productImagesRef, write.docId, {
          productId: id,
          order: write.order,
          src: write.src,
        });
        result.updated.push(write.docId);
      } else {
        result.created.push(await createDocument(productImagesRef, {
          productId: id,
          order: write.order,
          src: write.src,
        }));
      }
    } catch (error) {
      result.errors.push(error);
    }
  }

  // How many extra photos are really stored now: every target photo that was
  // created, moved, or already sitting in the right place without an error.
  const written = new Set([...result.created, ...result.updated]);
  const kept = target.filter(
    (item) => item.docId && !plan.writes.some((write) => write.docId === item.docId),
  );
  result.stored = kept.length + written.size;

  return result;
}
