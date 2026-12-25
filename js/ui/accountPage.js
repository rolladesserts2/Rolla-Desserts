/**
 * ROLLA DESSERTS — customer account page.
 */

import { initI18n, t, getLang } from '../store/i18n.js';
import { readOrderHistory, reorderLines } from '../core/customer-memory.js';
import { formatOrderNumber } from '../core/order-number.js';
import { addToCart } from '../store/cart.js';
import { askSignIn } from './sign-in-gate.js';
import { favourites } from '../core/favourites.js';
import { MAX_PHOTO_CHARS, normalizeAddresses } from '../core/user-profile.js';
import { reverseGeocode } from '../core/reverse-geocode.js';
import { geolocationErrorKey } from '../store/location.js';
import { pointsBalance } from '../core/loyalty-points.js';
import { getUserOrders } from '../store/auth.js';
import { auth } from '../store/firebase.js';
import { resolveImageSrc } from '../core/product-gallery.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import {
  watchAuth,
  getUserProfile,
  saveUserProfile,
  signOutUser,
  deleteUserProfile,
  deleteAuthUser,
  reauthenticateWithPassword,
  isOwner,
  formatOrderDate,
  orderTotal,
} from '../store/auth.js';

initI18n();

const lang = getLang();
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const signedOutEl = document.getElementById('signedOut');
const signedInEl = document.getElementById('signedIn');
/* The page head and the identity card sit outside the signed-in column so the
   layout can place them where the design wants them; they follow the same
   signed-in state as the rest. */
const accountHeadEl = document.getElementById('accountHead');
const signedInSideEl = document.getElementById('signedInSide');
const ownerNavLink = document.getElementById('ownerNavLink');

const profileForm = document.getElementById('profileForm');
const usernameField = document.getElementById('usernameField');
const fullNameInput = document.getElementById('fullName');
const phoneInput = document.getElementById('phone');
const addressInput = document.getElementById('address');
const landmarkInput = document.getElementById('landmark');
const profileMsg = document.getElementById('profileMsg');
const profileError = document.getElementById('profileError');
const profileSave = document.getElementById('profileSave');

const ordersLoading = document.getElementById('ordersLoading');
const ordersError = document.getElementById('ordersError');
const ordersList = document.getElementById('ordersList');
const ordersEmpty = document.getElementById('ordersEmpty');
const signOutBtn = document.getElementById('signOutBtn');

const STATUS_KEYS = {
  pending: 'account.statusPending',
  confirmed: 'account.statusConfirmed',
  preparing: 'account.statusPreparing',
  outfordelivery: 'account.statusOutForDelivery',
  'out-for-delivery': 'account.statusOutForDelivery',
  completed: 'account.statusCompleted',
  cancelled: 'account.statusCancelled',
  canceled: 'account.statusCancelled',
};

function money(value) {
  return `${value} ${currency}`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusLabel(status) {
  const key = STATUS_KEYS[String(status || '').toLowerCase()];
  return key ? t(key) : String(status || '—');
}

function statusClass(status) {
  const value = String(status || '').toLowerCase();
  if (value === 'pending') return 'badge badge--pending';
  if (value === 'confirmed') return 'badge badge--confirmed';
  if (value === 'preparing') return 'badge badge--preparing';
  if (value === 'outfordelivery' || value === 'out-for-delivery') return 'badge badge--outfordelivery';
  if (value === 'completed') return 'badge badge--completed';
  if (value === 'cancelled' || value === 'canceled') return 'badge badge--cancelled';
  return 'badge';
}

/** The device-order labels live here, so a cached dictionary cannot blank them. */
const DEVICE_COPY = {
  ar: {
    ordersSub: 'الطلبات اللي بتتعمل من المتصفح ده بتتحفظ على الجهاز نفسه. لو مسحت بيانات المتصفح، القايمة دي بتتمسح معاها.',
    noOrders: 'لسه مفيش طلبات على الجهاز ده',
    noOrdersText: 'أول طلب تعمله من المتصفح ده هيظهر هنا بالأصناف والإجمالي.',
    statusAt: 'محفوظ على الجهاز',
    reorder: 'اطلب تاني',
    reorderPartial: 'اتضاف {count} صنف، و{missing} مش متاحين دلوقتي.',
    reorderUnavailable: 'الأصناف دي مش متاحة دلوقتي.',
  },
  en: {
    ordersSub: 'Orders placed from this browser are saved on this device. Clearing your browser data removes this list.',
    noOrders: 'No orders on this device yet',
    noOrdersText: 'The first order you place from this browser will show up here with its items and total.',
    statusAt: 'Saved on this device',
    reorder: 'Order again',
    reorderPartial: 'Added {count}; {missing} are unavailable right now.',
    reorderUnavailable: 'Those items are unavailable right now.',
  },
};
const copy = DEVICE_COPY[lang === 'ar' ? 'ar' : 'en'];

function paintDeviceCopy() {
  const sub = document.querySelector('[data-i18n="account.ordersSub"]');
  if (sub) sub.textContent = copy.ordersSub;
  const emptyTitle = document.querySelector('[data-i18n="account.noOrders"]');
  if (emptyTitle) emptyTitle.textContent = copy.noOrders;
  const emptyText = document.querySelector('[data-i18n="account.noOrdersText"]');
  if (emptyText) emptyText.textContent = copy.noOrdersText;
}

function orderItemText(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  return items
    .map((item) => {
      const name = lang === 'ar' ? item.nameAr || item.nameEn : item.nameEn || item.nameAr;
      return `${escapeHtml(name || item.productId)} × ${item.quantity}`;
    })
    .join(' · ');
}

/** The orders this browser placed. Nothing here is read from the server. */
function renderHistory() {
  paintDeviceCopy();
  const orders = readOrderHistory();
  ordersLoading.hidden = true;
  ordersError.classList.remove('is-visible');
  ordersList.innerHTML = '';

  if (!orders.length) {
    ordersEmpty.hidden = false;
    return;
  }
  ordersEmpty.hidden = true;

  ordersList.innerHTML = orders
    .map(
      (order) => `
        <article class="order-card">
          <div class="order-card__head">
            <span class="order-card__ref">${escapeHtml(formatOrderNumber(order) || order.reference || '—')}</span>
            <span class="badge">${escapeHtml(copy.statusAt)}</span>
          </div>
          <div class="order-card__date">${escapeHtml(formatOrderDate(order.at, lang))}</div>
          <div class="order-card__items">${orderItemText(order) || '—'}</div>
          <div class="order-card__foot">
            <span class="order-card__total">${money(order.total)}</span>
            <button type="button" class="btn btn-ghost btn-sm" data-reorder="${escapeHtml(
              order.reference || '',
            )}">${escapeHtml(copy.reorder)}</button>
          </div>
        </article>`,
    )
    .join('');
}

let catalogDishes = [];

async function reorderFromHistory(reference) {
  if (!(await askSignIn({ host: ordersError?.parentElement || document.body }))) return;
  const order = readOrderHistory().find((entry) => entry.reference === reference);
  if (!order) return;
  const { items, unavailable } = reorderLines(order, catalogDishes);
  if (!items.length) {
    ordersError.textContent = copy.reorderUnavailable;
    ordersError.classList.add('is-visible');
    return;
  }
  items.forEach((item) => addToCart(item, item.quantity));
  ordersError.classList.remove('is-visible');
  if (unavailable > 0) {
    ordersError.textContent = copy.reorderPartial
      .split('{count}')
      .join(String(items.length))
      .split('{missing}')
      .join(String(unavailable));
    ordersError.classList.add('is-visible');
    setTimeout(() => window.location.assign('cart.html'), 1400);
    return;
  }
  window.location.assign('cart.html');
}

ordersList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-reorder]');
  if (!button) return;
  reorderFromHistory(button.dataset.reorder);
});

subscribePublicCatalog(
  (catalog) => {
    catalogDishes = Array.isArray(catalog.dishes) ? catalog.dishes : [];
  },
  () => {
    catalogDishes = [];
  },
);

/** The list is read from this device, so there is nothing to wait for. */
function loadOrders() {
  try {
    renderHistory();
  } catch (error) {
    ordersLoading.hidden = true;
    ordersError.textContent = t('account.loadError', lang);
    ordersError.classList.add('is-visible');
  }
}

function fillProfile(profile, user = null) {
  const authUsername = String(user?.email || '').split('@')[0];
  usernameField.value = profile?.username || authUsername || '';
  fullNameInput.value = profile?.fullName || user?.displayName || '';
  phoneInput.value = profile?.phone || '';
  addressInput.value = profile?.address || '';
  landmarkInput.value = profile?.landmark || '';
}

let currentUid = null;
let profileLoad = 0;

/* Points: one point per 10 EGP paid on delivered orders, 100 points = 50 EGP off.
   A balance that could not be read is said to be unavailable, never shown as zero. */
async function paintPoints(uid) {
  const balanceEl = document.getElementById('pointsBalance');
  const ruleEl = document.getElementById('pointsRule');
  if (!balanceEl) return;
  /* Points belong to an account: a signed-out visitor sees no card at all,
     rather than a balance that cannot exist. */
  const card = balanceEl.closest('.store-card');
  if (card) card.hidden = !uid;
  if (!uid) return;
  let balance = pointsBalance({ orders: [], lang, available: false });
  if (uid) {
    try {
      balance = pointsBalance({ orders: await getUserOrders(uid), lang });
    } catch {
      balance = pointsBalance({ orders: [], lang, available: false });
    }
  }
  balanceEl.textContent = balance.label;
  balanceEl.classList.toggle('is-unavailable', !balance.available);
  if (ruleEl) ruleEl.textContent = balance.rule;
}

/* A profile write fired in the first moments of a new session can be refused.
   The sign-up page leaves the details here so they are written for certain once
   the account page has a settled session. */
async function finishPendingProfile(uid) {
  let pending = null;
  try {
    const raw = sessionStorage.getItem('rollaPendingProfile');
    if (raw) pending = JSON.parse(raw);
  } catch {
    pending = null;
  }
  if (!pending || !pending.username) return;
  /* Write it, read it back, and only forget it once the document really has
     the name and username. */
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await saveUserProfile(uid, pending);
      const saved = await getUserProfile(uid);
      if (saved && saved.username) {
        sessionStorage.removeItem('rollaPendingProfile');
        return;
      }
    } catch (error) {
      console.error('The pending profile details could not be saved', error);
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
}

watchAuth(async (user) => {
  const loadId = ++profileLoad;
  if (!user) {
    signedInEl.hidden = true;
    if (accountHeadEl) accountHeadEl.hidden = true;
    if (signedInSideEl) signedInSideEl.hidden = true;
    signedOutEl.hidden = false;
    if (ownerNavLink) ownerNavLink.hidden = true;
    currentUid = null;
    fillProfile(null);
    paintPoints(null);
    return;
  }

  currentUid = user.uid;
  await finishPendingProfile(user.uid);
  paintPoints(user.uid);
  signedOutEl.hidden = true;
  signedInEl.hidden = false;
  if (accountHeadEl) accountHeadEl.hidden = false;
  if (signedInSideEl) signedInSideEl.hidden = false;
  profileError.classList.remove('is-visible');
  profileMsg.classList.remove('is-visible');
  fillProfile(null, user);

  try {
    const profile = await getUserProfile(user.uid);
    if (loadId !== profileLoad || currentUid !== user.uid) return;
    if (profile) {
      fillProfile(profile, user);
    } else {
      fillProfile(null, user);
    }
  } catch {
    if (loadId !== profileLoad || currentUid !== user.uid) return;
    profileError.textContent = t('common.error', lang);
    profileError.classList.add('is-visible');
  }

  loadOrders();

  try {
    if (await isOwner(user)) {
      ownerNavLink.hidden = false;
    }
  } catch {
    /* owner link is optional */
  }
});

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUid) return;

  profileError.classList.remove('is-visible');
  profileMsg.classList.remove('is-visible');

  const payload = {
    username: usernameField.value.trim(),
    fullName: fullNameInput.value.trim(),
    phone: phoneInput.value.trim(),
    address: addressInput.value.trim(),
    landmark: landmarkInput.value.trim(),
  };

  if (!payload.fullName || !payload.phone) {
    profileError.textContent = t('common.required', lang);
    profileError.classList.add('is-visible');
    return;
  }

  const original = profileSave.querySelector('[data-i18n]') || profileSave;
  const previous = original.textContent;
  original.textContent = t('common.saving', lang);
  profileSave.disabled = true;

  try {
    await saveUserProfile(currentUid, payload);
    profileMsg.textContent = t('account.profileSaved', lang);
    profileMsg.classList.add('is-visible');
  } catch {
    profileError.textContent = t('common.error', lang);
    profileError.classList.add('is-visible');
  } finally {
    original.textContent = previous;
    profileSave.disabled = false;
  }
});

signOutBtn.addEventListener('click', async () => {
  try {
    await signOutUser();
    window.location.href = 'index.html';
  } catch {
    profileError.textContent = t('common.error', lang);
    profileError.classList.add('is-visible');
  }
});
/* --------------------------------------------------------------------------
   Favourites — saved on this device, priced from the live catalogue.
   -------------------------------------------------------------------------- */

const favouritesList = document.getElementById('favouritesList');
const favouritesEmpty = document.getElementById('favouritesEmpty');

function favouriteDish(id) {
  return catalogDishes.find((dish) => String(dish.id) === String(id));
}

function escapeFav(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderFavourites() {
  if (!favouritesList) return;
  const dishes = favourites()
    .list()
    .map(favouriteDish)
    .filter(Boolean);
  favouritesList.innerHTML = dishes
    .map((dish) => {
      const name = dish.name?.[lang] || dish.name?.en || dish.id;
      return `<article class="fav-card">
        <img class="fav-card__img" src="${escapeFav(resolveImageSrc(dish.img))}" alt="" loading="lazy" decoding="async" width="72" height="72" />
        <div class="fav-card__body">
          <p class="fav-card__name">${escapeFav(name)}</p>
          <p class="fav-card__price">${escapeFav(String(dish.price))} ${currency}</p>
        </div>
        <div class="fav-card__actions">
          <button type="button" class="btn btn-primary btn-sm" data-fav-cart="${escapeFav(dish.id)}">${t('account.addToCart', lang)}</button>
          <button type="button" class="fav-card__remove" data-fav="${escapeFav(dish.id)}" aria-pressed="true" aria-label="${t('account.favouriteRemove', lang)}">♥</button>
        </div>
      </article>`;
    })
    .join('');
  if (favouritesEmpty) favouritesEmpty.hidden = dishes.length > 0;
  favouritesList.hidden = dishes.length === 0;
}

favourites().subscribe(renderFavourites);
subscribePublicCatalog(
  (catalog) => {
    catalogDishes = Array.isArray(catalog.dishes) ? catalog.dishes : [];
    renderFavourites();
  },
  () => renderFavourites(),
);

favouritesList?.addEventListener('click', async (event) => {
  const remove = event.target.closest('[data-fav]');
  if (remove) {
    event.preventDefault();
    favourites().remove(remove.getAttribute('data-fav'));
    return;
  }
  const add = event.target.closest('[data-fav-cart]');
  if (!add) return;
  const dish = favouriteDish(add.getAttribute('data-fav-cart'));
  if (!dish) return;
  if (!(await askSignIn({ host: add.parentElement || document.body }))) return;
  addToCart(dish, 1);
  window.location.assign('cart.html');
});

/* --------------------------------------------------------------------------
   Photo, invite code and the notifications preference.
   -------------------------------------------------------------------------- */

const photoInput = document.getElementById('profilePhotoInput');
const photoImg = document.getElementById('profilePhoto');
const photoFallback = document.getElementById('profilePhotoFallback');
const photoRemove = document.getElementById('profilePhotoRemove');
const photoMsg = document.getElementById('profilePhotoMsg');
const notificationsToggle = document.getElementById('notificationsToggle');
const notificationsMsg = document.getElementById('notificationsMsg');

function paintPhoto(photo) {
  const value = String(photo || '');
  if (photoImg) {
    photoImg.hidden = !value;
    if (value) photoImg.src = value;
  }
  if (photoFallback) photoFallback.hidden = Boolean(value);
  if (photoRemove) photoRemove.hidden = !value;
}

/** A profile photo lives in the profile document, so it is shrunk first. */
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read-failed'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('decode-failed'));
      image.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        const side = Math.min(image.width, image.height);
        context.drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

photoInput?.addEventListener('change', async () => {
  const file = photoInput.files && photoInput.files[0];
  if (!file || !currentUid) return;
  photoMsg.hidden = true;
  try {
    const photo = await compressPhoto(file);
    if (photo.length > MAX_PHOTO_CHARS) {
      photoMsg.textContent = t('account.photoTooBig', lang);
      photoMsg.hidden = false;
      return;
    }
    await saveUserProfile(currentUid, { photo });
    paintPhoto(photo);
  } catch {
    photoMsg.textContent = t('common.error', lang);
    photoMsg.hidden = false;
  } finally {
    photoInput.value = '';
  }
});

photoRemove?.addEventListener('click', async () => {
  if (!currentUid) return;
  try {
    await saveUserProfile(currentUid, { photo: '' });
    paintPhoto('');
  } catch {
    photoMsg.textContent = t('common.error', lang);
    photoMsg.hidden = false;
  }
});



notificationsToggle?.addEventListener('change', async () => {
  if (!currentUid) return;
  const wanted = notificationsToggle.checked;
  notificationsToggle.disabled = true;
  try {
    await saveUserProfile(currentUid, { notifications: wanted });
    notificationsMsg.textContent = t('account.notificationsSaved', lang);
    notificationsMsg.hidden = false;
  } catch {
    notificationsToggle.checked = !wanted;
    notificationsMsg.hidden = true;
  } finally {
    notificationsToggle.disabled = false;
  }
});

/* The photo, the invite code and the switch follow the signed-in customer. */
watchAuth(async (user) => {
  if (!user) {
    paintPhoto('');
    return;
  }
  try {
    const profile = await getUserProfile(user.uid);
    if (!profile) {
      paintPhoto('');
      return;
    }
    paintPhoto(profile.photo);
    if (notificationsToggle) notificationsToggle.checked = profile.notifications === true;
  } catch {
    paintPhoto('');
  }
});

/* --------------------------------------------------------------------------
   Saved addresses and delete account.
   -------------------------------------------------------------------------- */

const addressListEl = document.getElementById('addressList');
const addressEmpty = document.getElementById('addressEmpty');
const addressForm = document.getElementById('addressForm');
const addressNewInput = document.getElementById('addressNew');
const addressLandmarkInput = document.getElementById('addressLandmark');
const addressMsg = document.getElementById('addressMsg');
const useLocationBtn = document.getElementById('useMyLocation');
const deleteStart = document.getElementById('deleteAccount');
const deleteConfirmBox = document.getElementById('deleteConfirm');
const deleteConfirmBtn = document.getElementById('deleteAccountConfirm');
const deleteCancelBtn = document.getElementById('deleteAccountCancel');
const deleteMsg = document.getElementById('deleteMsg');

let savedAddresses = [];
/* The fix behind the address being typed, kept only until it is saved. */
let addressLocation = null;

function paintAddresses() {
  if (!addressListEl) return;
  addressListEl.innerHTML = savedAddresses
    .map(
      (entry) => `<div class="addr-row">
        <span class="addr-row__body">
          <span class="addr-row__line">${escapeFav(entry.address)}</span>
          ${entry.landmark ? `<span class="addr-row__landmark">${escapeFav(entry.landmark)}</span>` : ''}
        </span>
        <button type="button" class="addr-row__remove" data-addr-remove="${escapeFav(entry.id)}">${t('account.addressRemove', lang)}</button>
      </div>`,
    )
    .join('');
  if (addressEmpty) addressEmpty.hidden = savedAddresses.length > 0;
}

async function saveAddresses(next) {
  if (!currentUid) return;
  savedAddresses = normalizeAddresses(next);
  await saveUserProfile(currentUid, { addresses: savedAddresses });
  paintAddresses();
}

useLocationBtn?.addEventListener('click', async () => {
  addressMsg.hidden = true;
  if (!navigator.geolocation) {
    addressMsg.textContent = t('cart.locationUnsupported', lang);
    addressMsg.hidden = false;
    return;
  }
  const label = useLocationBtn.textContent;
  useLocationBtn.disabled = true;
  useLocationBtn.textContent = t('cart.locationLoading', lang);
  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      });
    });
    addressLocation = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
    };
    const result = await reverseGeocode({ location: addressLocation, lang });
    if (result.ok && result.address) {
      if (addressNewInput) addressNewInput.value = result.address.full;
      if (addressLandmarkInput && !addressLandmarkInput.value.trim() && result.address.area) {
        addressLandmarkInput.value = result.address.area;
      }
    } else {
      /* The fix is real, the street name is not: say so and let him type it. */
      addressMsg.textContent = t('account.locationAddressUnknown', lang);
      addressMsg.hidden = false;
    }
    addressNewInput?.focus();
  } catch (error) {
    addressLocation = null;
    addressMsg.textContent = t(geolocationErrorKey(error && error.code), lang);
    addressMsg.hidden = false;
  } finally {
    useLocationBtn.disabled = false;
    useLocationBtn.textContent = label;
  }
});

addressForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUid) return;
  const address = (addressNewInput?.value || '').trim();
  addressMsg.hidden = true;
  if (!address) {
    addressMsg.textContent = t('account.addressNeeded', lang);
    addressMsg.hidden = false;
    return;
  }
  const landmark = (addressLandmarkInput?.value || '').trim();
  const next = [
    ...savedAddresses,
    {
      id: `addr-${Date.now().toString(36)}`,
      address,
      landmark,
      ...(addressLocation ? { location: addressLocation } : {}),
    },
  ];
  try {
    await saveAddresses(next);
    /* The newest saved address is also the default one the cart starts from, so
       a customer who only ever saved an address here still gets it filled in. */
    if (currentUid && !(addressInput?.value || '').trim()) {
      const patch = { address };
      if (landmark) patch.landmark = landmark;
      if (addressLandmarkInput && !(landmarkInput?.value || '').trim()) {
        if (addressLandmarkInput.value.trim()) patch.landmark = addressLandmarkInput.value.trim();
      }
      await saveUserProfile(currentUid, patch);
      if (addressInput) addressInput.value = address;
      if (landmarkInput && patch.landmark) landmarkInput.value = patch.landmark;
    }
    if (addressNewInput) addressNewInput.value = '';
    if (addressLandmarkInput) addressLandmarkInput.value = '';
    addressLocation = null;
  } catch {
    addressMsg.textContent = t('common.error', lang);
    addressMsg.hidden = false;
  }
});

addressListEl?.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-addr-remove]');
  if (!button) return;
  const id = button.getAttribute('data-addr-remove');
  try {
    await saveAddresses(savedAddresses.filter((entry) => entry.id !== id));
  } catch {
    addressMsg.textContent = t('common.error', lang);
    addressMsg.hidden = false;
  }
});

deleteStart?.addEventListener('click', () => {
  if (deleteConfirmBox) deleteConfirmBox.hidden = false;
  deleteStart.hidden = true;
});

deleteCancelBtn?.addEventListener('click', () => {
  if (deleteConfirmBox) deleteConfirmBox.hidden = true;
  if (deleteStart) deleteStart.hidden = false;
  // Back to the start: the password step closes and the first button is usable again.
  if (deleteReauthBox) deleteReauthBox.hidden = true;
  if (deletePasswordInput) deletePasswordInput.value = '';
  if (deletePasswordConfirm) deletePasswordConfirm.disabled = false;
  if (deleteConfirmBtn) deleteConfirmBtn.disabled = false;
});

const deleteReauthBox = document.getElementById('deleteReauth');
const deletePasswordInput = document.getElementById('deletePassword');
const deletePasswordConfirm = document.getElementById('deletePasswordConfirm');
const deletePartial = document.getElementById('deletePartial');

function showDeleteMessage(el, key) {
  if (!el) return;
  el.textContent = t(key, lang);
  el.hidden = false;
}

function needsFreshLogin(error) {
  const code = String(error?.code || '');
  return code.includes('requires-recent-login') || code.includes('reauthenticate');
}

/** Removes the sign-in account, then the profile, and says exactly what happened. */
async function finishDeletion({ password = '' } = {}) {
  if (deleteMsg) deleteMsg.hidden = true;
  if (deletePartial) deletePartial.hidden = true;

  // The password comes first and nothing is touched without it: a deletion that
  // only asks afterwards has already removed the profile by the time it finds out
  // the person at the keyboard cannot prove they own the account.
  if (!password) {
    if (deleteReauthBox) deleteReauthBox.hidden = false;
    // The first confirm has done its job once the password step opens.
    if (deleteConfirmBtn) deleteConfirmBtn.disabled = true;
    deletePasswordInput?.focus();
    return;
  }

  deleteConfirmBtn.disabled = true;
  if (deletePasswordConfirm) deletePasswordConfirm.disabled = true;

  try {
    await reauthenticateWithPassword(password);
  } catch {
    showDeleteMessage(deletePartial, 'account.deleteWrongPassword');
    deleteConfirmBtn.disabled = false;
    if (deletePasswordConfirm) deletePasswordConfirm.disabled = false;
    return;
  }

  // The profile first: once the sign-in account is gone this browser can no longer write.
  try {
    await deleteUserProfile(currentUid);
  } catch {
    showDeleteMessage(deleteMsg, 'account.deleteFailed');
    deleteConfirmBtn.disabled = false;
    if (deletePasswordConfirm) deletePasswordConfirm.disabled = false;
    return;
  }

  try {
    await deleteAuthUser();
  } catch (error) {
    // The data is gone; the sign-in record is not. Say so, do not pretend.
    showDeleteMessage(deletePartial, 'account.deleteProfileOnly');
    deleteConfirmBtn.disabled = false;
    if (deletePasswordConfirm) deletePasswordConfirm.disabled = false;
    return;
  }

  await signOutUser();
  window.location.href = 'index.html';
}

deleteConfirmBtn?.addEventListener('click', () => {
  finishDeletion();
});

deletePasswordConfirm?.addEventListener('click', () => {
  finishDeletion({ password: deletePasswordInput?.value || '' });
});

/* Addresses come with the profile. */
watchAuth(async (user) => {
  if (!user) {
    savedAddresses = [];
    paintAddresses();
    return;
  }
  try {
    const profile = await getUserProfile(user.uid);
    savedAddresses = normalizeAddresses(profile?.addresses);
    paintAddresses();
  } catch {
    savedAddresses = [];
    paintAddresses();
  }
});
