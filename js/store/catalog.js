/**
 * ROLLA DESSERTS — public Firestore catalog adapter.
 *
 * Reads only the approved products and categories collections. It does not
 * copy or migrate the bundled catalog and an empty collection is returned
 * safely as an empty catalog.
 */

import { onSnapshot } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { getCollection, productsRef, categoriesRef } from '../core/firestore.js';
import { normalizePublicCatalog } from '../core/public-catalog.js';

export { normalizePublicCategory, normalizePublicCatalog } from '../core/public-catalog.js';
export { normalizePublicProduct } from '../core/public-product.js';

export async function loadPublicCatalog() {
  try {
    const [products, categories] = await Promise.all([
      getCollection(productsRef),
      getCollection(categoriesRef),
    ]);
    return normalizePublicCatalog(products, categories);
  } catch (error) {
    return { categories: [], dishes: [], error };
  }
}

export function subscribePublicCatalog(onChange, onError, options = {}) {
  let latestProducts = [];
  let latestCategories = [];
  let hasProducts = false;
  let hasCategories = false;
  let stopped = false;
  const unsubscribers = [];

  function stop() {
    if (stopped) return;
    stopped = true;
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  }

  function publish() {
    if (stopped || !hasProducts || !hasCategories) return;
    onChange(normalizePublicCatalog(latestProducts, latestCategories, options));
  }

  function fail(error) {
    if (stopped) return;
    stop();
    if (typeof onError === 'function') onError(error);
  }

  unsubscribers.push(onSnapshot(
    productsRef,
    (snapshot) => {
      latestProducts = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
      hasProducts = true;
      publish();
    },
    fail,
  ));
  unsubscribers.push(onSnapshot(
    categoriesRef,
    (snapshot) => {
      latestCategories = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
      hasCategories = true;
      publish();
    },
    fail,
  ));

  return stop;
}
