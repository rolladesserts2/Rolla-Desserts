/**
 * ROLLA DESSERTS — keeping a signed-in heart in Firestore.
 *
 * Two documents per action: a private one for the account, and a public counter
 * per product. The counter only moves by one and only when the matching private
 * document really changed, so it equals the number of accounts that saved the
 * dish. A guest never reaches this module: their heart stays on the device.
 */

import { doc, getDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { db } from './firebase.js';
import { currentUser } from './auth.js';

export function favouriteDocId(uid, productId) {
  return `${uid}_${productId}`;
}

export async function readFavouriteCount(productId) {
  if (!db) return 0;
  try {
    const snapshot = await getDoc(doc(db, 'favouriteCounts', String(productId)));
    const count = snapshot.exists() ? Number(snapshot.data().count) : 0;
    return Number.isFinite(count) && count > 0 ? count : 0;
  } catch (error) {
    return 0;
  }
}

/** Mirror one heart to Firestore. Returns { synced, count } and never throws. */
export async function mirrorFavourite(productId, saved) {
  const user = currentUser();
  if (!db || !user) return { synced: false, count: 0 };
  const id = String(productId);
  const countRef = doc(db, 'favouriteCounts', id);
  const favouriteRef = doc(db, 'favourites', favouriteDocId(user.uid, id));
  try {
    const count = await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(countRef);
      const current = snapshot.exists() ? Number(snapshot.data().count) || 0 : 0;
      if (saved) {
        transaction.set(favouriteRef, {
          uid: user.uid,
          productId: id,
          createdAt: serverTimestamp(),
        });
        transaction.set(countRef, { count: current + 1 }, { merge: true });
        return current + 1;
      }
      transaction.delete(favouriteRef);
      /* A counter that is already zero stays untouched: the rules only allow a
         move of one, so writing 0 over 0 would abort the whole action. */
      if (current <= 0) return 0;
      const next = current - 1;
      transaction.set(countRef, { count: next }, { merge: true });
      return next;
    });
    return { synced: true, count: Number(count) || 0 };
  } catch (error) {
    return { synced: false, count: 0 };
  }
}
