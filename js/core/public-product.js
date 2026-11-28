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
    availableQuantity: raw.availableQuantity ?? null,
    visible: raw.visible !== false && raw.published !== false,
    featured: typeof raw.featured === 'boolean' ? raw.featured : undefined,
  };
}
