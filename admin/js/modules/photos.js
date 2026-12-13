/**
 * ROLLA DESSERTS — customer photos module (dashboard).
 *
 * Customers send a photo of their order from the public site; it waits here
 * until someone approves it. Only approved photos appear on the website.
 */

import {
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { customerPhotosRef } from '../../../js/core/firestore.js';
import { photoDataUrlBytes, photoStatus } from '../../../js/core/customer-photos.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { stageAdminActivity } from './activity-log.js';
import { filterPhotos, pendingPhotoCount } from './photos-utils.js';

export function mountPhotos(root, { user, canModerate = false } = {}) {
  let photos = [];
  let loading = true;
  let loadError = null;
  let filter = 'pending';
  let search = '';
  let unsubscribe = null;
  let destroyed = false;
  const pending = new Set();

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.photosPage.loadErrorTitle'),
        text: `${t('admin.photosPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-photos-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-photos-retry]')?.addEventListener('click', startListener);
      return;
    }

    const pendingCount = pendingPhotoCount(photos);
    root.innerHTML = `
      <section class="admin-page-intro admin-photos__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-image')} ${esc(t('admin.photos'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.photosPage.intro'))}</p>
          ${canModerate ? '' : `<p class="admin-page-intro__meta">${esc(t('admin.photosPage.readOnly'))}</p>`}
        </div>
        <label class="admin-field admin-photos__search">
          <span class="admin-field__label">${esc(t('admin.photosPage.searchLabel'))}</span>
          <input class="admin-input" type="search" data-photos-search placeholder="${esc(t('admin.photosPage.searchPlaceholder'))}" value="${esc(search)}" />
        </label>
        <label class="admin-field admin-photos__filter">
          <span class="admin-field__label">${esc(t('admin.photosPage.filterLabel'))}</span>
          <select class="admin-select" data-photos-filter>
            ${['pending', 'approved', 'rejected', 'all']
              .map(
                (status) =>
                  `<option value="${status}"${filter === status ? ' selected' : ''}>${esc(
                    t(`admin.photosPage.filters.${status}`),
                  )}${status === 'pending' ? ` (${pendingCount})` : ''}</option>`,
              )
              .join('')}
          </select>
        </label>
      </section>
      <section class="admin-section admin-photos__section" data-photos-results></section>`;

    root.querySelector('[data-photos-search]')?.addEventListener('input', (event) => {
      search = event.currentTarget.value;
      renderResults();
    });
    root.querySelector('[data-photos-filter]')?.addEventListener('change', (event) => {
      filter = event.currentTarget.value;
      render();
    });

    renderResults();
  }

  function renderResults() {
    const results = root.querySelector('[data-photos-results]');
    if (!results) return;
    const visible = filterPhotos(photos, filter, search);
    results.innerHTML = visible.length
      ? `<div class="admin-photos__grid">${visible.map(photoCard).join('')}</div>`
      : emptyState({
          iconName: 'i-image',
          title:
            filter === 'pending'
              ? t('admin.photosPage.emptyPendingTitle')
              : t('admin.photosPage.emptyTitle'),
          text: filter === 'pending' ? t('admin.photosPage.emptyPendingText') : t('admin.photosPage.emptyText'),
        });

    results.querySelectorAll('[data-photo-action]').forEach((button) => {
      button.addEventListener('click', () =>
        handleAction(button.dataset.photoAction, button.dataset.photoId),
      );
    });
  }

  function photoCard(photo) {
    const isBusy = pending.has(photo.id);
    const status = photoStatus(photo);
    const src = photoDataUrlBytes(photo.image) > 0 ? String(photo.image) : '';
    const name = photo.name ? String(photo.name) : t('admin.photosPage.unknownCustomer');
    const buttons = canModerate
      ? [
          status === 'approved'
            ? ''
            : `<button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-photo-action="approve" data-photo-id="${esc(photo.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.photosPage.approve'))}</button>`,
          status === 'rejected'
            ? ''
            : `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-photo-action="reject" data-photo-id="${esc(photo.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.photosPage.reject'))}</button>`,
          `<button class="admin-btn admin-btn--ghost admin-btn--sm admin-btn--danger" type="button" data-photo-action="delete" data-photo-id="${esc(photo.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.photosPage.delete'))}</button>`,
        ].filter(Boolean)
      : [];

    return `
      <article class="admin-photo-card">
        ${
          src
            ? `<img class="admin-photo-card__img" src="${src}" alt="${esc(name)}" loading="lazy" />`
            : `<div class="admin-photo-card__img admin-photo-card__img--missing">${icon('i-image')}</div>`
        }
        <div class="admin-photo-card__body">
          <header class="admin-photo-card__head">
            <h2>${esc(name)}</h2>
            <span class="admin-badge admin-badge--${status === 'approved' ? 'accepted' : status === 'pending' ? 'pending' : 'unknown'}">${esc(
              t(`admin.photosPage.filters.${status}`),
            )}</span>
          </header>
          <time class="admin-photo-card__date">${esc(formatDate(photo.createdAt))}</time>
          ${buttons.length ? `<div class="admin-photo-card__actions">${buttons.join('')}</div>` : ''}
        </div>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(customerPhotosRef, orderBy('createdAt', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        photos = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        loading = false;
        loadError = null;
        render();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        loadError = error;
        render();
      },
    );
  }

  async function handleAction(action, id) {
    const photo = photos.find((entry) => entry.id === id);
    if (!photo || pending.has(id)) return;
    if (!canModerate || !['approve', 'reject', 'delete'].includes(action)) return;

    if (action === 'reject' && !window.confirm(t('admin.photosPage.rejectConfirm'))) return;
    if (action === 'delete' && !window.confirm(t('admin.photosPage.deleteConfirm'))) return;

    pending.add(id);
    renderResults();
    try {
      if (!user?.uid) throw new Error('photo-action-invalid');

      if (action === 'delete') {
        const batch = writeBatch(db);
        batch.delete(doc(customerPhotosRef, id));
        stageAdminActivity(batch, {
          user,
          type: 'photo.deleted',
          targetId: id,
          description: t('admin.activityPage.deletedPhotoDescription'),
        });
        await batch.commit();
        showToast(t('admin.photosPage.deleted'));
        return;
      }

      const status = action === 'approve' ? 'approved' : 'rejected';
      const batch = writeBatch(db);
      batch.update(doc(customerPhotosRef, id), {
        status,
        reviewedBy: user.uid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      stageAdminActivity(batch, {
        user,
        type: `photo.${status}`,
        targetId: id,
        description: t(`admin.activityPage.${status}PhotoDescription`),
      });
      await batch.commit();
      showToast(t(`admin.photosPage.${status}`));
    } catch (error) {
      showToast(
        `${t(action === 'delete' ? 'admin.photosPage.deleteError' : 'admin.photosPage.updateError')}${
          error?.code ? ` (${error.code})` : ''
        }`,
        'error',
      );
    } finally {
      pending.delete(id);
      renderResults();
    }
  }

  startListener();
  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
