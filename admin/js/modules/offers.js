import {
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { getCollection, offersRef, productsRef, categoriesRef } from '../../../js/core/firestore.js';
import { db } from '../../../js/store/firebase.js';
import { isOfferActive, normalizeOffer, validateOffer } from '../../../js/core/offers.js';
import { formatCurrency, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { mountCouponsSection } from './coupons.js';
import { writeAdminActivity } from './activity-log.js';

export function mountOffers(root, { user, canManage = false } = {}) {
  let offers = [];
  let products = [];
  let categories = [];
  let loading = true;
  let referencesError = null;
  let offersError = null;
  let offersLoaded = false;
  let referencesLoaded = false;
  let editingId = null;
  let unsubscribe = null;
  let destroyed = false;
  const pending = new Set();

  function displayName(value) {
    const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
    return String(value?.[lang] || value?.en || value?.ar || '');
  }

  async function recordActivity(type, targetId, description) {
    try {
      await writeAdminActivity({ user, type, targetId, description });
      return true;
    } catch (error) {
      showToast(`${t('admin.activityPage.writeError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      return false;
    }
  }

  function targetOptions(offer) {
    const values = offer.appliesTo === 'product' ? products : categories;
    return values.map((entry) => (
      `<option value="${esc(entry.id)}"${entry.id === offer.targetId ? ' selected' : ''}>${esc(displayName(entry.name) || entry.id)}</option>`
    )).join('');
  }

  function formMarkup() {
    const current = offers.find((offer) => offer.id === editingId) || {
      title: { en: '', ar: '' },
      discountType: 'percentage',
      discountValue: '',
      startDate: '',
      endDate: '',
      appliesTo: 'product',
      targetId: '',
      enabled: true,
    };
    const typeLabel = current.discountType === 'fixed' ? 'fixed' : 'percentage';
    return `
      <form class="admin-offers__form admin-section" data-offer-form>
        <div class="admin-offers__form-head">
          <div>
            <h2 class="admin-section__title">${esc(t(editingId ? 'admin.offersPage.editTitle' : 'admin.offersPage.createTitle'))}</h2>
            <p class="admin-section__sub">${esc(t('admin.offersPage.formDescription'))}</p>
          </div>
        </div>
        <div class="admin-offers__fields">
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.titleEn'))}</span>
            <input class="admin-input" name="titleEn" maxlength="100" required value="${esc(current.title.en)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.titleAr'))}</span>
            <input class="admin-input" name="titleAr" maxlength="100" dir="rtl" required value="${esc(current.title.ar)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.discountType'))}</span>
            <select class="admin-select" name="discountType">
              <option value="percentage"${typeLabel === 'percentage' ? ' selected' : ''}>${esc(t('admin.offersPage.types.percentage'))}</option>
              <option value="fixed"${typeLabel === 'fixed' ? ' selected' : ''}>${esc(t('admin.offersPage.types.fixed'))}</option>
            </select>
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.discountValue'))}</span>
            <input class="admin-input" name="discountValue" type="number" min="0.01" step="0.01" ${typeLabel === 'percentage' ? 'max="100"' : ''} required value="${esc(current.discountValue)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.startDate'))}</span>
            <input class="admin-input" name="startDate" type="date" required value="${esc(current.startDate)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.endDate'))}</span>
            <input class="admin-input" name="endDate" type="date" required value="${esc(current.endDate)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.offersPage.appliesTo'))}</span>
            <select class="admin-select" name="appliesTo">
              ${['product', 'category', 'order'].map((scope) => `<option value="${scope}"${current.appliesTo === scope ? ' selected' : ''}>${esc(t(`admin.offersPage.scopes.${scope}`))}</option>`).join('')}
            </select>
          </label>
          <label class="admin-field" data-offer-target-field${current.appliesTo === 'order' ? ' hidden' : ''}>
            <span class="admin-field__label">${esc(t('admin.offersPage.target'))}</span>
            <select class="admin-select" name="targetId"${current.appliesTo !== 'order' ? ' required' : ''}>
              <option value="">${esc(t('admin.offersPage.chooseTarget'))}</option>
              ${targetOptions(current)}
            </select>
          </label>
          <label class="admin-offers__enabled">
            <input type="checkbox" name="enabled"${current.enabled ? ' checked' : ''} />
            <span>${esc(t('admin.offersPage.enabled'))}</span>
          </label>
        </div>
        <p class="admin-form-error" data-offer-error role="alert" hidden></p>
        <div class="admin-offers__form-actions">
          <button class="admin-btn admin-btn--primary" type="submit"${pending.has('save') ? ' disabled' : ''}>${esc(t(pending.has('save') ? 'common.saving' : editingId ? 'common.save' : 'admin.offersPage.create'))}</button>
          ${editingId ? `<button class="admin-btn admin-btn--ghost" type="button" data-offer-cancel>${esc(t('common.cancel'))}</button>` : ''}
        </div>
      </form>`;
  }

  function offerStatus(offer) {
    if (!offer.enabled) return 'disabled';
    if (isOfferActive(offer)) return 'active';
    return offer.startDate > new Date().toISOString().slice(0, 10) ? 'scheduled' : 'expired';
  }

  function offerTarget(offer) {
    if (offer.appliesTo === 'order') return t('admin.offersPage.scopes.order');
    const source = offer.appliesTo === 'product' ? products : categories;
    const target = source.find((entry) => entry.id === offer.targetId);
    return `${t(`admin.offersPage.scopes.${offer.appliesTo}`)}: ${displayName(target?.name) || offer.targetId}`;
  }

  function offerCard(offer) {
    const status = offerStatus(offer);
    const discount = offer.discountType === 'percentage'
      ? `${offer.discountValue}%`
      : formatCurrency(offer.discountValue);
    const isBusy = pending.has(offer.id);
    const controls = canManage
      ? `<div class="admin-offers__actions">
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-offer-edit="${esc(offer.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.offersPage.edit'))}</button>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-offer-toggle="${esc(offer.id)}"${isBusy ? ' disabled' : ''}>${esc(t(offer.enabled ? 'admin.offersPage.disable' : 'admin.offersPage.enable'))}</button>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-offer-delete="${esc(offer.id)}"${isBusy ? ' disabled' : ''}>${icon('i-trash')} ${esc(t('admin.offersPage.delete'))}</button>
        </div>`
      : '';
    return `
      <article class="admin-offer-card">
        <div class="admin-offer-card__main">
          <div class="admin-offer-card__heading">
            <h3>${esc(displayName(offer.title))}</h3>
            <span class="admin-badge admin-badge--${status === 'active' ? 'accepted' : status === 'scheduled' ? 'pending' : 'unknown'}">${esc(t(`admin.offersPage.status.${status}`))}</span>
          </div>
          <p>${esc(offer.title.en)} <span aria-hidden="true">·</span> <span dir="rtl">${esc(offer.title.ar)}</span></p>
          <div class="admin-offer-card__meta">
            <strong>${esc(discount)}</strong>
            <span>${esc(offerTarget(offer))}</span>
            <time dir="ltr">${esc(offer.startDate)} – ${esc(offer.endDate)}</time>
          </div>
        </div>
        ${controls}
      </article>`;
  }

  function render() {
    const error = referencesError || offersError;
    if (error) {
      root.innerHTML = errorState({
        title: t('admin.offersPage.loadErrorTitle'),
        text: `${t('admin.offersPage.loadErrorText')}${error.code ? ` (${error.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-offers-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-offers-retry]')?.addEventListener('click', startListener);
      return;
    }
    if (loading || !offersLoaded || !referencesLoaded) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }

    root.innerHTML = `
      <section class="admin-page-intro admin-offers__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-percent')} ${esc(t('admin.navOffers'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.offersPage.intro'))}</p>
          ${canManage ? '' : `<p class="admin-page-intro__meta">${esc(t('admin.offersPage.readOnly'))}</p>`}
        </div>
      </section>
      ${canManage ? formMarkup() : ''}
      <section class="admin-section admin-offers__section">
        <div class="admin-section__head"><h2 class="admin-section__title">${esc(t('admin.offersPage.listTitle'))}</h2></div>
        ${offers.length
          ? `<div class="admin-offers__list">${offers.map(offerCard).join('')}</div>`
          : emptyState({ iconName: 'i-percent', title: t('admin.offersPage.emptyTitle'), text: t('admin.offersPage.emptyText') })}
      </section>
      <section class="admin-section admin-offers__section" id="couponsSection"></section>`;

    mountCouponsSection(root.querySelector('#couponsSection'), { canManage });

    const form = root.querySelector('[data-offer-form]');
    form?.addEventListener('submit', saveOffer);
    form?.querySelector('[name="appliesTo"]')?.addEventListener('change', (event) => {
      const targetField = form.querySelector('[data-offer-target-field]');
      const targetSelect = form.elements.namedItem('targetId');
      const needsTarget = event.currentTarget.value !== 'order';
      targetField.hidden = !needsTarget;
      targetSelect.required = needsTarget;
      targetSelect.value = '';
      targetSelect.innerHTML = `<option value="">${esc(t('admin.offersPage.chooseTarget'))}</option>${targetOptions({
        appliesTo: event.currentTarget.value,
        targetId: '',
      })}`;
    });
    form?.querySelector('[name="discountType"]')?.addEventListener('change', (event) => {
      const amount = form.elements.namedItem('discountValue');
      if (event.currentTarget.value === 'percentage') amount.max = '100';
      else amount.removeAttribute('max');
    });
    form?.querySelector('[data-offer-cancel]')?.addEventListener('click', () => {
      editingId = null;
      render();
    });
    root.querySelectorAll('[data-offer-edit]').forEach((button) => {
      button.addEventListener('click', () => {
        editingId = button.dataset.offerEdit;
        render();
        root.querySelector('[name="titleEn"]')?.focus();
      });
    });
    root.querySelectorAll('[data-offer-toggle]').forEach((button) => {
      button.addEventListener('click', () => toggleOffer(button.dataset.offerToggle));
    });
    root.querySelectorAll('[data-offer-delete]').forEach((button) => {
      button.addEventListener('click', () => removeOffer(button.dataset.offerDelete));
    });
  }

  function readOffer(form) {
    const data = new FormData(form);
    return {
      title: {
        en: String(data.get('titleEn') || '').trim(),
        ar: String(data.get('titleAr') || '').trim(),
      },
      discountType: String(data.get('discountType') || ''),
      discountValue: Number(data.get('discountValue')),
      startDate: String(data.get('startDate') || ''),
      endDate: String(data.get('endDate') || ''),
      appliesTo: String(data.get('appliesTo') || ''),
      targetId: String(data.get('targetId') || ''),
      enabled: data.has('enabled'),
    };
  }

  async function saveOffer(event) {
    event.preventDefault();
    if (!canManage || !user?.uid || pending.has('save')) return;
    const form = event.currentTarget;
    const offer = readOffer(form);
    const validationErrors = validateOffer(offer);
    const errorEl = form.querySelector('[data-offer-error]');
    if (Object.keys(validationErrors).length) {
      errorEl.textContent = t('admin.offersPage.validationError');
      errorEl.hidden = false;
      return;
    }
    errorEl.hidden = true;
    pending.add('save');
    render();
    try {
      const batch = writeBatch(db);
      const existing = offers.find((entry) => entry.id === editingId);
      const offerRef = existing ? doc(offersRef, existing.id) : doc(offersRef);
      batch.set(offerRef, {
        ...offer,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const type = existing ? 'offer.edited' : 'offer.created';
      await batch.commit();
      editingId = null;
      const activitySaved = await recordActivity(
        type,
        offerRef.id,
        t(existing ? 'admin.activityPage.offerEditedDescription' : 'admin.activityPage.offerCreatedDescription'),
      );
      if (activitySaved) showToast(t(existing ? 'admin.offersPage.saved' : 'admin.offersPage.created'));
    } catch (error) {
      showToast(`${t('admin.offersPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete('save');
      render();
    }
  }

  async function toggleOffer(id) {
    if (!canManage || !user?.uid || pending.has(id)) return;
    const offer = offers.find((entry) => entry.id === id);
    if (!offer) return;
    pending.add(id);
    render();
    try {
      const enabled = !offer.enabled;
      const batch = writeBatch(db);
      batch.update(doc(offersRef, id), { enabled, updatedAt: serverTimestamp() });
      await batch.commit();
      const activitySaved = await recordActivity(
        enabled ? 'offer.enabled' : 'offer.disabled',
        id,
        t(enabled ? 'admin.activityPage.offerEnabledDescription' : 'admin.activityPage.offerDisabledDescription'),
      );
      if (activitySaved) showToast(t(enabled ? 'admin.offersPage.enabledToast' : 'admin.offersPage.disabledToast'));
    } catch (error) {
      showToast(`${t('admin.offersPage.saveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete(id);
      if (!destroyed) render();
    }
  }

  async function removeOffer(id) {
    if (!canManage || !user?.uid || pending.has(id)) return;
    if (!window.confirm(t('admin.offersPage.deleteConfirm'))) return;
    const offer = offers.find((entry) => entry.id === id);
    if (!offer) return;
    pending.add(id);
    render();
    try {
      const batch = writeBatch(db);
      batch.delete(doc(offersRef, id));
      await batch.commit();
      const activitySaved = await recordActivity(
        'offer.deleted',
        id,
        t('admin.activityPage.offerDeletedDescription'),
      );
      if (editingId === id) editingId = null;
      if (activitySaved) showToast(t('admin.offersPage.deleted'));
    } catch (error) {
      showToast(`${t('admin.offersPage.deleteError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete(id);
      if (!destroyed) render();
    }
  }

  async function loadReferences() {
    try {
      const [productRows, categoryRows] = await Promise.all([
        getCollection(productsRef),
        getCollection(categoriesRef),
      ]);
      if (destroyed) return;
      products = productRows;
      categories = categoryRows;
      referencesLoaded = true;
      referencesError = null;
      loading = !offersLoaded;
      render();
    } catch (error) {
      if (destroyed) return;
      referencesError = error;
      loading = false;
      render();
    }
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    offersLoaded = false;
    referencesLoaded = false;
    referencesError = null;
    offersError = null;
    render();
    loadReferences();
    unsubscribe = onSnapshot(
      query(offersRef, orderBy('startDate', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        offers = snapshot.docs.map((entry) => normalizeOffer({ id: entry.id, ...entry.data() }));
        offersLoaded = true;
        loading = !referencesLoaded;
        offersError = null;
        render();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        offersError = error;
        render();
      },
    );
  }

  startListener();
  return {
    relabel() {
      if (!destroyed) render();
    },
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
