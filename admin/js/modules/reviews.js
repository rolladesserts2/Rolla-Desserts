import {
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { reviewsRef } from '../../../js/core/firestore.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { filterReviews } from './reviews-utils.js';

export function mountReviews(root, { user } = {}) {
  let reviews = [];
  let loading = true;
  let loadError = null;
  let filter = 'pending';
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
        title: t('admin.reviewsPage.loadErrorTitle'),
        text: `${t('admin.reviewsPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-reviews-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-reviews-retry]')?.addEventListener('click', startListener);
      return;
    }
    const visible = filterReviews(reviews, filter);
    root.innerHTML = `
      <section class="admin-page-intro admin-reviews__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-star')} ${esc(t('admin.reviews'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.reviewsPage.intro'))}</p>
        </div>
        <label class="admin-field admin-reviews__filter">
          <span class="admin-field__label">${esc(t('admin.reviewsPage.filterLabel'))}</span>
          <select class="admin-select" data-reviews-filter>
            ${['pending', 'approved', 'hidden', 'all'].map((status) => `<option value="${status}"${filter === status ? ' selected' : ''}>${esc(t(`admin.reviewsPage.filters.${status}`))}${status === 'pending' ? ` (${reviews.filter((review) => review.status === 'pending').length})` : ''}</option>`).join('')}
          </select>
        </label>
      </section>
      <section class="admin-section admin-reviews__section">
        ${
          visible.length
            ? `<div class="admin-reviews__list">${visible.map(reviewCard).join('')}</div>`
            : emptyState({
                iconName: 'i-star',
                title: filter === 'pending' ? t('admin.reviewsPage.emptyPendingTitle') : t('admin.reviewsPage.emptyTitle'),
                text: filter === 'pending' ? t('admin.reviewsPage.emptyPendingText') : t('admin.reviewsPage.emptyText'),
              })
        }
      </section>`;
    root.querySelector('[data-reviews-filter]')?.addEventListener('change', (event) => {
      filter = event.currentTarget.value;
      render();
    });
    root.querySelectorAll('[data-review-action]').forEach((button) => {
      button.addEventListener('click', () => handleAction(button.dataset.reviewAction, button.dataset.reviewId));
    });
  }

  function reviewCard(review) {
    const isBusy = pending.has(review.id);
    const buttons = [];
    if (review.status !== 'approved') {
      buttons.push(`<button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-review-action="approve" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.reviewsPage.approve'))}</button>`);
    }
    if (review.status !== 'hidden') {
      buttons.push(`<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-review-action="hide" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.reviewsPage.hide'))}</button>`);
    }
    buttons.push(`<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-review-action="delete" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${icon('i-trash')} ${esc(t('admin.reviewsPage.delete'))}</button>`);
    return `
      <article class="admin-review-card">
        <header class="admin-review-card__head">
          <div>
            <h2>${esc(review.name || t('admin.reviewsPage.unknownReviewer'))}</h2>
            <div class="admin-review-card__rating" aria-label="${esc(t('admin.reviewsPage.ratingLabel', { rating: review.rating }))}">${'★'.repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}<span>${esc(`${review.rating}/5`)}</span></div>
          </div>
          <div class="admin-review-card__meta">
            <span class="admin-badge admin-badge--${review.status === 'approved' ? 'accepted' : review.status === 'pending' ? 'pending' : 'unknown'}">${esc(t(`admin.reviewsPage.filters.${review.status}`))}</span>
            <time>${esc(formatDate(review.createdAt))}</time>
          </div>
        </header>
        <p class="admin-review-card__text" dir="auto">${esc(review.text || '')}</p>
        <div class="admin-review-card__actions">${buttons.join('')}</div>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(reviewsRef, orderBy('createdAt', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        reviews = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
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
    const review = reviews.find((entry) => entry.id === id);
    if (!review || pending.has(id)) return;
    if (action === 'hide' && !window.confirm(t('admin.reviewsPage.hideConfirm'))) return;
    if (action === 'delete' && !window.confirm(t('admin.reviewsPage.deleteConfirm'))) return;
    pending.add(id);
    render();
    try {
      if (action === 'delete') {
        await deleteDoc(doc(reviewsRef, id));
        showToast(t('admin.reviewsPage.deleted'));
      } else {
        const status = action === 'approve' ? 'approved' : action === 'hide' ? 'hidden' : null;
        if (!status || !user?.uid) throw new Error('review-action-invalid');
        await updateDoc(doc(reviewsRef, id), {
          status,
          reviewedBy: user.uid,
          reviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(t(action === 'approve' ? 'admin.reviewsPage.approved' : 'admin.reviewsPage.hidden'));
      }
    } catch (error) {
      showToast(`${t(action === 'delete' ? 'admin.reviewsPage.deleteError' : 'admin.reviewsPage.updateError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      pending.delete(id);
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
