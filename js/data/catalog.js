/**
 * ROLLA DESSERTS — Shared product catalog API.
 *
 * Single source of truth for product/category data across all pages.
 * Reads from window.ROLLA_DATA (bundled defaults) + Firestore storeSettings/site (published).
 */

const FALLBACK_IMAGE = 'assets/images/rolla/og-rolla.jpg';

let catalogData = null;
let publishedContent = null;

function getBaseData() {
  if (!catalogData) {
    catalogData = window.ROLLA_DATA || {
      categories: [],
      dishes: [],
      heroSlides: [],
      ui: { en: {}, ar: {} },
    };
  }
  return catalogData;
}

function getPublishedContent() {
  return publishedContent;
}

function setPublishedContent(content) {
  publishedContent = content;
  if (content?.dishes) {
    const base = getBaseData();
    base.dishes = content.dishes.filter((dish) => dish && dish.visible !== false);
  }

  function setFirestoreCatalog(catalog) {
    const base = getBaseData();
    base.categories = Array.isArray(catalog?.categories) ? catalog.categories : [];
    base.dishes = Array.isArray(catalog?.dishes)
      ? catalog.dishes.filter((dish) => dish && dish.visible !== false)
      : [];
    catalogData = base;
    return base;
  }
  if (content?.categories) {
    const base = getBaseData();
    base.categories = content.categories;
  }
  if (content?.heroSlides) {
    const base = getBaseData();
    base.heroSlides = content.heroSlides;
  }
}

function getAllProducts() {
  return getBaseData().dishes || [];
}

function getAvailableProducts() {
  return getAllProducts().filter((p) => p.available !== false);
}

function getFeaturedProducts() {
  const base = getBaseData();
  const featuredIds = base.featuredProductIds || [];
  if (!featuredIds.length) {
    return getAllProducts()
      .filter((p) => p.featured === true)
      .sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
  }
  return featuredIds
    .map((id) => getProduct(id))
    .filter(Boolean);
}

function getProduct(id) {
  return getAllProducts().find((p) => p.id === id) || null;
}

function getCategories() {
  return getBaseData().categories || [];
}

function getCategory(id) {
  return getCategories().find((c) => c.id === id) || null;
}

function filterProducts({ category, query, availableOnly = false, featuredOnly = false, visibleOnly = true } = {}) {
  let result = getAllProducts();

  if (visibleOnly) {
    result = result.filter((p) => p.visible !== false);
  }
  if (availableOnly) {
    result = result.filter((p) => p.available !== false);
  }
  if (featuredOnly) {
    result = result.filter((p) => p.featured === true);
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
        p.desc?.en?.toLowerCase().includes(q) ||
        p.desc?.ar?.toLowerCase().includes(q) ||
        p.ingredients?.en?.toLowerCase().includes(q) ||
        p.ingredients?.ar?.toLowerCase().includes(q),
    );
  }
  return result;
}

function sortProducts(items, sortBy) {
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
    case 'featured':
      sorted.sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
      break;
    default:
      break;
  }
  return sorted;
}

function getHeroSlides() {
  return getBaseData().heroSlides || [];
}

function getUI(lang) {
  const base = getBaseData();
  return base.ui?.[lang] || base.ui?.en || {};
}

function normalizeDish(dish) {
  return {
    ...dish,
    available: dish.available !== false,
    visible: dish.visible !== false,
    featured: dish.featured === true,
    featuredOrder: Number.isFinite(dish.featuredOrder) ? dish.featuredOrder : 0,
    sku: dish.sku || '',
  };
}

export {
  getAllProducts,
  getAvailableProducts,
  getFeaturedProducts,
  getProduct,
  getCategories,
  getCategory,
  filterProducts,
  sortProducts,
  getHeroSlides,
  getUI,
  getPublishedContent,
  setPublishedContent,
  setFirestoreCatalog,
  normalizeDish,
};