import { selectFeaturedProducts } from '../core/featured-products.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { renderDishCards } from './render.js';
import { loadBestsellers } from '../store/store-settings.js';

const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
const grid = document.getElementById('featuredGrid');
let bestsellers = [];
let lastCatalog = null;

function toggleFeaturedSection(visible) {
  const section = document.getElementById('featured');
  if (section) section.hidden = !visible;
}

function publish(catalog) {
  lastCatalog = catalog;
  const fallbackIds = (window.ROLLA_DATA?.heroSlides || []).map((slide) => slide.dishId);
  const featuredProducts = selectFeaturedProducts(catalog.dishes, fallbackIds);
  toggleFeaturedSection(featuredProducts.length > 0);
  if (grid) {
    renderDishCards(featuredProducts, grid, {
      lang,
      currency: lang === 'ar' ? 'ج.م' : 'EGP',
      categories: catalog.categories,
      offers: catalog.offers,
      bestsellers,
      ui: window.ROLLA_DATA?.ui?.[lang] || {},
    });
  }
  window.dispatchEvent(new CustomEvent('rolla:catalog-updated', {
    detail: { ...catalog, featuredProducts },
  }));
}

if (grid) {
  subscribePublicCatalog(
    publish,
    () => {
      grid.innerHTML = `<p role="status">${lang === 'ar' ? 'تعذّر تحميل المنتجات.' : 'Products could not be loaded.'}</p>`;
      toggleFeaturedSection(true);
      window.dispatchEvent(new CustomEvent('rolla:catalog-updated', {
        detail: { categories: [], dishes: [], featuredProducts: [], error: true },
      }));
    },
  );
}

loadBestsellers().then((list) => {
  bestsellers = list;
  if (lastCatalog) publish(lastCatalog);
});
