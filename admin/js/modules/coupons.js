/**
 * ROLLA DESSERTS — coupon codes, managed inside the offers module.
 *
 * Codes live in the public store settings document (the same one the settings
 * page writes), so the cart can read them with the rules already deployed and
 * the family keeps offers and coupons on one screen.
 */

import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { COUPON_LIMITS, isCouponActive, normalizeCoupon, normalizeCoupons, normalizeCode } from '../../../js/core/coupons.js';
import { t } from '../i18n-admin.js';
import { esc, icon, showToast } from '../components/ui.js';

const SETTINGS_REF = doc(db, 'storeSettings', 'site');

export function mountCouponsSection(root, { canManage = false } = {}) {
  if (!root) return null;
  let coupons = [];
  let loading = true;
  let busy = false;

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
                 <input class="admin-input" name="code" maxlength="${COUPON_LIMITS.maxCodeLength}" placeholder="ROLLA10" required />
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
        coupons.length
          ? `<div class="admin-coupons__list">${coupons.map(couponRow).join('')}</div>`
          : `<p class="admin-state__text">${esc(t('admin.offersPage.couponsEmpty'))}</p>`
      }`;

    root.querySelector('[data-coupon-form]')?.addEventListener('submit', addCoupon);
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
        <div class="admin-coupon-card__code">${esc(coupon.code)}</div>
        <div class="admin-coupon-card__meta">
          <span class="admin-badge admin-badge--${live ? 'accepted' : 'unknown'}">${esc(
            t(live ? 'admin.offersPage.couponLive' : 'admin.offersPage.couponOff'),
          )}</span>
          <span>${esc(`${coupon.percentage}% · ${coupon.expiresAt}`)}</span>
        </div>
        ${
          canManage
            ? `<div class="admin-coupon-card__actions">
                 <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-coupon-toggle="${esc(coupon.code)}">${esc(
                   t(coupon.active ? 'admin.offersPage.couponDisable' : 'admin.offersPage.couponEnable'),
                 )}</button>
                 <button class="admin-iconbtn" type="button" data-coupon-delete="${esc(coupon.code)}" aria-label="${esc(t('admin.offersPage.couponDelete'))}">${icon('i-trash')}</button>
               </div>`
            : ''
        }
      </article>`;
  }

  async function save(next, messageKey) {
    await setDoc(SETTINGS_REF, { coupons: next, updatedAt: serverTimestamp() }, { merge: true });
    coupons = normalizeCoupons(next);
    showToast(t(messageKey));
    render();
  }

  async function addCoupon(event) {
    event.preventDefault();
    if (!canManage || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const coupon = normalizeCoupon({
      code: data.get('code'),
      percentage: Number(data.get('percentage')),
      expiresAt: String(data.get('expiresAt') || ''),
      active: data.get('active') === 'on',
    });
    if (!coupon || !coupon.code || !coupon.percentage || !coupon.expiresAt) {
      showToast(t('admin.offersPage.couponInvalid'), 'error');
      return;
    }
    if (coupons.some((entry) => entry.code === coupon.code)) {
      showToast(t('admin.offersPage.couponDuplicate'), 'error');
      return;
    }
    if (coupons.length >= COUPON_LIMITS.maxCoupons) {
      showToast(t('admin.offersPage.couponLimit'), 'error');
      return;
    }
    busy = true;
    try {
      await save([coupon, ...coupons], 'admin.offersPage.couponAdded');
      form.reset();
    } catch (error) {
      showToast(`${t('admin.offersPage.couponSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  async function toggleCoupon(code) {
    if (!canManage || busy) return;
    const next = coupons.map((entry) =>
      entry.code === normalizeCode(code) ? { ...entry, active: entry.active === false } : entry,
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

  async function removeCoupon(code) {
    if (!canManage || busy) return;
    if (!window.confirm(t('admin.offersPage.couponDeleteConfirm'))) return;
    busy = true;
    try {
      await save(
        coupons.filter((entry) => entry.code !== normalizeCode(code)),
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
      coupons = normalizeCoupons(snapshot.exists() ? snapshot.data()?.coupons : []);
    } catch (error) {
      console.error('Coupons could not be loaded', error);
    } finally {
      loading = false;
      render();
    }
  })();

  return { reload: render };
}
