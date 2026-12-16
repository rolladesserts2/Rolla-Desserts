/**
 * ROLLA DESSERTS — Available Now page controller.
 *
 * Shows visible products flagged for Available Now with search, sort, and product modal.
 */

import { productWhatsAppLink } from '../core/product-whatsapp.js';
import {
  getAllProducts,
  getAvailableProducts,
  getCategories,
  getCategory,
  filterProducts,
  sortProducts,
  getUI,
  setFirestoreCatalog,
} from '../data/catalog.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { setCartCatalog, setCartOffers, addToCart as addCartItem } from '../store/cart.js';
import { bestProductOffer, offerDiscount } from '../core/offers.js';
import { formatAvailableNowBadge } from '../core/available-products.js';
import { initI18n, t, getLang } from '../store/i18n.js';
import { photoCountLabel, productGallery, productImageCount, resolveImageSrc } from '../core/product-gallery.js';
import { renderModalThumbs, stepPhotoIndex } from '../ui/modal-thumbs.js';
import { createProductReviews } from '../ui/product-reviews.js';

const FALLBACK_IMAGE =
  (/\/preview\//.test(window.location.pathname) ? '../' : '') + 'assets/images/rolla/og-rolla.webp';

let productReviews = null;

let state = {
  products: [],
  categories: [],
  searchQuery: '',
  sortBy: 'name',
  lang: 'en',
  ui: {},
  offers: [],
};

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#39;');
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

function previewCatalog() {
  if (!/\/preview\//.test(window.location.pathname)) return [];
  return getAllProducts().filter((p) => p.visible !== false);
}

function availableProducts() {
  const list = getAvailableProducts();
  return list.length ? list : previewCatalog();
}

function renderProductGrid() {
  const grid = $('#availableGrid');
  if (!grid) return;

  let filtered = state.products;

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name?.en?.toLowerCase().includes(q) ||
        p.name?.ar?.toLowerCase().includes(q) ||
        p.desc?.en?.toLowerCase().includes(q) ||
        p.desc?.ar?.toLowerCase().includes(q),
    );
  }

  filtered = sortProducts(filtered, state.sortBy);

  if (!filtered.length) {
    const message = state.searchQuery ? 'common.noResults' : 'common.noAvailableProducts';
    grid.innerHTML = '<p class="available-empty" role="status">' + esc(t(message, state.lang)) + '</p>';
    return;
  }

  grid.innerHTML = filtered.map((dish, i) => dishCard(dish, i)).join('');
  $$('img', grid).forEach(guardImage);

  $$('.dish-card', grid).forEach((card) => {
    card.addEventListener('click', function () {
      openDish(card.getAttribute('data-dish-id'));
    });
  });

  $$('.dish-cta', grid).forEach((cta) => {
    cta.addEventListener('click', function (event) {
      event.stopPropagation();
      const card = cta.closest('.dish-card');
      const id = card && card.getAttribute('data-dish-id');
      const dish = state.products.find((d) => String(d.id) === String(id));
      if (dish) addCartItem(dish, 1);
    });
  });

  observeReveals();
}

function dishCard(dish, index) {
  const category = getCategory(dish.category);
  const availableBadge = formatAvailableNowBadge(
    state.ui.availableBadge || t('common.availableNow', state.lang),
    dish.availableQuantity,
    state.lang,
  );
  const offer = bestProductOffer(dish, state.offers);
  const discountedPrice = offer
    ? Math.max(0, Number(dish.price) - offerDiscount(dish.price, offer))
    : Number(dish.price);
  const currency = state.lang === 'ar' ? 'ج.م' : 'EGP';
  const price = offer
    ? '<span class="dish-price dish-price--offer"><del>' + esc(money(dish.price, currency)) +
      '</del><strong>' + esc(money(discountedPrice, currency)) + '</strong></span>'
    : '<span class="dish-price">' + esc(money(dish.price, currency)) + '</span>';
  const offerName = offer?.title?.[state.lang] || offer?.title?.en || '';
  const photoCount = productImageCount(dish);
  const photoMeta = photoCount ? photoCountLabel(photoCount, state.lang) : '';
  return (
    '<button type="button" class="dish-card reveal" style="--d:' + (index % 3) * 70 + 'ms" ' +
      'data-dish-id="' + esc(dish.id) + '" aria-label="' + esc(dish.name[state.lang] + ' — ' + availableBadge) + '">' +
      '<span class="dish-media">' +
        '<img src="' + esc(resolveImageSrc(dish.img)) + '" alt="' + esc(dish.name[state.lang]) + '" loading="lazy" width="400" height="300" decoding="async" />' +
        '<span class="dish-badge" aria-hidden="true">' + esc(category ? category.emoji : '🍰') + '</span>' +
        '<span class="available-badge">' + esc(availableBadge) + '</span>' +
      '</span>' +
      '<span class="dish-body">' +
        '<span class="dish-name">' + esc(dish.name[state.lang]) + '</span>' +
        price +
        (offerName ? '<span class="dish-offer-label">' + esc(offerName) + '</span>' : '') +
        '<span class="dish-desc">' + esc(dish.desc[state.lang]) + '</span>' +
        '<span class="dish-foot">' +
          (photoMeta ? '<span class="dish-meta">' + esc(photoMeta) + '</span>' : '<span class="dish-meta"></span>') +
          '<span class="dish-cta">' + esc(state.ui.addToCart || (state.lang === 'ar' ? 'أضف للسلة' : 'Add to cart')) + '</span>' +
        '</span>' +
      '</span>' +
    '</button>'
  );
}

function observeReveals() {
  if (!('IntersectionObserver' in window)) {
    $$('.reveal').forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  $$('.reveal').forEach((item) => {
    if (!item.classList.contains('is-visible')) observer.observe(item);
  });
}

function openDish(id) {
  const dish = state.products.find((d) => String(d.id) === String(id));
  if (!dish) return;

  const modal = $('#dishModal');
  if (!modal) return;

  if (productReviews) productReviews.destroy();
  productReviews = createProductReviews(modal.querySelector('[data-product-reviews]'), { lang: state.lang });
  productReviews.show(dish.id);

  const modalImg = $('#modalImg');
  const modalCat = $('#modalCat');
  const modalTitle = $('#modalTitle');
  const modalWhatsapp = $('#modalWhatsapp');
  const modalUnit = $('#modalUnit');
  const modalTotal = $('#modalTotal');
  const modalIngredients = $('#modalIngredients');
  const modalDesc = $('#modalDesc');
  const qtyValue = $('#qtyValue');
  const thumbsWrap = $('.modal__thumbs', modal);
  let modalImages = [];

  const category = getCategory(dish.category);
  const currency = state.lang === 'ar' ? 'ج.م' : 'EGP';

  if (modalCat) {
    modalCat.innerHTML =
      '<span aria-hidden="true">' + esc(category ? category.emoji : '🍰') + '</span> ' +
      esc(category ? category.name[state.lang] : '');
  }
  if (modalTitle) modalTitle.textContent = dish.name[state.lang];
  if (modalWhatsapp) modalWhatsapp.href = productWhatsAppLink(dish.name[state.lang], state.lang);
  if (modalIngredients) modalIngredients.textContent = dish.ingredients[state.lang];
  if (modalDesc) modalDesc.textContent = dish.desc[state.lang];
  modalImages = productGallery(dish).map(resolveImageSrc);
  if (modalImg) {
    modalImg.src = modalImages[0] || resolveImageSrc(FALLBACK_IMAGE);
    modalImg.alt = dish.name[state.lang];
    guardImage(modalImg);
  }
  renderModalThumbs(thumbsWrap, modalImages, 0, state.lang === 'ar' ? 'صورة' : 'Photo', {
    prev: state.lang === 'ar' ? 'الصورة السابقة' : 'Previous photo',
    next: state.lang === 'ar' ? 'الصورة التالية' : 'Next photo',
  });

  let qty = 1;
  const renderPrice = () => {
    const offer = bestProductOffer(dish, state.offers);
    const unitPrice = offer
      ? Math.max(0, Number(dish.price) - offerDiscount(dish.price, offer))
      : Number(dish.price);
    const offerName = offer?.title?.[state.lang] || offer?.title?.en || '';
    if (modalUnit) {
      modalUnit.textContent = offer
        ? `${offerName}: ${money(dish.price, currency)} → ${money(unitPrice, currency)}`
        : money(dish.price, currency);
    }
    if (modalTotal) modalTotal.textContent = (state.lang === 'ar' ? 'الإجمالي ' : 'Total ') + money(unitPrice * qty, currency);
    if (qtyValue) qtyValue.textContent = qty;
  };
  renderPrice();

  const setPhoto = (index) => {
    if (!modalImages[index]) return;
    if (modalImg) {
      modalImg.src = modalImages[index];
      modalImg.alt = dish.name[state.lang];
      guardImage(modalImg);
    }
    $$('.modal-thumb', modal).forEach((thumb, i) => thumb.classList.toggle('is-active', i === index));
  };

  if (thumbsWrap) {
    thumbsWrap.onclick = (event) => {
      const thumb = event.target.closest('.modal-thumb');
      if (thumb) setPhoto(Number(thumb.dataset.photo));
    };
  }

  const activePhoto = () => Number(modal.querySelector('.modal-thumb.is-active')?.dataset.photo) || 0;

  modal.onclick = (event) => {
    const stepButton = event.target.closest('[data-photo-step]');
    if (!stepButton) return;
    setPhoto(stepPhotoIndex(activePhoto(), Number(stepButton.dataset.photoStep), modalImages.length));
  };

  modal.onkeydown = (event) => {
    if ((event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') || modalImages.length < 2) return;
    setPhoto(stepPhotoIndex(activePhoto(), event.key === 'ArrowRight' ? 1 : -1, modalImages.length));
  };

  const minus = $('#qtyMinus');
  const plus = $('#qtyPlus');
  if (minus) minus.onclick = () => { qty = Math.max(1, qty - 1); renderPrice(); };
  if (plus) plus.onclick = () => { qty = Math.min(99, qty + 1); renderPrice(); };

  const addBtn = $('#modalAdd');
  if (addBtn) {
    addBtn.onclick = () => {
      addToCart(qty, dish);
      closeModal();
    };
  }

  const orderBtn = $('#modalOrder');
  if (orderBtn) {
    orderBtn.onclick = () => {
      closeModal();
      window.location.href = 'cart.html';
    };
  }

  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  lockScroll();
  const closeBtn = $('.modal__close', modal);
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}

function closeModal() {
  const modal = $('#dishModal');
  if (!modal || !modal.classList.contains('is-open')) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  unlockScroll();
  if (productReviews) productReviews.hide();
}

function lockScroll() {
  document.body.classList.add('is-locked');
}

function unlockScroll() {
  document.body.classList.remove('is-locked');
}

function addToCart(amount, dish) {
  const CART_KEY = 'rolla.cart';
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    let cartItems = raw ? JSON.parse(raw).items || [] : [];

    const existing = cartItems.find((item) => item.id === dish.id);
    if (existing) {
      existing.quantity = Math.min(99, (Number(existing.quantity) || 0) + amount);
      existing.category = dish.category;
      existing.price = dish.price;
    } else {
      cartItems.push({
        id: dish.id,
        name: { en: dish.name.en, ar: dish.name.ar },
        price: dish.price,
        image: dish.img,
        category: dish.category,
        quantity: amount,
      });
    }
    window.localStorage.setItem(CART_KEY, JSON.stringify({ items: cartItems, currency: 'EGP' }));
    window.dispatchEvent(new Event('rolla:cart-updated'));

    const badge = $('#cartBadge');
    if (badge) {
      const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
      badge.classList.remove('is-popping');
      void badge.offsetWidth;
      badge.classList.add('is-popping');
    }

    const toast = $('#toast');
    const toastText = $('#toastText');
    if (toast && toastText) {
      toastText.textContent = dish.name[state.lang] + ' × ' + amount + ' ' + state.ui.toastAdded;
      toast.classList.add('is-visible');
      setTimeout(() => toast.classList.remove('is-visible'), 2800);
    }
  } catch (err) {
    console.error('Failed to add to cart', err);
  }
}

function initSearch() {
  const searchInput = $('#availableSearch');
  if (!searchInput) return;

  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.searchQuery = searchInput.value.trim();
      renderProductGrid();
    }, 200);
  });
}

function initSort() {
  const sortSelect = $('#availableSort');
  if (!sortSelect) return;

  sortSelect.addEventListener('change', () => {
    state.sortBy = sortSelect.value;
    renderProductGrid();
  });
}

function applyPublicCatalog(catalog) {
  if (!catalog) return;
  setFirestoreCatalog(catalog);
  state.offers = catalog.offers || [];
  setCartCatalog(catalog.dishes);
  setCartOffers(state.offers);
  state.products = availableProducts();
  renderProductGrid();
}

export function initAvailablePage() {
  initI18n();
  state.lang = getLang();
  state.ui = getUI(state.lang);

  setFirestoreCatalog({ categories: [], dishes: [] });
  state.products = availableProducts();
  state.categories = getCategories();

  initSearch();
  initSort();
  renderProductGrid();

  const modal = $('#dishModal');
  if (modal) {
    $$('[data-close-modal]', modal).forEach((el) => {
      el.addEventListener('click', closeModal);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeModal();
    });
  }

  subscribePublicCatalog(
    applyPublicCatalog,
    () => {
      const grid = $('#availableGrid');
      if (grid) {
        grid.innerHTML = `<p role="status">${state.lang === 'ar' ? 'تعذّر تحميل المنتجات المتاحة.' : 'Available products could not be loaded.'}</p>`;
      }
    },
    { includeHiddenCategoryProducts: true },
  );

  const badge = $('#cartBadge');
  if (badge) {
    const CART_KEY = 'rolla.cart';
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      const cartItems = raw ? JSON.parse(raw).items || [] : [];
      const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    } catch (err) {}
  }

  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
}