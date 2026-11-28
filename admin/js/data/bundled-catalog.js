let bundledCatalogPromise;

function stableId(value) {
  const id = String(value || '').trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('invalid-bundled-catalog-id');
  return id;
}

export function mapBundledCatalog(data) {
  if (!Array.isArray(data?.categories) || !Array.isArray(data?.dishes)) {
    throw new Error('bundled-catalog-unavailable');
  }

  const categoryIds = new Set();
  const categories = data.categories.map((category, sortOrder) => {
    const id = stableId(category.id);
    if (categoryIds.has(id)) throw new Error('duplicate-bundled-category-id');
    categoryIds.add(id);
    return {
      id,
      data: {
        name: { en: String(category.name?.en || ''), ar: String(category.name?.ar || '') },
        emoji: String(category.emoji || ''),
        tagline: { en: String(category.tagline?.en || ''), ar: String(category.tagline?.ar || '') },
        sortOrder,
        visible: true,
      },
    };
  });

  const productIds = new Set();
  const products = data.dishes.map((dish, sortOrder) => {
    const id = stableId(dish.id);
    if (productIds.has(id)) throw new Error('duplicate-bundled-product-id');
    productIds.add(id);
    const imagePath = String(dish.img || '');
    const imagePath2 = String(dish.img2 || '');
    const desc = {
      en: String(dish.desc?.en || ''),
      ar: String(dish.desc?.ar || ''),
    };
    const category = String(dish.category || '');
    const featuredData = {};
    if (dish.featured === true) {
      featuredData.featured = true;
      if (Number.isInteger(dish.featuredOrder) && dish.featuredOrder >= 0) {
        featuredData.featuredOrder = dish.featuredOrder;
      }
    }
    if (dish.featuredBadge && typeof dish.featuredBadge === 'object') {
      const badge = {
        en: String(dish.featuredBadge.en || ''),
        ar: String(dish.featuredBadge.ar || ''),
      };
      if (badge.en || badge.ar) featuredData.featuredBadge = badge;
    }
    return {
      id,
      data: {
        name: { en: String(dish.name?.en || ''), ar: String(dish.name?.ar || '') },
        desc,
        description: desc,
        ingredients: {
          en: String(dish.ingredients?.en || ''),
          ar: String(dish.ingredients?.ar || ''),
        },
        price: Number(dish.price || 0),
        category,
        categoryId: category,
        imagePath,
        imageUrl: imagePath,
        img: imagePath,
        imagePath2,
        imageUrl2: imagePath2,
        img2: imagePath2,
        available: dish.available !== false,
        inStock: dish.available !== false,
        visible: dish.visible !== false,
        published: dish.visible !== false,
        ...featuredData,
        sortOrder,
        sku: String(dish.sku || ''),
      },
    };
  });

  return { categories, products };
}

export function planCatalogImport(catalog, existingCategoryIds = [], existingProductIds = []) {
  const categoryIds = new Set(existingCategoryIds);
  const productIds = new Set(existingProductIds);
  const categories = catalog.categories.filter((record) => !categoryIds.has(record.id));
  const products = catalog.products.filter((record) => !productIds.has(record.id));

  return {
    categories,
    products,
    skippedCategories: catalog.categories.length - categories.length,
    skippedProducts: catalog.products.length - products.length,
  };
}

export async function loadBundledCatalog() {
  if (window.ROLLA_DATA) return window.ROLLA_DATA;
  if (!bundledCatalogPromise) {
    bundledCatalogPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('../../../js/rolla-data.js', import.meta.url).href;
      script.onload = () => {
        if (window.ROLLA_DATA) resolve(window.ROLLA_DATA);
        else reject(new Error('bundled-catalog-unavailable'));
      };
      script.onerror = () => reject(new Error('bundled-catalog-load-failed'));
      document.head.append(script);
    }).catch((error) => {
      bundledCatalogPromise = null;
      throw error;
    });
  }
  return bundledCatalogPromise;
}
