import { normalizePublicProduct } from './public-product.js';

function localized(value) {
  if (value && typeof value === 'object') {
    return { en: String(value.en || ''), ar: String(value.ar || '') };
  }
  return { en: String(value || ''), ar: String(value || '') };
}

function normalizePublicCategory(raw) {
  return {
    ...raw,
    id: String(raw.id || ''),
    name: localized(raw.name),
    tagline: localized(raw.tagline),
    visible: raw.visible !== false,
  };
}

export function normalizePublicCatalog(products, categories) {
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
