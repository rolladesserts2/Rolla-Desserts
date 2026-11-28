export function normalizeAdminProduct(product) {
  const imageValues = [product.img, product.imageUrl, product.imagePath];
  const embeddedImage = imageValues.find((value) => /^data:image\//i.test(String(value || '')));
  const orderIsStored = Object.hasOwn(product, 'featuredOrder')
    && product.featuredOrder !== null
    && product.featuredOrder !== '';
  return {
    ...product,
    id: String(product.id || ''),
    name: product.name && typeof product.name === 'object'
      ? product.name
      : { en: product.nameEn || '', ar: product.nameAr || '' },
    desc: product.desc && typeof product.desc === 'object'
      ? product.desc
      : product.description && typeof product.description === 'object'
        ? product.description
        : { en: product.descriptionEn || '', ar: product.descriptionAr || '' },
    category: product.categoryId || product.category || '',
    img: embeddedImage || product.imagePath || product.imageUrl || product.img || '',
    price: Number(product.price || 0),
    available: product.available !== false && product.inStock !== false,
    visible: product.visible !== false && product.published !== false,
    availableNow: product.availableNow === true,
    featured: product.featured === true,
    featuredOrder: orderIsStored
      && Number.isInteger(Number(product.featuredOrder))
      && Number(product.featuredOrder) >= 0
      ? Number(product.featuredOrder)
      : null,
  };
}

export function buildFeaturedProductFields({ featured, featuredOrder, badgeEn, badgeAr }) {
  const order = String(featuredOrder ?? '').trim();
  return {
    featured: featured === true,
    featuredOrder: order === '' ? null : Number(order),
    featuredBadge: {
      en: String(badgeEn || '').trim(),
      ar: String(badgeAr || '').trim(),
    },
  };
}
