/**
 * ROLLA DESSERTS — customer account page.
 */

import { initI18n, t, getLang } from '../store/i18n.js';
import {
  watchAuth,
  getUserProfile,
  saveUserProfile,
  getUserOrders,
  signOutUser,
  isOwnerAccount,
  formatOrderDate,
  orderTotal,
} from '../store/auth.js';

initI18n();

const lang = getLang();
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const signedOutEl = document.getElementById('signedOut');
const signedInEl = document.getElementById('signedIn');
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

function renderOrders(orders) {
  ordersLoading.hidden = true;
  ordersError.classList.remove('is-visible');
  ordersList.innerHTML = '';

  if (!orders.length) {
    ordersEmpty.hidden = false;
    return;
  }
  ordersEmpty.hidden = true;

  ordersList.innerHTML = orders
    .map((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      const itemText = items
        .map((item) => {
          const name = item.name?.[lang] || item.name?.en || item.nameAr || item.nameEn || item.productId;
          return `${escapeHtml(name)} × ${item.quantity}`;
        })
        .join(' · ');

      return `
        <article class="order-card">
          <div class="order-card__head">
            <span class="order-card__ref">${escapeHtml(order.reference || order.id)}</span>
            <span class="${statusClass(order.status)}">${escapeHtml(statusLabel(order.status))}</span>
          </div>
          <div class="order-card__date">${escapeHtml(formatOrderDate(order.createdAt, lang))}</div>
          <div class="order-card__items">${itemText || '—'}</div>
          <div class="order-card__foot">
            <span class="order-card__total">${money(orderTotal(order))}</span>
            <span class="store-hint">${escapeHtml(t('account.orderStatus'))}: ${escapeHtml(
              statusLabel(order.status),
            )}</span>
          </div>
        </article>`;
    })
    .join('');
}

async function loadOrders(user) {
  ordersLoading.hidden = false;
  ordersList.innerHTML = '';
  ordersEmpty.hidden = true;
  try {
    const orders = await getUserOrders(user.uid);
    renderOrders(orders);
  } catch {
    ordersLoading.hidden = true;
    ordersError.textContent = t('account.loadError', lang);
    ordersError.classList.add('is-visible');
  }
}

function fillProfile(profile) {
  usernameField.value = profile?.username || '';
  fullNameInput.value = profile?.fullName || '';
  phoneInput.value = profile?.phone || '';
  addressInput.value = profile?.address || '';
  landmarkInput.value = profile?.landmark || '';
}

let currentUid = null;
let profileLoad = 0;

watchAuth(async (user) => {
  const loadId = ++profileLoad;
  if (ownerNavLink) ownerNavLink.hidden = true;
  if (!user) {
    signedInEl.hidden = true;
    signedOutEl.hidden = false;
    if (ownerNavLink) ownerNavLink.hidden = true;
    currentUid = null;
    fillProfile(null);
    return;
  }

  currentUid = user.uid;
  signedOutEl.hidden = true;
  signedInEl.hidden = false;
  profileError.classList.remove('is-visible');
  profileMsg.classList.remove('is-visible');
  fillProfile(null);

  try {
    const profile = await getUserProfile(user.uid);
    if (loadId !== profileLoad || currentUid !== user.uid) return;
    if (profile) {
      fillProfile(profile);
    } else {
      usernameField.value = '';
      profileError.textContent = t('account.profileMissing', lang);
      profileError.classList.add('is-visible');
    }
  } catch {
    if (loadId !== profileLoad || currentUid !== user.uid) return;
    profileError.textContent = t('common.error', lang);
    profileError.classList.add('is-visible');
  }

  loadOrders(user);

  try {
    if (await isOwnerAccount(user) && loadId === profileLoad && currentUid === user.uid) {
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