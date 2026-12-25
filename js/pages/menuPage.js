/**
 * ROLLA DESSERTS — full menu page controller.
 *
 * Renders category tabs, searchable / sortable product grid, and the
 * detail modal with quantity selection and add-to-cart action.
 */

import { initI18n, getLang, t } from '../store/i18n.js';
import { loadBestsellers } from '../store/store-settings.js';
import { getMenuEmptyState } from '../core/menu-empty-state.js';
import {
  getAllProducts,
  getCategories,
  filterProducts,
  sortProducts,
  setFirestoreCatalog,
} from '../data/catalog.js';
import { subscribeToCart, addToCart } from '../store/cart.js';
import { askSignIn } from '../ui/sign-in-gate.js';
import { setCartCatalog, setCartOffers } from '../store/cart.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { renderMenuCards, revealCards, initSurfaceChrome } from '../ui/menu-cards.js';
import { productGallery, resolveImageSrc } from '../core/product-gallery.js';
import { renderModalThumbs, stepPhotoIndex } from '../ui/modal-thumbs.js';
import { starsMarkup } from '../core/rating.js';
import { isNewProduct, newBadgeLabel } from '../core/new-badge.js';
import { enablePhotoSwipe } from '../ui/photo-swipe.js';
import { bestProductOffer, isOfferActive, offerDiscount } from '../core/offers.js';
import { isSoldOut } from '../core/available-products.js';
import { createProductReviews } from '../ui/product-reviews.js';
import { productWhatsAppLink } from '../core/product-whatsapp.js';

const FALLBACK_IMAGE = 'assets/images/rolla/og-rolla.webp';

initI18n();

const lang = getLang();
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const searchInput = document.getElementById('menuSearch');
const sortSelect = document.getElementById('menuSort');
const priceSelect = document.getElementById('menuPrice');
const tabsWrap = document.getElementById('menuTabs');
const bodyWrap = document.getElementById('menuBody');
const modal = document.getElementById('dishModal');
const modalImg = document.getElementById('modalImg');
const modalCat = document.getElementById('modalCat');
const modalTitle = document.getElementById('modalTitle');
const modalWhatsapp = document.getElementById('modalWhatsapp');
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
const modalMedia = modal ? modal.querySelector('.modal__media') : null;
const toast = document.getElementById('toast');
const toastText = document.getElementById('toastText');
const reviewsSection = modal ? modal.querySelector('[data-product-reviews]') : null;
const productReviews = createProductReviews(reviewsSection, { lang });

let products = [];
/* The grid paints before the catalogue arrives; until it does, the page shows a
   loading line instead of the "no products" state, which read as an empty shop. */
let catalogLoaded = false;
let modalImages = [];
let state = {
  category: 'all',
  query: '',
  sort: 'name',
  modalDish: null,
  modalQty: 1,
  modalPhoto: 0,
  priceRange: 'all',
  offers: [],
  bestsellers: [],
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
    soldOut: 'Sold out',
    soldOutNotice: 'This item is sold out right now.',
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
    soldOut: 'خلصان',
    soldOutNotice: 'الصنف ده خلصان دلوقتي.',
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

/** The category's real name in the current language, never its raw document id. */
function categoryLabel(categoryId) {
  const id = String(categoryId || '');
  const entry = getCategories().find((category) => category.id === id);
  const fallbackKey = 'menu' + id.charAt(0).toUpperCase() + id.slice(1);
  return entry?.name?.[lang] || state.ui[fallbackKey] || id;
}

/** Two digits, so the index reads as a printed menu: 01, 02, 03… */
function tabNumber(index) {
  return String(index + 1).padStart(2, '0');
}

function categoryCount(categoryId) {
  if (categoryId === 'all') return products.length;
  return products.filter((product) => product.category === categoryId).length;
}

function tabMarkup(label, categoryId, index) {
  return (
    '<span class="menu-tab__num" aria-hidden="true">' + tabNumber(index) + '</span>' +
    '<span class="menu-tab__label">' + esc(label) + '</span>' +
    '<span class="menu-tab__count" aria-hidden="true">' + categoryCount(categoryId) + '</span>'
  );
}

function buildCategoryTabs() {
  const tabsWrap = $('#menuTabs');
  if (!tabsWrap) return;

  const previous = state.category;
  tabsWrap.innerHTML = '';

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

  const entries = [{ id: 'all', label: state.ui.menuAll || 'All' }].concat(
    categories.map((cat) => ({ id: cat, label: categoryLabel(cat) })),
  );

  entries.forEach((entry, index) => {
    const tab = document.createElement('button');
    const active = entry.id === previous;
    tab.type = 'button';
    tab.className = 'menu-tab' + (active ? ' is-active' : '');
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('data-category', entry.id);
    tab.innerHTML = tabMarkup(entry.label, entry.id, index);
    tabsWrap.appendChild(tab);
  });
}

/** One listener for the rail: click, and arrow keys for keyboard readers. */
function bindCategoryTabs() {
  const tabsWrap = $('#menuTabs');
  if (!tabsWrap || tabsWrap.dataset.bound) return;
  tabsWrap.dataset.bound = '1';

  function select(tab) {
    if (!tab) return;
    $$('[data-category]', tabsWrap).forEach((t) => {
      t.classList.toggle('is-active', t === tab);
      t.setAttribute('aria-selected', String(t === tab));
    });
    state.category = tab.dataset.category;
    renderGrid();
  }

  tabsWrap.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-category]');
    if (tab) select(tab);
  });

  tabsWrap.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = $$('[data-category]', tabsWrap);
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    e.preventDefault();
    const rtl = document.documentElement.dir === 'rtl';
    const step = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
    const next = tabs[(current + step + tabs.length) % tabs.length];
    next.focus();
    select(next);
  });
}

/** Price bands for the menu filter, in EGP. */
const PRICE_BANDS = {
  all: () => true,
  under50: (price) => price < 50,
  from50to100: (price) => price >= 50 && price < 100,
  from100to200: (price) => price >= 100 && price < 200,
  over200: (price) => price >= 200,
};

function inPriceBand(dish) {
  const band = PRICE_BANDS[state.priceRange] || PRICE_BANDS.all;
  return band(Number(dish.price) || 0);
}

/* The box banner carries a real product photograph from the catalogue - the
   shop's own picture of what goes in a box - never a stock file. */
function fillBoxPromoPhoto() {
  const img = document.querySelector('[data-box-promo-photo]');
  if (!img || img.getAttribute('src')) return;
  const source = products.find((dish) => dish && dish.img && String(dish.img).trim());
  if (!source) return;
  img.src = resolveImageSrc(source.img);
}

function renderGrid() {
  const filtered = sortProducts(
    filterProducts({
      category: state.category === 'all' ? undefined : state.category,
      query: state.query,
    }).filter(inPriceBand),
    state.sort,
  );

  bodyWrap.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'dish-grid';
  grid.id = 'dishGrid';
  grid.setAttribute('aria-live', 'polite');
  bodyWrap.appendChild(grid);

  if (!filtered.length) {
    if (!catalogLoaded) {
      const loading = document.createElement('div');
      loading.className = 'available-empty';
      loading.setAttribute('role', 'status');
      const message = document.createElement('p');
      message.textContent = t('common.loading', lang);
      loading.appendChild(message);
      grid.appendChild(loading);
      return;
    }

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

  renderMenuCards(filtered, grid, {
    lang,
    currency,
    categories: getCategories(),
    offers: state.offers,
    bestsellers: state.bestsellers,
    ui: state.ui,
  });
  revealCards(grid);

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
  productReviews.show(dish.id);

  modalImages = productGallery(dish).map(resolveImageSrc);
  modalImg.src = modalImages[0] || resolveImageSrc(FALLBACK_IMAGE);
  modalImg.alt = esc(dish.name?.[lang] || dish.name?.en || dish.id);
  guardImage(modalImg);
  renderModalThumbs(thumbsWrap, modalImages, state.modalPhoto, lang === 'ar' ? 'صورة' : 'Photo', {
    prev: lang === 'ar' ? 'الصورة السابقة' : 'Previous photo',
    next: lang === 'ar' ? 'الصورة التالية' : 'Next photo',
  });

  modalCat.textContent = categoryLabel(dish.category);
  modalTitle.textContent = esc(dish.name?.[lang] || dish.name?.en || dish.id);
  if (modalWhatsapp) {
    modalWhatsapp.href = productWhatsAppLink(dish.name?.[lang] || dish.name?.en || dish.id, lang);
  }
  let starsEl = modal ? modal.querySelector('[data-modal-stars]') : null;
  if (modal && !starsEl) {
    starsEl = document.createElement('div');
    starsEl.setAttribute('data-modal-stars', '');
    modalTitle.insertAdjacentElement('afterend', starsEl);
  }
  if (starsEl) {
    starsEl.innerHTML =
      (isNewProduct(dish) ? `<span class="dish-new dish-new--inline">${newBadgeLabel(lang)}</span>` : '') +
      starsMarkup(dish, lang);
  }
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

  const soldOut = isSoldOut(dish);
  modalAdd.disabled = soldOut;
  modalAdd.textContent = soldOut ? state.ui.soldOut : state.ui.addToCart;

  qtyValue.textContent = '1';
  updateModalTotal();

  if (modalMedia) modalMedia.classList.toggle('is-swipable', modalImages.length > 1);
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-locked');
  modalAdd.focus();
}

function closeModal() {
  if (modalMedia) modalMedia.classList.remove('is-swipable', 'is-dragging');
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-locked');
  state.modalDish = null;
  productReviews.hide();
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

async function addToCartFromModal() {
  if (!state.modalDish) return;
  if (isSoldOut(state.modalDish)) {
    showToast(state.ui.soldOutNotice);
    return;
  }
  const host = modal?.querySelector('.modal__actions') || modal || document.body;
  if (!(await askSignIn({ host }))) return;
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
  bindCategoryTabs();
  renderGrid();
  fillBoxPromoPhoto();
  initSurfaceChrome(document.getElementById('menuBody'));

  searchInput?.addEventListener('input', handleSearch);
  sortSelect?.addEventListener('change', handleSort);
  priceSelect?.addEventListener('change', () => {
    state.priceRange = priceSelect.value || 'all';
    renderGrid();
  });

  if (modalMedia) {
    enablePhotoSwipe(modalMedia, {
      isEnabled: () => modalImages.length > 1 && modal.classList.contains('is-open'),
      isRtl: () => document.documentElement.dir === 'rtl' || lang === 'ar',
      getImage: () => modalImg,
      onStep: (step) => switchPhoto(stepPhotoIndex(state.modalPhoto, step, modalImages.length)),
    });
  }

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

  /** The offers button exists only while at least one offer is really active. */
  function syncOffersButton() {
    const button = document.querySelector('[data-offers-cta]');
    if (!button) return;
    button.hidden = !state.offers.some((offer) => isOfferActive(offer));
  }

  subscribePublicCatalog(
    (catalog) => {
      setFirestoreCatalog(catalog);
      state.offers = catalog.offers || [];
      syncOffersButton();
      setCartCatalog(catalog.dishes);
      setCartOffers(state.offers);
      products = getAllProducts();
      catalogLoaded = true;
      buildCategoryTabs();
      renderGrid();
      fillBoxPromoPhoto();
    },
    () => {
      catalogLoaded = true;
      bodyWrap.innerHTML = `<p role="status">${lang === 'ar' ? 'تعذّر تحميل قائمة المنتجات.' : 'The product catalogue could not be loaded.'}</p>`;
    },
  );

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
loadBestsellers().then((list) => {
  state.bestsellers = list;
  renderGrid();
});
