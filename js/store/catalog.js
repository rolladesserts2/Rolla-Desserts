/**
 * ROLLA DESSERTS — public Firestore catalog adapter.
 *
 * Reads only the public products, categories, and enabled offers. It does not
 * copy or migrate the bundled catalog and an empty collection is returned
 * safely as an empty catalog.
 */

import {
  onSnapshot,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { getCollection, productsRef, categoriesRef, offersRef } from '../core/firestore.js';
import { normalizeOffer } from '../core/offers.js';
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
  let latestOffers = [];
  let hasProducts = false;
  let hasCategories = false;
  let hasOffers = false;
  let stopped = false;
  const unsubscribers = [];

  function stop() {
    if (stopped) return;
    stopped = true;
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  }

  function publish() {
    if (stopped || !hasProducts || !hasCategories || !hasOffers) return;
    onChange({
      ...normalizePublicCatalog(latestProducts, latestCategories, options),
      offers: latestOffers,
    });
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
    query(offersRef, where('enabled', '==', true)),
    (snapshot) => {
      latestOffers = snapshot.docs
        .map((entry) => normalizeOffer({ id: entry.id, ...entry.data() }));
      hasOffers = true;
      publish();
    },
    (error) => {
      if (stopped) return;
      console.error('Active public offers could not be loaded', error);
      latestOffers = [];
      hasOffers = true;
      publish();
    },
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
