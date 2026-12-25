import { selectFeaturedProducts } from '../core/featured-products.js';
import { selectAvailableNowProducts } from '../core/available-products.js';
import { normalizeBestsellers } from '../core/bestsellers.js';
import { bestProductOffer } from '../core/offers.js';
import { resolveImageSrc } from '../core/product-gallery.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { renderDishCards } from './render.js';
import { loadBestsellers } from '../store/store-settings.js';

/* The home page's three product surfaces read the same public catalog:
   the Featured row (with its tabs), the Available Now preview, and the
   little strip of pieces inside the Build your box panel. Nothing here
   writes data - it only decides which products each surface shows. */

const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const grid = document.getElementById('featuredGrid');
const tabsBar = document.getElementById('featTabs');
const availSection = document.getElementById('availableNow');
const availGrid = document.getElementById('homeAvailGrid');
const availSearch = document.getElementById('homeAvailSearch');
const availSort = document.getElementById('homeAvailSort');
const boxStrip = document.getElementById('homeBoxStrip');

const AVAIL_PREVIEW_COUNT = 6;
const BOX_STRIP_COUNT = 4;

const state = {
  catalog: { dishes: [], categories: [], offers: [] },
  bestsellers: [],
  tab: 'featured',
  search: '',
  sort: 'name',
};

function ui() {
  return window.ROLLA_DATA?.ui?.[lang] || {};
}

function cardOptions(catalog) {
  return {
    lang,
    currency,
    categories: catalog.categories,
    offers: catalog.offers,
    bestsellers: state.bestsellers,
    ui: ui(),
  };
}

function toggleFeaturedSection(visible) {
  const section = document.getElementById('featured');
  if (section) section.hidden = !visible;
}

function visibleDishes() {
  return (state.catalog.dishes || []).filter((dish) => dish && dish.visible !== false);
}

function featuredList() {
  const fallbackIds = (window.ROLLA_DATA?.heroSlides || []).map((slide) => slide.dishId);
  return selectFeaturedProducts(state.catalog.dishes, fallbackIds);
}

function offerList() {
  const offers = state.catalog.offers || [];
  return visibleDishes().filter((dish) => bestProductOffer(dish, offers));
}

function bestsellerList() {
  const ranked = normalizeBestsellers(state.bestsellers);
  const byId = new Map(visibleDishes().map((dish) => [String(dish.id), dish]));
  return ranked.map((entry) => byId.get(String(entry.productId))).filter(Boolean);
}

function listForTab(tab) {
  if (tab === 'offer') return offerList();
  if (tab === 'best') return bestsellerList();
  return featuredList();
}

function paintTabs() {
  if (!tabsBar) return;
  const counts = {
    featured: featuredList().length,
    offer: offerList().length,
    best: bestsellerList().length,
  };
  let shown = 0;
  tabsBar.querySelectorAll('[data-feat-tab]').forEach((button) => {
    const tab = button.dataset.featTab;
    const has = counts[tab] > 0;
    button.hidden = !has;
    if (has) shown += 1;
    const active = tab === state.tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  if (!counts[state.tab]) {
    state.tab = counts.featured ? 'featured' : counts.offer ? 'offer' : counts.best ? 'best' : 'featured';
    paintTabs();
    return;
  }
  /* One tab is not a choice: the row only appears when there is something to switch between. */
  tabsBar.hidden = shown < 2;
}

function paintFeatured() {
  const list = listForTab(state.tab);
  toggleFeaturedSection(list.length > 0);
  if (!grid) return;
  if (!list.length) {
    grid.innerHTML = '';
    return;
  }
  renderDishCards(list, grid, cardOptions(state.catalog));
}

function sortProducts(list) {
  const sorted = list.slice();
  if (state.sort === 'priceAsc') sorted.sort((a, b) => Number(a.price) - Number(b.price));
  else if (state.sort === 'priceDesc') sorted.sort((a, b) => Number(b.price) - Number(a.price));
  else {
    sorted.sort((a, b) => {
      const left = (a.name?.[lang] || a.name?.en || '').toLowerCase();
      const right = (b.name?.[lang] || b.name?.en || '').toLowerCase();
      return left.localeCompare(right);
    });
  }
  return sorted;
}

function paintAvailable() {
  if (!availSection || !availGrid) return;
  let list = selectAvailableNowProducts(state.catalog.dishes);
  const query = state.search.trim().toLowerCase();
  if (query) {
    list = list.filter((dish) =>
      ['en', 'ar'].some((key) => String(dish.name?.[key] || '').toLowerCase().includes(query) ||
        String(dish.desc?.[key] || '').toLowerCase().includes(query)),
    );
  }
  list = sortProducts(list);
  const total = list.length;
  availSection.hidden = total === 0;
  if (!total) {
    availGrid.innerHTML = '';
    return;
  }
  renderDishCards(list.slice(0, AVAIL_PREVIEW_COUNT), availGrid, cardOptions(state.catalog));
}

function paintBoxStrip() {
  if (!boxStrip) return;
  const picks = featuredList().slice(0, BOX_STRIP_COUNT);
  boxStrip.innerHTML = picks
    .map((dish) => {
      const src = resolveImageSrc(dish.img || 'assets/images/rolla/og-rolla.webp');
      return `<img src="${src}" alt="" loading="lazy" decoding="async" />`;
    })
    .join('');
}

function paint(catalog) {
  state.catalog = catalog;
  paintTabs();
  paintFeatured();
  paintAvailable();
  paintBoxStrip();
  window.dispatchEvent(new CustomEvent('rolla:catalog-updated', {
    detail: { ...catalog, featuredProducts: featuredList() },
  }));
}

if (tabsBar) {
  tabsBar.addEventListener('click', (event) => {
    const button = event.target.closest('[data-feat-tab]');
    if (!button || button.hidden) return;
    const tab = button.dataset.featTab;
    if (tab === state.tab) return;
    state.tab = tab;
    paintTabs();
    paintFeatured();
  });
}

if (availSearch) {
  availSearch.addEventListener('input', () => {
    state.search = availSearch.value;
    paintAvailable();
  });
}

if (availSort) {
  availSort.addEventListener('change', () => {
    state.sort = availSort.value;
    paintAvailable();
  });
}

subscribePublicCatalog(
  paint,
  () => {
    if (grid) {
      grid.innerHTML = `<p role="status">${lang === 'ar' ? 'تعذّر تحميل المنتجات.' : 'Products could not be loaded.'}</p>`;
    }
    toggleFeaturedSection(true);
    window.dispatchEvent(new CustomEvent('rolla:catalog-updated', {
      detail: { categories: [], dishes: [], featuredProducts: [], error: true },
    }));
  },
);

loadBestsellers().then((list) => {
  state.bestsellers = list;
  paintTabs();
  paintFeatured();
});
