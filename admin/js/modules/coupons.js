/**
 * ROLLA DESSERTS — coupon codes, managed inside the offers module.
 *
 * The family types a code here with a percentage and an expiry date. Only a
 * salted, slow one-way fingerprint of the code is published in the public store
 * settings document (the same one the settings page writes), next to the salt
 * the cart needs to check what a customer typed. The code itself is never
 * stored, never listed and never shown again, so reading the site's data does
 * not reveal a code, and the cart still works with the rules already deployed.
 */

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import {
  COUPON_LIMITS,
  couponStoreFromSettings,
  createSalt,
  hashCode,
  isCouponActive,
  normalizeCode,
  normalizeCoupons,
} from '../../../js/core/coupons.js';
import { t } from '../i18n-admin.js';
import { esc, icon, showToast } from '../components/ui.js';

const SETTINGS_REF = doc(db, 'storeSettings', 'site');

export function mountCouponsSection(root, { canManage = false } = {}) {
  if (!root) return null;
  let coupons = [];
  let salt = '';
  let iterations = COUPON_LIMITS.iterations;
  let loading = true;
  let busy = false;
  let freshCode = '';

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    root.innerHTML = `
      <div class="admin-section__head">
        <h2 class="admin-section__title">${esc(t('admin.offersPage.couponsTitle'))}</h2>
      </div>
      <p class="admin-page-intro__sub">${esc(t('admin.offersPage.couponsIntro'))}</p>
      ${
        canManage
          ? `<form class="admin-form admin-coupons__form" data-coupon-form novalidate>
               <label class="admin-field">
                 <span class="admin-field__label">${esc(t('admin.offersPage.couponCode'))}</span>
                 <input class="admin-input" name="code" maxlength="${COUPON_LIMITS.maxCodeLength}" minlength="${COUPON_LIMITS.minCodeLength}" placeholder="ROLLA10" autocomplete="off" required />
               </label>
               <label class="admin-field">
                 <span class="admin-field__label">${esc(t('admin.offersPage.couponPercentage'))}</span>
                 <input class="admin-input" name="percentage" type="number" min="1" max="100" step="1" placeholder="10" required />
               </label>
               <label class="admin-field">
                 <span class="admin-field__label">${esc(t('admin.offersPage.couponExpiry'))}</span>
                 <input class="admin-input" name="expiresAt" type="date" required />
               </label>
               <label class="admin-field admin-coupons__check">
                 <input type="checkbox" name="active" checked />
                 <span>${esc(t('admin.offersPage.couponActive'))}</span>
               </label>
               <button class="admin-btn admin-btn--primary" type="submit"${busy ? ' disabled' : ''}>${esc(t('admin.offersPage.couponAdd'))}</button>
             </form>`
          : ''
      }
      ${
        freshCode
          ? `<div class="admin-coupons__fresh" role="status">
               <p class="admin-coupons__freshText">${esc(t('admin.offersPage.couponSavedOnce'))}</p>
               <p class="admin-coupons__freshCode" dir="ltr">${esc(freshCode)}</p>
               <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-coupon-copy>${esc(t('admin.offersPage.couponCopy'))}</button>
             </div>`
          : ''
      }
      ${
        coupons.length
          ? `<div class="admin-coupons__list">${coupons.map(couponRow).join('')}</div>`
          : `<p class="admin-state__text">${esc(t('admin.offersPage.couponsEmpty'))}</p>`
      }`;

    root.querySelector('[data-coupon-form]')?.addEventListener('submit', addCoupon);
    root.querySelector('[data-coupon-copy]')?.addEventListener('click', copyFreshCode);
    root.querySelectorAll('[data-coupon-renew]').forEach((button) => {
      button.addEventListener('click', () => renewCoupon(button.dataset.couponRenew));
    });
    root.querySelectorAll('[data-coupon-toggle]').forEach((button) => {
      button.addEventListener('click', () => toggleCoupon(button.dataset.couponToggle));
    });
    root.querySelectorAll('[data-coupon-delete]').forEach((button) => {
      button.addEventListener('click', () => removeCoupon(button.dataset.couponDelete));
    });
  }

  function couponRow(coupon) {
    const live = isCouponActive(coupon);
    return `
      <article class="admin-coupon-card">
        <div class="admin-coupon-card__code">${esc(t('admin.offersPage.couponHidden'))}</div>
        <div class="admin-coupon-card__meta">
          <span class="admin-badge admin-badge--${live ? 'accepted' : 'unknown'}">${esc(
            t(live ? 'admin.offersPage.couponLive' : 'admin.offersPage.couponOff'),
          )}</span>
          <span>${esc(`${coupon.percentage}% · ${coupon.expiresAt}`)}</span>
        </div>
        ${
          canManage
            ? `<div class="admin-coupon-card__actions">
                 <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-coupon-renew="${esc(coupon.hash)}">${esc(
                   t('admin.offersPage.couponRenew'),
                 )}</button>
                 <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-coupon-toggle="${esc(coupon.hash)}">${esc(
                   t(coupon.active ? 'admin.offersPage.couponDisable' : 'admin.offersPage.couponEnable'),
                 )}</button>
                 <button class="admin-iconbtn" type="button" data-coupon-delete="${esc(coupon.hash)}" aria-label="${esc(t('admin.offersPage.couponDelete'))}">${icon('i-trash')}</button>
               </div>`
            : ''
        }
      </article>`;
  }

  async function copyFreshCode() {
    if (!freshCode) return;
    try {
      await navigator.clipboard.writeText(freshCode);
      showToast(t('admin.offersPage.couponCopied'));
    } catch {
      showToast(t('admin.offersPage.couponCopyManual'));
    }
  }

  /** A fresh random code for a coupon that already exists, shown once. */
  function randomCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(10);
    const webcrypto = globalThis.crypto;
    if (webcrypto && typeof webcrypto.getRandomValues === 'function') webcrypto.getRandomValues(bytes);
    else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
    return `ROLLA${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')}`;
  }

  async function renewCoupon(fingerprint) {
    if (!canManage || busy) return;
    const entry = coupons.find((coupon) => coupon.hash === fingerprint);
    if (!entry) return;
    busy = true;
    try {
      if (!salt) salt = createSalt();
      let code = '';
      let next = '';
      for (let attempt = 0; attempt < 5 && !next; attempt += 1) {
        code = randomCode();
        next = await hashCode(code, salt, iterations);
        if (coupons.some((coupon) => coupon.hash === next)) next = '';
      }
      if (!next) {
        showToast(t('admin.offersPage.couponSaveError'), 'error');
        return;
      }
      freshCode = code;
      await save(coupons.map((coupon) => (coupon.hash === fingerprint ? { ...coupon, hash: next } : coupon)), 'admin.offersPage.couponRenewed');
    } catch (error) {
      showToast(`${t('admin.offersPage.couponSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function save(next, messageKey) {
    await setDoc(
      SETTINGS_REF,
      { coupons: next, couponSalt: salt, couponIterations: iterations, updatedAt: serverTimestamp() },
      { merge: true },
    );
    coupons = normalizeCoupons(next);
    showToast(t(messageKey));
    render();
  }

  async function addCoupon(event) {
    event.preventDefault();
    if (!canManage || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const code = normalizeCode(data.get('code'));
    const percentage = Number(data.get('percentage'));
    const expiresAt = String(data.get('expiresAt') || '');
    if (code.length < COUPON_LIMITS.minCodeLength) {
      showToast(t('admin.offersPage.couponTooShort'), 'error');
      return;
    }
    if (!percentage || !expiresAt) {
      showToast(t('admin.offersPage.couponInvalid'), 'error');
      return;
    }
    if (coupons.length >= COUPON_LIMITS.maxCoupons) {
      showToast(t('admin.offersPage.couponLimit'), 'error');
      return;
    }
    busy = true;
    try {
      if (!salt) salt = createSalt();
      const fingerprint = await hashCode(code, salt, iterations);
      if (!fingerprint) {
        showToast(t('admin.offersPage.couponSaveError'), 'error');
        return;
      }
      if (coupons.some((entry) => entry.hash === fingerprint)) {
        showToast(t('admin.offersPage.couponDuplicate'), 'error');
        return;
      }
      const coupon = {
        hash: fingerprint,
        percentage: Math.min(100, Math.max(1, Math.round(percentage))),
        expiresAt,
        active: data.get('active') === 'on',
      };
      freshCode = code;
      await save([coupon, ...coupons], 'admin.offersPage.couponAdded');
      form.reset();
    } catch (error) {
      showToast(`${t('admin.offersPage.couponSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function toggleCoupon(fingerprint) {
    if (!canManage || busy) return;
    const next = coupons.map((entry) =>
      entry.hash === fingerprint ? { ...entry, active: entry.active === false } : entry,
    );
    busy = true;
    try {
      await save(next, 'admin.offersPage.couponSaved');
    } catch (error) {
      showToast(`${t('admin.offersPage.couponSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function removeCoupon(fingerprint) {
    if (!canManage || busy) return;
    if (!window.confirm(t('admin.offersPage.couponDeleteConfirm'))) return;
    freshCode = '';
    busy = true;
    try {
      await save(
        coupons.filter((entry) => entry.hash !== fingerprint),
        'admin.offersPage.couponDeleted',
      );
    } catch (error) {
      showToast(`${t('admin.offersPage.couponSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  (async () => {
    try {
      const snapshot = await getDoc(SETTINGS_REF);
      const store = couponStoreFromSettings(snapshot.exists() ? snapshot.data() : null);
      coupons = store.coupons;
      salt = store.salt;
      iterations = store.iterations;
    } catch (error) {
      console.error('Coupons could not be loaded', error);
    } finally {
      loading = false;
      render();
    }
  })();

  return { reload: render };
}
