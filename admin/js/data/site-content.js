/**
 * ROLLA DESSERTS — published site content for the admin dashboard.
 *
 * The storefront reads the approved `products` and `categories` collections.
 * These selectors remain available for the admin module's normalized view
 * model and never perform Firestore reads or writes themselves.
 *
 * Site content helpers remain read-only; catalogue writes use the dedicated
 * Firestore collection helpers.
 */

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/config/firebase.js';

import { SITE_ID } from '../../../js/store/content.js';

const SITE_REF = doc(db, 'storeSettings', SITE_ID);

const EMPTY = Object.freeze({ categories: [], dishes: [], heroSlides: [], ui: {}, featuredProductIds: [] });

/**
 * Read the published content document.
 * Returns `{ content, publishedAt, error }`; `content` is null when the
 * document does not exist yet, and `error` is set when the read is refused.
 */
export async function readSiteContent() {
  try {
    const snapshot = await getDoc(SITE_REF);
    if (!snapshot.exists()) {
      return { content: null, publishedAt: null, error: null };
    }
    const data = snapshot.data() || {};
    return {
      content: data.content && typeof data.content === 'object' ? data.content : null,
      publishedAt: data.publishedAt || null,
      error: null,
    };
  } catch (error) {
    return { content: null, publishedAt: null, error };
  }
}

/** Categories from the published document, in stored order. */
export function categoriesOf(content) {
  return Array.isArray(content?.categories) ? content.categories : [];
}

/** Every product from the published document, including hidden ones. */
export function dishesOf(content) {
  return Array.isArray(content?.dishes) ? content.dishes : [];
}

/** Products a customer can actually see. */
export function visibleDishesOf(content) {
  return dishesOf(content).filter((dish) => dish && dish.visible !== false);
}

export function featuredIdsOf(content) {
  return Array.isArray(content?.featuredProductIds) ? content.featuredProductIds : [];
}

export function dishById(content, id) {
  return dishesOf(content).find((dish) => dish.id === id) || null;
}

export function categoryById(content, id) {
  return categoriesOf(content).find((category) => category.id === id) || null;
}

export { EMPTY as EMPTY_CONTENT };