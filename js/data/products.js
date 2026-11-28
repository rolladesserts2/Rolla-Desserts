/**
 * ROLLA DESSERTS — Product catalog data (frontend-only).
 *
 * This module provides the catalog management API used by the admin dashboard
 * and storefront pages. It contains no product records: the catalog starts
 * empty and is populated only through the admin interface (or a future backend
 * integration). No products, categories, prices, or business information are
 * invented here.
 *
 * IMPORTANT: No Firebase connection is made. apiKey is not configured in
 * js/config/firebase.js, so this frontend-only layer is used until a backend
 * is explicitly authorized and connected.
 */

const STORAGE_KEY = 'rolla.products';
let catalog = [];

/**
 * Load catalog from localStorage.
 */
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        catalog = parsed;
      }
    }
  } catch {
    // ignore; keep empty catalog
  }
}

/**
 * Save catalog to localStorage.
 */
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // storage unavailable
  }
}

loadFromStorage();

export function getAllProducts() {
  return catalog;
}

export function getAvailableProducts() {
  return catalog.filter((p) => p.available);
}

export function getProduct(id) {
  return catalog.find((p) => p.id === id);
}

export function getFeaturedProducts() {
  return catalog.filter((p) => p.available && p.featured);
}

export function getBestSellers() {
  return catalog.filter((p) => p.available && p.bestSeller);
}

export function getCategory(id) {
  return undefined;
}

export function getCategories() {
  return [];
}

export function filterProducts({ category, query, availableOnly = true } = {}) {
  let result = catalog;
  if (availableOnly) {
    result = result.filter((p) => p.available);
  }
  if (category) {
    result = result.filter((p) => p.category === category);
  }
  if (query) {
    const q = query.toLowerCase();
    result = result.filter(
      (p) =>
        p.name?.en?.toLowerCase().includes(q) ||
        p.name?.ar?.toLowerCase().includes(q) ||
        p.description?.en?.toLowerCase().includes(q) ||
        p.description?.ar?.toLowerCase().includes(q),
    );
  }
  return result;
}

export function sortProducts(items, sortBy) {
  const sorted = [...items];
  switch (sortBy) {
    case 'name':
      sorted.sort((a, b) => String(a.name?.en ?? '').localeCompare(String(b.name?.en ?? '')));
      break;
    case 'priceAsc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'priceDesc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    default:
      break;
  }
  return sorted;
}

export function saveProducts(nextCatalog) {
  catalog = nextCatalog;
  persist();
  return catalog;
}

export function updateProduct(id, changes) {
  const idx = catalog.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  catalog[idx] = { ...catalog[idx], ...changes };
  persist();
  return catalog[idx];
}

export function deleteProduct(id) {
  const idx = catalog.findIndex((p) => p.id === id);
  if (idx === -1) return false;
  const removed = catalog.splice(idx, 1)[0];
  persist();
  return removed;
}

export function addProduct(product) {
  const next = {
    id: product.id || `product-${Date.now()}`,
    ...product,
    available: Boolean(product.available),
    featured: Boolean(product.featured),
    bestSeller: Boolean(product.bestSeller),
    variations: product.variations || [],
  };
  catalog.push(next);
  persist();
  return next;
}
