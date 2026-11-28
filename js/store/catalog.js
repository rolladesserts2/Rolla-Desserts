/**
 * ROLLA DESSERTS — public Firestore catalog adapter.
 *
 * Reads only the approved products and categories collections. It does not
 * copy or migrate the bundled catalog and an empty collection is returned
 * safely as an empty catalog.
 */

import { onSnapshot } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { getCollection, productsRef, categoriesRef } from '../core/firestore.js';

function localized(value, fallbackEn = '', fallbackAr = '') {
  if (value && typeof value === 'object') {
    return { en: String(value.en || fallbackEn || ''), ar: String(value.ar || fallbackAr || '') };
  }
  return { en: String(value || fallbackEn || ''), ar: String(value || fallbackAr || '') };
}

export function normalizePublicProduct(raw) {
  const name = localized(raw.name, raw.nameEn, raw.nameAr);
  const desc = localized(raw.desc || raw.description, raw.descriptionEn, raw.descriptionAr);
  return {
    ...raw,
    id: String(raw.id || ''),
    name,
    desc,
    ingredients: localized(raw.ingredients),
    category: raw.categoryId || raw.category || '',
    price: Number(raw.price || 0),
    img: [raw.img, raw.imageUrl, raw.imagePath].find((value) => /^data:image\//i.test(String(value || '')))
      || raw.imagePath || raw.imageUrl || raw.img || '',
    img2: raw.imagePath2 || raw.imageUrl2 || raw.img2 || '',
    available: raw.available !== false && raw.inStock !== false,
    availableNow: raw.availableNow === true,
    visible: raw.visible !== false && raw.published !== false,
    featured: raw.featured === true,
  };
}

export function normalizePublicCategory(raw) {
  return {
    ...raw,
    id: String(raw.id || ''),
    name: localized(raw.name),
    tagline: localized(raw.tagline),
    visible: raw.visible !== false,
  };
}

function normalizePublicCatalog(products, categories) {
  const allCategories = categories
    .map(normalizePublicCategory)
    .sort((a, b) => {
      const orderA = Number.isFinite(a.sortOrder) ? a.sortOrder : Number.MAX_SAFE_INTEGER;
      const orderB = Number.isFinite(b.sortOrder) ? b.sortOrder : Number.MAX_SAFE_INTEGER;
      return orderA - orderB || a.id.localeCompare(b.id);
    });
  const hiddenCategoryIds = new Set(allCategories.filter((category) => category.visible === false).map((category) => category.id));
  return {
    categories: allCategories.filter((category) => category.visible !== false),
    dishes: products
      .map(normalizePublicProduct)
      .filter((product) => !hiddenCategoryIds.has(product.category)),
    error: null,
  };
}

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

export function subscribePublicCatalog(onChange, onError) {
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
    onChange(normalizePublicCatalog(latestProducts, latestCategories));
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
