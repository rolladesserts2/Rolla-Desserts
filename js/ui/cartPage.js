/**
 * ROLLA DESSERTS — cart and order flow.
 *
 * Renders the live cart, collects delivery details, shows a full review, and
 * creates a real Firestore order only after the customer confirms. Success is
 * displayed only after the write resolves.
 */

import { initI18n, t, getLang } from '../store/i18n.js';
import { earliestOrderDate, formatOrderDate, isValidOrderDate } from '../core/order-date.js';
import {
  addToCart,
  subscribeToCart,
  updateQuantity,
  removeFromCart,
  cartSubtotal,
  cartDiscount,
  cartTotal,
  cartLines,
  setCartOffers,
  setCartCatalog,
  submitOrder,
  buildWhatsAppMessage,
  clearCart,
  applyCoupon,
  appliedCouponCode,
  clearCoupon,
  hasActiveCoupons,
  setCartCoupons,
} from '../store/cart.js';
import { normalizeCode } from '../core/coupons.js';
import { loadCouponSettings } from '../store/store-settings.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { watchAuth, getUserProfile } from '../store/auth.js';
import { geolocationErrorKey, normalizeLocation } from '../store/location.js';
import { reverseGeocode } from '../core/reverse-geocode.js';
import { orderEligibility } from '../store/settings-utils.js';
import { storeSettingsReady } from './site-settings.js';
import { resolveImageSrc } from '../core/product-gallery.js';
import { soldOutLineIds } from '../core/available-products.js';
import { whatsappOrderUrl } from '../core/whatsapp-order.js';
import { SHOP_WHATSAPP } from '../core/product-whatsapp.js';
import { formatOrderNumber } from '../core/order-number.js';
import { askSignIn } from './sign-in-gate.js';
import {
  clearCustomerDetails,
  readCustomerDetails,
  readLastOrder,
  saveOrderToHistory,
  reorderLines,
  saveCustomerDetails,
  saveLastOrder,
} from '../core/customer-memory.js';

initI18n();

let lang = getLang();
let currency = lang === 'ar' ? 'ج.م' : 'EGP';

const emptyEl = document.getElementById('cartEmpty');
const flowEl = document.getElementById('cartFlow');
const linesEl = document.getElementById('cartLines');
const countLabel = document.getElementById('cartCountLabel');
const subtotalEl = document.getElementById('cartSubtotal');
const discountRow = document.getElementById('cartDiscountRow');
const discountEl = document.getElementById('cartDiscount');
const totalEl = document.getElementById('cartTotal');
const cartBarEl = document.getElementById('cartBar');
const cartBarTotalEl = document.getElementById('cartBarTotal');
const cartBarOrderBtn = document.getElementById('cartBarOrder');
const reviewEl = document.getElementById('reviewBox');
const formEl = document.getElementById('customerForm');
const formError = document.getElementById('formError');
const orderError = document.getElementById('orderError');
const confirmCheck = document.getElementById('confirmCheck');
const placeBtn = document.getElementById('placeOrderBtn');
const successEl = document.getElementById('orderSuccess');
const referenceEl = document.getElementById('orderReference');
const whatsappLink = document.getElementById('whatsappLink');
const signInGate = document.getElementById('signInGate');
const confirmWrap = document.getElementById('confirmWrap');
const sendWhatsappBtn = document.getElementById('sendWhatsappBtn');
const whatsappOrderNote = document.getElementById('whatsappOrderNote');
const signInNote = document.getElementById('signInNote');
const signInLink = document.getElementById('cartSignInLink');
const useLocationBtn = document.getElementById('useLocationBtn');
const locationLabel = useLocationBtn?.querySelector('[data-i18n]') || useLocationBtn;
const locationStatus = document.getElementById('locationStatus');
const removeLocationBtn = document.getElementById('removeLocationBtn');
const locationConfirm = document.getElementById('locationConfirm');
const locationConfirmAddress = document.getElementById('locationConfirmAddress');
const locationConfirmHint = document.getElementById('locationConfirmHint');
const locationConfirmYes = document.getElementById('locationConfirmYes');
const locationConfirmNo = document.getElementById('locationConfirmNo');
const couponInput = document.getElementById('couponInput');
const couponApplyBtn = document.getElementById('couponApplyBtn');
const couponStatus = document.getElementById('couponStatus');
const couponRemoveBtn = document.getElementById('couponRemoveBtn');
const storeOrderNotice = document.getElementById('storeOrderNotice');
const reorderCard = document.getElementById('reorderCard');
const reorderSummary = document.getElementById('reorderSummary');
const reorderBtn = document.getElementById('reorderBtn');
const reorderHint = document.getElementById('reorderHint');
const savedDetailsBar = document.getElementById('savedDetailsBar');
const savedDetailsStatus = document.getElementById('savedDetailsStatus');
const clearSavedDetailsBtn = document.getElementById('clearSavedDetailsBtn');

let submitting = false;
let signedIn = false;
let whatsappUrl = '';
let storeSettings = null;
let policyReady = false;
let lastOrder = null;
// Only a location the customer confirmed with "yes" ever reaches the order.
let selectedLocation = null;
let confirmedAddress = '';
let pendingLocation = null;
let pendingLookup = null;
let awaitingLocationConfirm = false;
let locating = false;
let locationMessageKey = '';
let catalogDishes = [];
let soldOutCount = 0;

function money(value) {
  return `${value} ${currency}`;
}

function nameOf(item) {
  const saved = typeof item.name === 'string' ? item.name : item.name?.[lang] || item.name?.en;
  const live = catalogDishes.find((dish) => String(dish.id) === String(item.id))?.name;
  const liveName = live?.[lang] || live?.en;
  const bundled = window.ROLLA_DATA?.dishes?.find((dish) => dish.id === item.id)?.name?.[lang];
  return liveName || (saved && saved !== item.id ? saved : '') || bundled || saved || item.id;
}

function show(el, visible) {
  if (!el) return;
  el.hidden = !visible;
}

function readForm() {
  const data = new FormData(formEl);
  return {
    fullName: String(data.get('fullName') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    address: String(data.get('address') || '').trim(),
    landmark: String(data.get('landmark') || '').trim(),
    notes: String(data.get('notes') || '').trim(),
    requestedDate: String(data.get('requestedDate') || '').trim(),
  };
}

function currentDetails() {
  return {
    ...readForm(),
    ...(selectedLocation ? { location: { ...selectedLocation } } : {}),
  };
}

// The day field starts on tomorrow: orders are placed a day ahead.
const requestedDateInput = formEl ? formEl.elements.requestedDate : null;
if (requestedDateInput) {
  requestedDateInput.min = earliestOrderDate();
  if (!requestedDateInput.value) requestedDateInput.value = earliestOrderDate();
}

function renderLocationState() {
  if (!useLocationBtn || !locationStatus || !removeLocationBtn) return;
  useLocationBtn.hidden = Boolean(selectedLocation) || awaitingLocationConfirm;
  useLocationBtn.disabled = locating;
  useLocationBtn.setAttribute('aria-busy', locating ? 'true' : 'false');
  if (locationLabel) {
    locationLabel.textContent = t(locating ? 'cart.locationLoading' : 'cart.useCurrentLocation');
  }
  locationStatus.hidden = !selectedLocation && !locationMessageKey;
  locationStatus.textContent = selectedLocation
    ? confirmedAddress
      ? `${t('cart.locationSaved')}: ${confirmedAddress}`
      : t('cart.locationSaved')
    : locationMessageKey
      ? t(locationMessageKey)
      : '';
  locationStatus.dataset.state = selectedLocation ? 'saved' : locationMessageKey ? 'error' : '';
  removeLocationBtn.hidden = !selectedLocation;

  if (locationConfirm) locationConfirm.hidden = !awaitingLocationConfirm;
  if (locationConfirmAddress) {
    locationConfirmAddress.textContent = pendingLookup ? pendingLookup.label : '';
  }
  if (locationConfirmHint) {
    locationConfirmHint.textContent = t(
      pendingLookup && pendingLookup.ok ? 'cart.locationConfirmHint' : 'cart.locationCoordinatesHint',
    );
  }
  if (locationConfirmYes) locationConfirmYes.disabled = !pendingLocation;
}

function resetLocationDraft() {
  pendingLocation = null;
  pendingLookup = null;
  awaitingLocationConfirm = false;
}

function requestLocation() {
  if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
    locationMessageKey = 'cart.locationUnsupported';
    renderLocationState();
    return;
  }

  locating = true;
  locationMessageKey = '';
  resetLocationDraft();
  renderLocationState();

  try {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        finishLocationLookup(position);
      },
      (error) => {
        locating = false;
        locationMessageKey = geolocationErrorKey(error?.code);
        renderLocationState();
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  } catch {
    locating = false;
    locationMessageKey = 'cart.locationError';
    renderLocationState();
  }
}

/**
 * The fix is only a draft until the customer reads the address and says yes:
 * a wrong pin is caught here, not by the delivery guy at the door.
 */
async function finishLocationLookup(position) {
  const location = normalizeLocation({
    lat: position?.coords?.latitude,
    lng: position?.coords?.longitude,
    accuracy: position?.coords?.accuracy,
  });

  if (!location) {
    locating = false;
    locationMessageKey = 'cart.locationError';
    renderLocationState();
    return;
  }

  const lookup = await reverseGeocode({ location, lang });
  locating = false;
  pendingLocation = location;
  pendingLookup = lookup;
  awaitingLocationConfirm = true;
  locationMessageKey = '';
  renderLocationState();
  updateOrderPolicy();
  locationConfirm?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function confirmLocation() {
  if (!pendingLocation) return;
  selectedLocation = pendingLocation;
  confirmedAddress = pendingLookup && pendingLookup.ok ? pendingLookup.address.full : '';

  // The written address is what the order carries; the pin rides along with it.
  const addressField = formEl?.elements?.address;
  if (addressField && confirmedAddress) addressField.value = confirmedAddress;

  resetLocationDraft();
  locationMessageKey = '';
  orderError?.classList.remove('is-visible');
  renderLocationState();
  renderReview(currentDetails());
  updateOrderPolicy();
  if (!confirmedAddress) addressField?.focus();
}

function rejectLocation() {
  resetLocationDraft();
  selectedLocation = null;
  confirmedAddress = '';
  locationMessageKey = 'cart.locationRejected';
  renderLocationState();
  renderReview(currentDetails());
  updateOrderPolicy();
  formEl?.elements?.address?.focus();
}

function forgetLocation() {
  selectedLocation = null;
  confirmedAddress = '';
  locationMessageKey = '';
  resetLocationDraft();
  renderLocationState();
  renderReview(currentDetails());
  updateOrderPolicy();
}

function renderCoupon() {
  const code = appliedCouponCode();
  if (couponRemoveBtn) couponRemoveBtn.hidden = !code;
  if (couponInput && code) couponInput.value = code;
  // Like the offers button: no coupon box at all while no code is live.
  const box = document.querySelector('[data-coupon-box]');
  if (box) box.hidden = !code && !hasActiveCoupons();
}

function showCouponStatus(key, tone) {
  if (!couponStatus) return;
  couponStatus.textContent = key ? t(key) : '';
  couponStatus.hidden = !key;
  couponStatus.dataset.tone = tone || '';
}

const COUPON_MESSAGES = {
  unknown: 'cart.couponUnknown',
  expired: 'cart.couponExpired',
  inactive: 'cart.couponExpired',
  empty: 'cart.couponEmpty',
};

let couponBusy = false;

async function submitCoupon() {
  const value = couponInput ? couponInput.value : '';
  if (!normalizeCode(value)) {
    showCouponStatus('cart.couponEmpty', 'error');
    return;
  }
  if (couponBusy) return;
  couponBusy = true;
  if (couponApplyBtn) couponApplyBtn.disabled = true;
  const result = await applyCoupon(value);
  couponBusy = false;
  if (couponApplyBtn) couponApplyBtn.disabled = false;
  if (result.ok) {
    showCouponStatus('cart.couponApplied', 'success');
    renderCoupon();
    render();
    return;
  }
  showCouponStatus(COUPON_MESSAGES[result.reason] || 'cart.couponUnknown', 'error');
  render();
}

couponApplyBtn?.addEventListener('click', submitCoupon);
couponInput?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    submitCoupon();
  }
});
couponRemoveBtn?.addEventListener('click', () => {
  clearCoupon();
  showCouponStatus('', '');
  if (couponInput) couponInput.value = '';
  renderCoupon();
  render();
});

function renderReview(details) {
  if (!reviewEl) return;
  const rows = [
    [t('cart.name'), details.fullName || t('cart.notEntered')],
    [t('cart.phone'), details.phone || t('cart.notEntered')],
    [t('cart.address'), details.address || t('cart.notEntered')],
    [
      t('cart.orderDate'),
      details.requestedDate ? formatOrderDate(details.requestedDate, lang) : t('cart.notEntered'),
    ],
  ];
  if (details.landmark) rows.push([t('cart.landmark'), details.landmark]);
  if (details.notes) rows.push([t('cart.notes'), details.notes]);
  if (cartDiscount() > 0) rows.push([t('cart.discount'), `−${money(cartDiscount())}`]);
  rows.push([t('cart.total'), money(cartTotal())]);

  reviewEl.innerHTML = renderReviewItems() + rows
    .map(
      ([label, value]) =>
        `<div class="cart-review__row"><span class="cart-review__label">${escapeHtml(
          label,
        )}</span><span class="cart-review__value">${escapeHtml(value)}</span></div>`,
    )
    .join('');
}

/** Every line with its photo, so the last look before confirming is the real order. */
function renderReviewItems() {
  const lines = cartLines(lang);
  if (!lines.length) return '';
  const items = lines
    .map((line) => {
      const src = resolveImageSrc(line.image);
      return (
        '<li class="cart-review__item">' +
        `<img class="cart-review__thumb" src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" width="56" height="56" />` +
        '<span class="cart-review__item-body">' +
        `<span class="cart-review__item-name">${escapeHtml(line.name)}</span>` +
        `<span class="cart-review__item-meta">${escapeHtml(String(line.quantity))} × ${escapeHtml(money(line.price))}</span>` +
        '</span>' +
        `<span class="cart-review__item-total">${escapeHtml(money(line.lineTotal))}</span>` +
        '</li>'
      );
    })
    .join('');
  return `<ul class="cart-review__items" aria-label="${escapeHtml(t('cart.reviewItems'))}">${items}</ul>`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


function updateOrderPolicy() {
  if (!storeOrderNotice || !placeBtn) return;
  const policy = policyReady ? orderEligibility(storeSettings, cartTotal()) : null;
  const closed = policy?.reason === 'closed';
  const belowMinimum = policy?.reason === 'minimum';
  const note = policyReady
    ? storeSettings.delivery.areasNote[lang]
    : '';
  const soldOut = soldOutCount > 0;
  const needsLocationConfirm = awaitingLocationConfirm;
  storeOrderNotice.hidden = !closed && !belowMinimum && !soldOut && !note && !needsLocationConfirm;
  storeOrderNotice.textContent = needsLocationConfirm
    ? t('cart.locationConfirmFirst')
    : closed
      ? t('cart.storeClosed')
      : belowMinimum
        ? t('cart.minimumOrder', { amount: money(policy.minimumOrder) })
        : soldOut
          ? t('cart.soldOutNotice')
          : note;
  placeBtn.disabled =
    submitting || !policyReady || closed || belowMinimum || soldOut || needsLocationConfirm;
  placeBtn.hidden = !signedIn;
  if (whatsappLink) whatsappLink.hidden = closed || !signedIn;
}

function render() {
  const { items } = subscribeToCartSnapshot;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  if (!items.length) {
    // The cart empties itself once the order is accepted; keep the receipt on
    // screen instead of dropping the customer back to the empty-cart message.
    const showingReceipt = Boolean(lastOrder) && Boolean(successEl) && !successEl.hidden;
    show(emptyEl, !showingReceipt);
    show(flowEl, false);
    show(successEl, showingReceipt);
    if (countLabel) countLabel.textContent = '';
    soldOutCount = 0;
    renderReorder();
    return;
  }

  show(emptyEl, false);
  show(flowEl, true);
  show(successEl, false);

  if (countLabel) {
    countLabel.textContent =
      lang === 'ar'
        ? `${count} ${count === 1 ? 'صنف' : 'أصناف'}`
        : `${count} ${count === 1 ? 'item' : 'items'}`;
  }

  const lines = cartLines(lang);
  const soldOutIds = new Set(soldOutLineIds(lines, catalogDishes));
  soldOutCount = soldOutIds.size;
  linesEl.innerHTML = lines
    .map((item) => {
      const name = nameOf(item);
      const soldOut = soldOutIds.has(String(item.id));
      const image = item.image
        ? `<img class="cart-line__img" src="${escapeHtml(resolveImageSrc(item.image))}" alt="" loading="lazy" />`
        : `<span class="cart-line__img grid place-items-center text-lg" aria-hidden="true">${
            lang === 'ar' ? '🍰' : '🍰'
          }</span>`;
      return `
        <div class="cart-line${soldOut ? ' cart-line--sold-out' : ''}" data-id="${escapeHtml(item.id)}">
          ${image}
          <div>
            <div class="cart-line__name">${escapeHtml(name)}${
              soldOut ? `<span class="cart-line__sold-out">${escapeHtml(t('cart.soldOut'))}</span>` : ''
            }</div>
            <div class="cart-line__meta">
              <span class="qty-control" style="padding:0.15rem">
                <button type="button" class="qty-btn" data-action="minus" aria-label="${
                  lang === 'ar' ? 'تقليل الكمية' : 'Decrease quantity'
                }">−</button>
                <span class="qty-value" data-role="qty">${item.quantity}</span>
                <button type="button" class="qty-btn qty-btn--plus" data-action="plus" aria-label="${
                  lang === 'ar' ? 'زيادة الكمية' : 'Increase quantity'
                }">+</button>
              </span>
              <span class="ms-2">${
                item.custom
                  ? `<strong>${lang === 'ar' ? 'السعر يتأكد من المحل' : 'Price confirmed by the shop'}</strong>`
                  : `${item.originalPrice > item.price ? `<del>${money(item.originalPrice)}</del> <strong>${money(item.price)}</strong>` : money(item.price)} ${lang === 'ar' ? 'لكل صنف' : 'each'}`
              }</span>
            </div>
          </div>
          <div class="cart-line__side">
            <span class="cart-line__price">${
              item.custom ? (lang === 'ar' ? '—' : '—') : money(item.price * item.quantity)
            }</span>
            <button type="button" class="cart-line__remove" data-action="remove">${
              lang === 'ar' ? 'إزالة' : 'Remove'
            }</button>
          </div>
        </div>`;
    })
    .join('');

  subtotalEl.textContent = money(cartSubtotal());
  discountRow.hidden = cartDiscount() <= 0;
  discountEl.textContent = `−${money(cartDiscount())}`;
  totalEl.textContent = money(cartTotal());
  if (cartBarTotalEl) cartBarTotalEl.textContent = money(cartTotal());
  if (cartBarEl) cartBarEl.hidden = lines.length === 0;

  renderReview(currentDetails());
  renderCoupon();
  updateOrderPolicy();
  renderReorder();
}

function fillTemplate(template, values) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
    template,
  );
}

function reorderSummaryText(order) {
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const items = `${count} ${t(count === 1 ? 'cart.item' : 'cart.items')}`;
  return [t('cart.reorderSummaryLabel'), order.reference, items, money(order.total)]
    .filter(Boolean)
    .join(' · ');
}

function renderReorder() {
  if (!reorderCard) return;
  const order = readLastOrder();
  reorderCard.hidden = !order;
  if (order && reorderSummary) reorderSummary.textContent = reorderSummaryText(order);
}

function showReorderHint(message) {
  if (!reorderHint) return;
  reorderHint.textContent = message;
  reorderHint.hidden = !message;
}

async function reorderLastOrder() {
  if (!(await askSignIn({ host: reorderCard || document.body }))) return;
  const order = readLastOrder();
  if (!order) return;
  const { items, unavailable } = reorderLines(order, catalogDishes);

  if (!items.length) {
    showReorderHint(t('cart.reorderUnavailable'));
    return;
  }

  items.forEach((item) => addToCart(item, item.quantity));
  showReorderHint(
    unavailable > 0
      ? fillTemplate(t('cart.reorderPartial'), { count: items.length, missing: unavailable })
      : t('cart.reorderAdded'),
  );
  if (linesEl) linesEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Keep a local snapshot updated by the subscription.
const subscribeToCartSnapshot = { items: [] };
subscribeToCart((cart) => {
  subscribeToCartSnapshot.items = cart.items;
  render();
});

subscribePublicCatalog(
  (catalog) => {
    catalogDishes = Array.isArray(catalog.dishes) ? catalog.dishes : [];
    setCartCatalog(catalog.dishes);
    setCartOffers(catalog.offers);
  },
  (error) => {
    console.error('Cart offers could not be loaded', error);
    setCartOffers([]);
  },
);

linesEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('.cart-line');
  if (!row) return;
  const id = row.dataset.id;
  const action = button.dataset.action;
  const item = subscribeToCartSnapshot.items.find((entry) => entry.id === id);
  if (!item) return;

  if (action === 'plus') updateQuantity(id, item.quantity + 1);
  else if (action === 'minus') updateQuantity(id, item.quantity - 1);
  else if (action === 'remove') removeFromCart(id);
});

formEl.addEventListener('input', () => {
  formError.classList.remove('is-visible');
  renderReview(currentDetails());
});

if (cartBarOrderBtn) {
  cartBarOrderBtn.addEventListener('click', () => {
    placeBtn?.click();
  });
}

formEl.addEventListener('submit', (event) => {
  event.preventDefault();
  placeOrder();
});

placeBtn.addEventListener('click', placeOrder);
useLocationBtn?.addEventListener('click', requestLocation);
locationConfirmYes?.addEventListener('click', confirmLocation);
locationConfirmNo?.addEventListener('click', rejectLocation);
removeLocationBtn?.addEventListener('click', forgetLocation);
renderLocationState();

/**
 * A resolved location is only a draft until the customer answers the address
 * question, so no order leaves the cart with an unconfirmed pin.
 */
function blockUntilLocationConfirmed() {
  if (!awaitingLocationConfirm) return false;
  if (orderError) {
    orderError.textContent = t('cart.locationConfirmFirst');
    orderError.classList.add('is-visible');
  }
  locationConfirm?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}

function validate(details) {
  if (!details.fullName || !details.phone || !details.address) {
    return t('cart.required');
  }
  if (!details.requestedDate) return t('cart.orderDateRequired');
  if (!isValidOrderDate(details.requestedDate)) {
    return t('cart.orderDateTooSoon', { date: formatOrderDate(earliestOrderDate(), lang) });
  }
  return '';
}

/**
 * Marks the fields the customer still has to fill and puts the cursor in the
 * first one. Before this, a single line at the bottom of the page was the only
 * feedback, and the page stayed where it was.
 */
function flagInvalidFields(details) {
  const missing = [];
  if (!details.fullName) missing.push('fullName');
  if (!details.phone) missing.push('phone');
  if (!details.address) missing.push('address');
  if (!details.requestedDate || !isValidOrderDate(details.requestedDate)) missing.push('requestedDate');
  const fields = formEl ? Array.from(formEl.querySelectorAll('input, textarea, select')) : [];
  fields.forEach((field) => {
    const bad = missing.includes(field.name);
    field.classList.toggle('is-invalid', bad);
    if (bad) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  });
  const first = fields.find((field) => missing.includes(field.name));
  if (first) {
    first.focus({ preventScroll: true });
    first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  return Boolean(first);
}

function clearInvalidFields() {
  if (!formEl) return;
  formEl.querySelectorAll('.is-invalid').forEach((field) => {
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
  });
}

if (formEl) {
  formEl.addEventListener('input', (event) => {
    const field = event.target;
    if (!field || !field.classList || !field.classList.contains('is-invalid')) return;
    if (field.checkValidity && !field.checkValidity()) return;
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
  });
}

function goToSignIn() {
  window.location.href = `sign-in.html?next=cart.html&lang=${lang}`;
}

async function placeOrder() {
  if (submitting) return;
  if (!signedIn) {
    goToSignIn();
    return;
  }
  if (blockUntilLocationConfirmed()) return;
  if (!subscribeToCartSnapshot.items.length) {
    /* Never leave the button doing nothing: say the cart is empty. */
    orderError.textContent = t('cart.emptyTitle');
    orderError.classList.add('is-visible');
    return;
  }
  try {
    await storeSettingsReady;
  } catch (error) {
    /* A settings read that fails must not swallow the click. */
    console.error('Store settings could not be read', error);
    orderError.textContent = t('cart.error');
    orderError.classList.add('is-visible');
    return;
  }
  if (!policyReady || !orderEligibility(storeSettings, cartTotal()).allowed || soldOutCount > 0) {
    updateOrderPolicy();
    return;
  }

  const details = currentDetails();
  const invalid = validate(details);
  if (invalid) {
    formError.textContent = invalid;
    formError.classList.add('is-visible');
    if (!flagInvalidFields(details)) formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  clearInvalidFields();
  formError.classList.remove('is-visible');

  if (!confirmCheck.checked) {
    orderError.textContent = t('cart.confirmRequired');
    orderError.classList.add('is-visible');
    return;
  }
  orderError.classList.remove('is-visible');

  submitting = true;
  placeBtn.disabled = true;
  const label = placeBtn.querySelector('[data-i18n]') || placeBtn;
  const original = label.textContent;
  label.textContent = t('cart.loading');

  try {
    const result = await submitOrder({ ...details, lang });
    lastOrder = result;
    rememberOrder(details, result);
    referenceEl.textContent = formatOrderNumber(result) || result.reference;
    show(flowEl, false);
    show(successEl, true);
    successEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    clearCart();
  } catch (error) {
    orderError.textContent =
      error && error.code === 'empty-cart' ? t('cart.emptyTitle') : t('cart.error');
    orderError.classList.add('is-visible');
    label.textContent = original;
    placeBtn.disabled = false;
    submitting = false;
    updateOrderPolicy();
    return;
  }

  label.textContent = original;
  submitting = false;
  updateOrderPolicy();
}

// Remember this order so the next one is one tap away.

function rememberOrder(details, result) {
  try {
    saveCustomerDetails(details);
    const saved = {
      reference: result.reference,
      orderNumber: result.orderNumber,
      at: new Date().toISOString(),
      total: cartTotal(),
      currency: 'EGP',
      items: cartLines(lang).map((line) => ({
        productId: line.id,
        nameEn: line.nameEn,
        nameAr: line.nameAr,
        price: line.price,
        image: line.image,
        quantity: line.quantity,
      })),
    };
    saveLastOrder(saved);
    saveOrderToHistory(saved);
    renderReorder();
  } catch {
    /* remembering is a convenience; it must never block a real order */
  }
}

function applyAuthState() {
  /* A signed-in customer must never be told to sign in: both the sidebar link
     and the note above the form go away for them. */
  if (signInLink) signInLink.hidden = signedIn;
  if (signInNote) signInNote.hidden = signedIn;
  if (signInGate) signInGate.hidden = signedIn;
  if (confirmWrap) confirmWrap.hidden = !signedIn;
  if (placeBtn) placeBtn.hidden = !signedIn;
  if (whatsappLink) whatsappLink.hidden = !signedIn;
  updateOrderPolicy();
}

/**
 * The WhatsApp path is a real order: the document is written first, then the
 * customer sends the message the site built from that same order.
 */
async function orderViaWhatsApp() {
  if (submitting) return;
  if (!signedIn) {
    goToSignIn();
    return;
  }
  if (blockUntilLocationConfirmed()) return;
  if (!subscribeToCartSnapshot.items.length) return;
  await storeSettingsReady;
  if (!policyReady || !orderEligibility(storeSettings, cartTotal()).allowed || soldOutCount > 0) {
    updateOrderPolicy();
    return;
  }

  const details = currentDetails();
  const invalid = validate(details);
  if (invalid) {
    formError.textContent = invalid;
    formError.classList.add('is-visible');
    if (!flagInvalidFields(details)) formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  clearInvalidFields();
  formError.classList.remove('is-visible');

  if (!confirmCheck.checked) {
    orderError.textContent = t('cart.confirmRequired');
    orderError.classList.add('is-visible');
    return;
  }
  orderError.classList.remove('is-visible');

  submitting = true;
  placeBtn.disabled = true;
  whatsappLink.disabled = true;
  const popup = window.open('about:blank', '_blank');

  try {
    const result = await submitOrder({ ...details, lang, channel: 'whatsapp' });
    lastOrder = result;
    rememberOrder(details, result);

    /* An order is a message to a person: it goes to the shop line with the
       order text, never to the group, which cannot carry a prefilled message. */
    whatsappUrl = whatsappOrderUrl(
      SHOP_WHATSAPP,
      buildWhatsAppMessage({ ...details, reference: result.reference }, lang),
    );

    referenceEl.textContent = formatOrderNumber(result) || result.reference;
    if (sendWhatsappBtn) {
      sendWhatsappBtn.href = whatsappUrl;
      sendWhatsappBtn.hidden = false;
    }
    if (whatsappOrderNote) whatsappOrderNote.hidden = false;
    show(flowEl, false);
    show(successEl, true);
    successEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    clearCart();

    if (popup && !popup.closed) popup.location.href = whatsappUrl;
    else popup?.close?.();
  } catch (error) {
    popup?.close?.();
    orderError.textContent =
      error && error.code === 'auth-required' ? t('cart.signInRequiredNote') : t('cart.error');
    orderError.classList.add('is-visible');
  } finally {
    submitting = false;
    if (whatsappLink) whatsappLink.disabled = false;
    updateOrderPolicy();
  }
}

whatsappLink?.addEventListener('click', (event) => {
  event.preventDefault();
  orderViaWhatsApp();
});

/* The phone's pinned bar carries the same two order actions. It mirrors the
   summary card's WhatsApp button instead of keeping a second copy of the
   order logic, so the two can never disagree. */
const cartBarWhatsappBtn = document.getElementById('cartBarWhatsapp');
if (cartBarWhatsappBtn && whatsappLink) {
  const syncBarWhatsapp = () => {
    cartBarWhatsappBtn.hidden = whatsappLink.hidden;
    cartBarWhatsappBtn.disabled = whatsappLink.disabled;
  };
  new MutationObserver(syncBarWhatsapp).observe(whatsappLink, {
    attributes: true,
    attributeFilter: ['hidden', 'disabled'],
  });
  cartBarWhatsappBtn.addEventListener('click', () => whatsappLink.click());
  syncBarWhatsapp();
}

// A returning customer should not retype what they already told us.
const savedDetails = readCustomerDetails();
if (savedDetails && formEl) {
  const fields = formEl.elements;
  const names = ['fullName', 'phone', 'address', 'landmark', 'requestedDate'];
  if (names.every((name) => !fields[name]?.value)) {
    names.forEach((name) => {
      if (fields[name]) fields[name].value = savedDetails[name] || '';
    });
    if (savedDetailsBar) savedDetailsBar.hidden = false;
    renderReview(currentDetails());
    }
}

clearSavedDetailsBtn?.addEventListener('click', () => {
  clearCustomerDetails();
  if (formEl) {
    ['fullName', 'phone', 'address', 'landmark', 'requestedDate'].forEach((name) => {
      if (formEl.elements[name]) formEl.elements[name].value = '';
    });
  }
  if (savedDetailsBar) savedDetailsBar.hidden = true;
  if (savedDetailsStatus) {
    savedDetailsStatus.textContent = t('cart.savedDetailsCleared');
    savedDetailsStatus.hidden = false;
  }
  renderReview(currentDetails());
});

reorderBtn?.addEventListener('click', reorderLastOrder);
renderReorder();

/* The account's saved addresses: they fill the address box when the profile has
   no plain address of its own, and he can switch between them when there are
   several. A guest never reaches this. */
function escapeAddress(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applySavedAddress(entry) {
  if (!entry || !formEl) return;
  if (formEl.elements.address) formEl.elements.address.value = entry.address || '';
  if (formEl.elements.landmark) formEl.elements.landmark.value = entry.landmark || '';
  renderReview(currentDetails());
}

function renderAddressPicker(addresses, chosenIndex) {
  if (!formEl || !formEl.elements.address || addresses.length < 2) return;
  const host = formEl.elements.address.closest('.field');
  if (!host || !host.parentElement) return;
  let picker = document.getElementById('savedAddressPicker');
  if (!picker) {
    const wrap = document.createElement('div');
    wrap.className = 'field field--full';
    wrap.innerHTML =
      `<label class="field__label" for="savedAddressPicker">${t('cart.savedAddressLabel')}</label>` +
      '<select class="input" id="savedAddressPicker"></select>';
    host.parentElement.insertBefore(wrap, host);
    picker = wrap.querySelector('select');
    picker.addEventListener('change', () => {
      applySavedAddress(addresses[Number(picker.value)]);
    });
  }
  picker.innerHTML = addresses
    .map((entry, index) => `<option value="${index}">${escapeAddress(entry.address)}${entry.landmark ? ` — ${escapeAddress(entry.landmark)}` : ''}</option>`)
    .join('');
  picker.value = String(chosenIndex);
}

// Prefill genuinely available profile data when signed in.
watchAuth(async (user) => {
  signedIn = Boolean(user);
  applyAuthState();
  if (!user) {
    if (signInNote) signInNote.textContent = t('cart.signInRequiredNote');
    return;
  }
  try {
    const profile = await getUserProfile(user.uid);
    if (!profile) return;
    if (!formEl.elements.fullName.value && profile.fullName) {
      formEl.elements.fullName.value = profile.fullName;
    }
    if (!formEl.elements.phone.value && profile.phone) {
      formEl.elements.phone.value = profile.phone;
    }
    if (!formEl.elements.address.value && profile.address) {
      formEl.elements.address.value = profile.address;
    }
    if (!formEl.elements.landmark.value && profile.landmark) {
      formEl.elements.landmark.value = profile.landmark;
    }
    /* A saved address is where he actually lives now: the newest one wins, and
       the box stays editable. */
    const savedAddresses = (Array.isArray(profile.addresses) ? profile.addresses : []).filter((entry) => entry && entry.address);
    if (savedAddresses.length) {
      const newestIndex = savedAddresses.length - 1;
      if (!formEl.elements.address.value) applySavedAddress(savedAddresses[newestIndex]);
      renderAddressPicker(savedAddresses, newestIndex);
    }
    renderReview(currentDetails());
    } catch {
    /* prefill is best-effort only */
  }
});

// Keep the reference visible if the page is refreshed after success.
if (lastOrder && referenceEl) referenceEl.textContent = formatOrderNumber(lastOrder) || lastOrder.reference;

storeSettingsReady.then((settings) => {
  storeSettings = settings;
  policyReady = true;
  render();
});

loadCouponSettings().then((store) => {
  setCartCoupons(store);
  renderCoupon();
  render();
});

document.addEventListener('localechange', () => {
  lang = getLang();
  currency = lang === 'ar' ? 'ج.م' : 'EGP';
  renderLocationState();
  renderReorder();
  render();
});