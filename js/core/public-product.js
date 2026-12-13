import { coverImage, productExtraImages, productImageCount } from './product-gallery.js';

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
    img: coverImage(raw),
    images: productExtraImages(raw),
    imageCount: productImageCount(raw),
    available: raw.available !== false && raw.inStock !== false,
    // The dashboard's "available" checkbox is the only thing that makes a
    // product sold out. A missing field means available, like the admin list.
    soldOut: raw.available === false,
    availableNow: raw.availableNow === true,
    availableQuantity: raw.availableQuantity ?? null,
    visible: raw.visible !== false && raw.published !== false,
    featured: typeof raw.featured === 'boolean' ? raw.featured : undefined,
  };
}
