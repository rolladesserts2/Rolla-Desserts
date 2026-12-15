import {
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { reviewsRef } from '../../../js/core/firestore.js';
import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { stageAdminActivity } from './activity-log.js';
import { filterReviews, normalizeReviewStatus } from './reviews-utils.js';

export function mountReviews(root, { user, canModerate = false } = {}) {
  let reviews = [];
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
        title: t('admin.reviewsPage.loadErrorTitle'),
        text: `${t('admin.reviewsPage.loadErrorText')}${loadError.code ? ` (${loadError.code})` : ''}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-reviews-retry>${esc(t('admin.retryLoad'))}</button>`,
      });
      root.querySelector('[data-reviews-retry]')?.addEventListener('click', startListener);
      return;
    }
    root.innerHTML = `
      <section class="admin-page-intro admin-reviews__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-star')} ${esc(t('admin.reviews'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.reviewsPage.intro'))}</p>
          ${canModerate ? '' : `<p class="admin-page-intro__meta">${esc(t('admin.reviewsPage.readOnly'))}</p>`}
        </div>
        <label class="admin-field admin-reviews__search">
          <span class="admin-field__label">${esc(t('admin.reviewsPage.searchLabel'))}</span>
          <input class="admin-input" type="search" data-reviews-search placeholder="${esc(t('admin.reviewsPage.searchPlaceholder'))}" value="${esc(search)}" />
        </label>
        <label class="admin-field admin-reviews__filter">
          <span class="admin-field__label">${esc(t('admin.reviewsPage.filterLabel'))}</span>
          <select class="admin-select" data-reviews-filter>
            ${['pending', 'approved', 'rejected', 'all'].map((status) => `<option value="${status}"${filter === status ? ' selected' : ''}>${esc(t(`admin.reviewsPage.filters.${status}`))}${status === 'pending' ? ` (${reviews.filter((review) => review.status === 'pending').length})` : ''}</option>`).join('')}
          </select>
        </label>
      </section>
      <section class="admin-section admin-reviews__section" data-reviews-results></section>`;
    renderResults();
    root.querySelector('[data-reviews-search]')?.addEventListener('input', (event) => {
      search = event.currentTarget.value;
      renderResults();
    });
    root.querySelector('[data-reviews-filter]')?.addEventListener('change', (event) => {
      filter = event.currentTarget.value;
      render();
    });
  }

  function renderResults() {
    const results = root.querySelector('[data-reviews-results]');
    if (!results) return;
    const visible = filterReviews(reviews, filter, search);
    results.innerHTML = visible.length
      ? `<div class="admin-reviews__list">${visible.map(reviewCard).join('')}</div>`
      : emptyState({
          iconName: 'i-star',
          title: filter === 'pending' ? t('admin.reviewsPage.emptyPendingTitle') : t('admin.reviewsPage.emptyTitle'),
          text: filter === 'pending' ? t('admin.reviewsPage.emptyPendingText') : t('admin.reviewsPage.emptyText'),
        });
    results.querySelectorAll('[data-review-action]').forEach((button) => {
      button.addEventListener('click', () => handleAction(button.dataset.reviewAction, button.dataset.reviewId));
    });
  }

  function reviewCard(review) {
    const isBusy = pending.has(review.id);
    const status = normalizeReviewStatus(review.status);
    const buttons = canModerate
      ? [
          status === 'approved' ? '' : `<button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-review-action="approve" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.reviewsPage.approve'))}</button>`,
          status === 'rejected' ? '' : `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-review-action="reject" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.reviewsPage.reject'))}</button>`,
          `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-review-action="delete" data-review-id="${esc(review.id)}"${isBusy ? ' disabled' : ''}>${esc(t('admin.reviewsPage.delete'))}</button>`,
        ].filter(Boolean)
      : [];
    return `
      <article class="admin-review-card">
        <header class="admin-review-card__head">
          <div>
            <h2>${esc(review.name || t('admin.reviewsPage.unknownReviewer'))}</h2>
            <div class="admin-review-card__rating" aria-label="${esc(t('admin.reviewsPage.ratingLabel', { rating: review.rating }))}">${'★'.repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}<span>${esc(`${review.rating}/5`)}</span></div>
          </div>
          <div class="admin-review-card__meta">
            <span class="admin-badge admin-badge--${status === 'approved' ? 'accepted' : status === 'pending' ? 'pending' : 'unknown'}">${esc(t(`admin.reviewsPage.filters.${status}`))}</span>
            <time>${esc(formatDate(review.createdAt))}</time>
          </div>
        </header>
        <p class="admin-review-card__text" dir="auto">${esc(review.text || '')}</p>
        ${review.image ? `<img class="admin-review-card__photo" src="${esc(review.image)}" alt="" loading="lazy" />` : ''}
        ${buttons.length ? `<div class="admin-review-card__actions">${buttons.join('')}</div>` : ''}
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
    if (!canModerate || !['approve', 'reject', 'delete'].includes(action)) return;
    if (action === 'reject' && !window.confirm(t('admin.reviewsPage.rejectConfirm'))) return;
    if (action === 'delete' && !window.confirm(t('admin.reviewsPage.deleteConfirm'))) return;
    pending.add(id);
    renderResults();
    try {
      if (!user?.uid) throw new Error('review-action-invalid');
      if (action === 'delete') {
        // Product reviews are written already approved, so a junk one has to be
        // removable instead of rejected. The rules allow an active admin this.
        await deleteDoc(doc(reviewsRef, id));
        showToast(t('admin.reviewsPage.delete'));
        return;
      }
      const status = action === 'approve' ? 'approved' : 'rejected';
      const batch = writeBatch(db);
      batch.update(doc(reviewsRef, id), {
        status,
        reviewedBy: user.uid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      stageAdminActivity(batch, {
        user,
        type: `review.${status}`,
        targetId: id,
        description: t(`admin.activityPage.${status}ReviewDescription`),
      });
      await batch.commit();
      showToast(t(`admin.reviewsPage.${status}`));
    } catch (error) {
      showToast(`${t('admin.reviewsPage.updateError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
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
