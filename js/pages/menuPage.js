/**
 * ROLLA DESSERTS — full menu page controller.
 *
 * Renders category tabs, searchable / sortable product grid, and the
 * detail modal with quantity selection and add-to-cart action.
 */

import { initI18n, getLang } from '../store/i18n.js';
import { getMenuEmptyState } from '../core/menu-empty-state.js';
import {
  getAllProducts,
  getCategories,
  filterProducts,
  sortProducts,
  setFirestoreCatalog,
} from '../data/catalog.js';
import { subscribeToCart, addToCart } from '../store/cart.js';
import { setCartCatalog, setCartOffers } from '../store/cart.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { renderDishCards } from '../ui/render.js';
import { productGallery } from '../core/product-gallery.js';
import { renderModalThumbs, stepPhotoIndex } from '../ui/modal-thumbs.js';
import { bestProductOffer, offerDiscount } from '../core/offers.js';

const FALLBACK_IMAGE = 'assets/images/rolla/og-rolla.webp';

initI18n();

const lang = getLang();
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const searchInput = document.getElementById('menuSearch');
const sortSelect = document.getElementById('menuSort');
const tabsWrap = document.getElementById('menuTabs');
const bodyWrap = document.getElementById('menuBody');
const modal = document.getElementById('dishModal');
const modalImg = document.getElementById('modalImg');
const modalCat = document.getElementById('modalCat');
const modalTitle = document.getElementById('modalTitle');
const modalUnit = document.getElementById('modalUnit');
const modalTotal = document.getElementById('modalTotal');
const modalIngredients = document.getElementById('modalIngredients');
const modalDesc = document.getElementById('modalDesc');
const modalAdd = document.getElementById('modalAdd');
const modalOrder = document.getElementById('modalOrder');
const qtyValue = document.getElementById('qtyValue');
const qtyMinus = document.getElementById('qtyMinus');
const qtyPlus = document.getElementById('qtyPlus');
const thumbsWrap = modal ? modal.querySelector('.modal__thumbs') : null;
const toast = document.getElementById('toast');
const toastText = document.getElementById('toastText');

let products = [];
let modalImages = [];
let catalogState = 'loading';
let stopCatalog = null;
let catalogTimer = null;
const CATALOG_TIMEOUT_MS = 12000;
const CATALOG_CACHE_KEY = 'rolla:public-catalog:v1';
let cachedPayload = null;
let state = {
  category: 'all',
  query: '',
  sort: 'name',
  modalDish: null,
  modalQty: 1,
  modalPhoto: 0,
  offers: [],
};

const ui = {
  en: {
    menuAll: 'All',
    menuRolls: 'Rolls',
    menuPancakes: 'Mini Pancakes',
    menuCrepes: 'Crepes',
    menuWaffles: 'Waffles',
    menuShakes: 'Milkshakes',
    searchPlaceholder: 'Search the menu...',
    sortName: 'Sort by Name',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    addToCart: 'Add to Cart',
    goToCart: 'Go to Cart',
    unit: 'EGP',
    total: 'Total',
    ingredients: 'Ingredients & Specs',
    description: 'Description',
    quantity: 'Quantity',
    addedToCart: 'added to your cart',
    viewCart: 'View Cart',
  },
  ar: {
    menuAll: 'الكل',
    menuRolls: 'رولات',
    menuPancakes: 'ميني بان كيك',
    menuCrepes: 'كريب',
    menuWaffles: 'وافل',
    menuShakes: 'ميلك شيك',
    searchPlaceholder: 'ابحث في القائمة...',
    sortName: 'الترتيب حسب الاسم',
    sortPriceAsc: 'السعر: من الأقل للأعلى',
    sortPriceDesc: 'السعر: من الأعلى للأقل',
    addToCart: 'أضف للسلة',
    goToCart: 'اذهب إلى السلة',
    unit: 'ج.م',
    total: 'الإجمالي',
    ingredients: 'المكونات والتفاصيل',
    description: 'الوصف',
    quantity: 'الكمية',
    addedToCart: 'أُضيف إلى سلتك',
    viewCart: 'عرض السلة',
  },
};

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '"\'');
}

function $(sel, scope) {
  return (scope || document).querySelector(sel);
}

function $$(sel, scope) {
  return Array.prototype.slice.call((scope || document).querySelectorAll(sel));
}

function guardImage(img) {
  if (!img || img.dataset.guarded) return;
  img.dataset.guarded = '1';
  img.addEventListener('error', function handle() {
    if (img.dataset.fallback) return;
    img.dataset.fallback = '1';
    img.src = FALLBACK_IMAGE;
  });
}

function money(value, currency) {
  return value + ' ' + currency;
}

function detectLang() {
  const root = document.documentElement;
  const lang = (root.getAttribute('lang') || 'en').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en';
  return lang;
}

function buildCategoryTabs() {
  const tabsWrap = $('#menuTabs');
  if (!tabsWrap) return;

  tabsWrap.innerHTML = '';
  if (!products.length) return;

  const allTab = document.createElement('button');
  allTab.type = 'button';
  allTab.className = 'menu-tab is-active';
  allTab.setAttribute('role', 'tab');
  allTab.setAttribute('aria-selected', 'true');
  allTab.setAttribute('data-category', 'all');
  allTab.innerHTML = '<span>' + esc(state.ui.menuAll || 'All') + '</span>';

  const productCategories = products
    .map((p) => p.category)
    .filter((c, i, a) => a.indexOf(c) === i);

  const orderedCategories = ['rolls', 'pancakes', 'crepes', 'waffles', 'shakes'];
  const configuredCategories = getCategories()
    .map((category) => category.id)
    .filter((categoryId) => productCategories.includes(categoryId));
  const categories = configuredCategories.length
    ? [...configuredCategories, ...productCategories.filter((categoryId) => !configuredCategories.includes(categoryId))]
    : productCategories.sort((a, b) => orderedCategories.indexOf(a) - orderedCategories.indexOf(b));

  categories.forEach((cat) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'menu-tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    tab.setAttribute('data-category', cat);
    const category = getCategories().find((entry) => entry.id === cat);
    const label = category?.name?.[lang] || state.ui['menu' + cat.charAt(0).toUpperCase() + cat.slice(1)] || cat;
    tab.innerHTML = '<span>' + esc(label) + '</span>';
    tabsWrap.appendChild(tab);
  });

  tabsWrap.insertBefore(allTab, tabsWrap.firstChild);

  tabsWrap.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-category]');
    if (!tab) return;
    $$('[data-category]', tabsWrap).forEach((t) => {
      t.classList.toggle('is-active', t === tab);
      t.setAttribute('aria-selected', t === tab);
    });
    state.category = tab.dataset.category;
    renderGrid();
  });
}

function applyCatalog(catalog) {
  setFirestoreCatalog(catalog);
  state.offers = catalog.offers || [];
  setCartCatalog(catalog.dishes);
  setCartOffers(state.offers);
  products = getAllProducts();
  buildCategoryTabs();
  renderGrid();
}

function readCachedCatalog() {
  cachedPayload = null;
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.dishes) || !Array.isArray(parsed.categories)) return null;
    cachedPayload = raw;
    return {
      categories: parsed.categories,
      dishes: parsed.dishes,
      offers: Array.isArray(parsed.offers) ? parsed.offers : [],
    };
  } catch (error) {
    return null;
  }
}

function writeCachedCatalog(catalog) {
  try {
    const payload = JSON.stringify({
      categories: catalog.categories || [],
      dishes: catalog.dishes || [],
      offers: catalog.offers || [],
    });
    if (payload === cachedPayload) return;
    localStorage.setItem(CATALOG_CACHE_KEY, payload);
    cachedPayload = payload;
  } catch (error) {
    /* Storage can be full or blocked; the menu still works without the cache. */
  }
}

function renderCatalogStatus() {
  bodyWrap.innerHTML = '';

  const status = document.createElement('div');
  status.className = 'available-empty';
  status.setAttribute('role', 'status');

  const message = document.createElement('p');
  message.textContent = catalogState === 'error'
    ? (lang === 'ar' ? 'تعذّر تحميل قائمة المنتجات.' : 'The product catalogue could not be loaded.')
    : (lang === 'ar' ? 'جارٍ تحميل القائمة…' : 'Loading the menu…');
  status.appendChild(message);

  if (catalogState === 'error') {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-ghost btn-sm mt-4';
    retry.textContent = lang === 'ar' ? 'إعادة المحاولة' : 'Try again';
    retry.addEventListener('click', () => startCatalog());
    status.appendChild(retry);
  }

  bodyWrap.appendChild(status);
}

function startCatalog() {
  if (typeof stopCatalog === 'function') stopCatalog();
  clearTimeout(catalogTimer);

  const cached = readCachedCatalog();
  const hadCache = Boolean(cached);

  if (hadCache) {
    catalogState = 'ready';
    applyCatalog(cached);
  } else {
    catalogState = 'loading';
    renderGrid();
    catalogTimer = setTimeout(() => {
      if (catalogState !== 'loading') return;
      catalogState = 'error';
      renderGrid();
    }, CATALOG_TIMEOUT_MS);
  }

  stopCatalog = subscribePublicCatalog(
    (catalog) => {
      clearTimeout(catalogTimer);
      catalogState = 'ready';
      applyCatalog(catalog);
      setTimeout(() => writeCachedCatalog(catalog), 0);
    },
    (error) => {
      clearTimeout(catalogTimer);
      console.error('Public catalogue could not be loaded', error);
      if (hadCache) return;
      catalogState = 'error';
      renderGrid();
    },
  );
}

function renderGrid() {
  if (catalogState !== 'ready') {
    renderCatalogStatus();
    return;
  }

  const filtered = sortProducts(filterProducts({
    category: state.category === 'all' ? undefined : state.category,
    query: state.query,
  }), state.sort);

  bodyWrap.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'dish-grid';
  grid.id = 'dishGrid';
  grid.setAttribute('aria-live', 'polite');
  bodyWrap.appendChild(grid);

  if (!filtered.length) {
    const emptyState = getMenuEmptyState(
      state.query,
      searchInput?.value.trim() || state.query,
      lang,
      products.length > 0,
    );
    const empty = document.createElement('div');
    empty.className = 'available-empty';
    empty.setAttribute('role', 'status');

    if (emptyState.type === 'search') {
      const message = document.createElement('p');
      message.textContent = emptyState.message;
      empty.appendChild(message);

      const clearButton = document.createElement('button');
      clearButton.type = 'button';
      clearButton.className = 'btn btn-ghost btn-sm mt-4';
      clearButton.textContent = emptyState.clearLabel;
      clearButton.addEventListener('click', () => {
        state.query = '';
        if (searchInput) searchInput.value = '';
        renderGrid();
        searchInput?.focus();
      });
      empty.appendChild(clearButton);
    } else if (emptyState.type === 'catalog') {
      const title = document.createElement('h2');
      title.className = 'text-lg font-semibold text-zinc-200';
      title.textContent = emptyState.title;
      empty.appendChild(title);

      const detail = document.createElement('p');
      detail.className = 'mt-2';
      detail.textContent = emptyState.detail;
      empty.appendChild(detail);
    } else {
      const message = document.createElement('p');
      message.textContent = emptyState.message;
      empty.appendChild(message);
    }

    grid.appendChild(empty);
    return;
  }

  renderDishCards(filtered, grid, {
    lang,
    currency,
    categories: getCategories(),
    offers: state.offers,
    ui: state.ui,
  });

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.dish-card');
    if (!card) return;
    const dishId = card.dataset.id;
    const dish = products.find((p) => p.id === dishId);
    if (dish) openModal(dish);
  });
}

function openModal(dish) {
  state.modalDish = dish;
  state.modalQty = 1;
  state.modalPhoto = 0;

  modalImages = productGallery(dish);
  modalImg.src = modalImages[0] || FALLBACK_IMAGE;
  modalImg.alt = esc(dish.name?.[lang] || dish.name?.en || dish.id);
  guardImage(modalImg);
  renderModalThumbs(thumbsWrap, modalImages, state.modalPhoto, lang === 'ar' ? 'صورة' : 'Photo', {
    prev: lang === 'ar' ? 'الصورة السابقة' : 'Previous photo',
    next: lang === 'ar' ? 'الصورة التالية' : 'Next photo',
  });

  modalCat.textContent = dish.category;
  modalTitle.textContent = esc(dish.name?.[lang] || dish.name?.en || dish.id);
  const offer = bestProductOffer(dish, state.offers);
  const discountedPrice = offer
    ? Math.max(0, Number(dish.price) - offerDiscount(dish.price, offer))
    : Number(dish.price);
  const offerTitle = offer?.title?.[lang] || offer?.title?.en || '';
  modalUnit.textContent = offer
    ? `${offerTitle}: ${money(dish.price, state.ui.unit || currency)} → ${money(discountedPrice, state.ui.unit || currency)}`
    : money(dish.price, state.ui.unit || currency);
  modalTotal.textContent = '';
  modalIngredients.textContent = esc(dish.ingredients?.[lang] || dish.ingredients?.en || '');
  modalDesc.textContent = esc(dish.desc?.[lang] || dish.desc?.en || '');

  qtyValue.textContent = '1';
  updateModalTotal();

  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-locked');
  modalAdd.focus();
}

function closeModal() {
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-locked');
  state.modalDish = null;
}

function updateModalTotal() {
  if (!state.modalDish) return;
  const offer = bestProductOffer(state.modalDish, state.offers);
  const unitPrice = offer
    ? Math.max(0, Number(state.modalDish.price) - offerDiscount(state.modalDish.price, offer))
    : Number(state.modalDish.price);
  const total = unitPrice * state.modalQty;
  modalTotal.textContent = state.ui.total + ': ' + money(total, state.ui.unit || currency);
}

function changeQty(delta) {
  const next = state.modalQty + delta;
  if (next < 1 || next > 99) return;
  state.modalQty = next;
  qtyValue.textContent = String(next);
  updateModalTotal();
}

function switchPhoto(index) {
  if (!state.modalDish) return;
  if (!modalImages[index]) return;
  state.modalPhoto = index;
  modalImg.src = modalImages[index];
  guardImage(modalImg);
  $$('.modal-thumb', modal).forEach((t, i) => {
    t.classList.toggle('is-active', i === index);
    if (i === index) t.setAttribute('aria-current', 'true');
    else t.removeAttribute('aria-current');
  });
}

function addToCartFromModal() {
  if (!state.modalDish) return;
  addToCart(state.modalDish, state.modalQty);
  showToast(state.ui.addedToCart || 'Added to cart');
  closeModal();
}

function goToCartFromModal() {
  closeModal();
  window.location.href = 'cart.html';
}

function showToast(message) {
  toastText.textContent = message;
  toast.classList.add('is-visible');
  setTimeout(() => toast.classList.remove('is-visible'), 2500);
}

function handleSearch() {
  state.query = searchInput.value.trim();
  renderGrid();
}

function handleSort() {
  state.sort = sortSelect.value;
  renderGrid();
}

function init() {
  setFirestoreCatalog({ categories: [], dishes: [] });
  products = getAllProducts();
  state.ui = ui[lang];

  if (searchInput) searchInput.placeholder = state.ui.searchPlaceholder || ui.en.searchPlaceholder;
  if (sortSelect) {
    sortSelect.innerHTML =
      '<option value="name">' + esc(state.ui.sortName) + '</option>' +
      '<option value="priceAsc">' + esc(state.ui.sortPriceAsc) + '</option>' +
      '<option value="priceDesc">' + esc(state.ui.sortPriceDesc) + '</option>';
  }

  buildCategoryTabs();
  renderGrid();

  searchInput?.addEventListener('input', handleSearch);
  sortSelect?.addEventListener('change', handleSort);

  modalAdd?.addEventListener('click', addToCartFromModal);
  modalOrder?.addEventListener('click', goToCartFromModal);

  qtyMinus?.addEventListener('click', () => changeQty(-1));
  qtyPlus?.addEventListener('click', () => changeQty(1));

  thumbsWrap?.addEventListener('click', (event) => {
    const thumb = event.target.closest('.modal-thumb');
    if (!thumb) return;
    switchPhoto(Number(thumb.dataset.photo));
  });

  modal?.addEventListener('click', (event) => {
    const stepButton = event.target.closest('[data-photo-step]');
    if (!stepButton) return;
    switchPhoto(stepPhotoIndex(state.modalPhoto, Number(stepButton.dataset.photoStep), modalImages.length));
  });

  startCatalog();

  modal?.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-close-modal]')) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeModal();
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && modalImages.length > 1) {
      switchPhoto(stepPhotoIndex(state.modalPhoto, e.key === 'ArrowRight' ? 1 : -1, modalImages.length));
    }
  });

  // Set year in footer
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

export function initMenuPage() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
