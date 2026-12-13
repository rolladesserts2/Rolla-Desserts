/**
 * ROLLA DESSERTS — customer photos page (photos.html / photos-ar.html).
 *
 * The family adds the photos customers send on WhatsApp from the dashboard,
 * and they land here. This page only reads; it never uploads anything.
 */

import { onSnapshot } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { customerPhotosDocRef } from '../core/firestore.js';
import { normalizeCaption, visiblePhotos } from '../core/customer-photos.js';

const isArabic = document.documentElement.lang === 'ar';

const STRINGS = isArabic
  ? {
      loading: 'جارٍ تحميل الصور…',
      empty: 'لسه مفيش صور منشورة. ابعت صورة طلبك على واتساب وهيظهر هنا.',
      loadError: 'تعذّر تحميل الصور دلوقتي. جرّب تحديث الصفحة.',
      countLabel: (count) => `${count} ${count === 1 ? 'صورة' : 'صور'}`,
      fallbackCaption: 'من طلبات عملاء رولا',
    }
  : {
      loading: 'Loading photos…',
      empty: 'No customer photos yet. Send a photo of your order on WhatsApp and it will appear here.',
      loadError: 'Photos could not be loaded right now. Try refreshing the page.',
      countLabel: (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`,
      fallbackCaption: 'From a Rolla customer order',
    };

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const grid = document.querySelector('[data-photo-grid]');
const emptyState = document.querySelector('[data-photo-empty]');
const countLabel = document.querySelector('[data-photo-count]');

/** The page must always end in photos or an honest message, never a spinner. */
const LOAD_TIMEOUT_MS = 8000;
let settled = false;
let watchdog = 0;

function settle() {
  settled = true;
  if (watchdog) window.clearTimeout(watchdog);
  watchdog = 0;
}

function showState(message) {
  if (!emptyState) return;
  emptyState.hidden = false;
  emptyState.textContent = message;
}

function captionOf(photo) {
  const caption = photo.caption?.[isArabic ? 'ar' : 'en'] || photo.caption?.en || photo.caption?.ar;
  return normalizeCaption(caption) || STRINGS.fallbackCaption;
}

function renderPhotos(photos) {
  settle();
  if (!grid) return;
  if (countLabel) countLabel.textContent = photos.length ? STRINGS.countLabel(photos.length) : '';
  if (emptyState) {
    emptyState.hidden = photos.length > 0;
    emptyState.textContent = STRINGS.empty;
  }
  grid.innerHTML = photos
    .map((photo) => {
      const caption = captionOf(photo);
      return `
        <figure class="photo-card">
          <img class="photo-card__img" src="${photo.image}" alt="${escapeHtml(caption)}" loading="lazy" />
          <figcaption class="photo-card__name">${escapeHtml(caption)}</figcaption>
        </figure>`;
    })
    .join('');
}

if (grid) {
  showState(STRINGS.loading);
  watchdog = window.setTimeout(() => {
    if (settled) return;
    settle();
    showState(STRINGS.loadError);
  }, LOAD_TIMEOUT_MS);

  onSnapshot(
    customerPhotosDocRef,
    (snapshot) => {
      const stored = snapshot.exists() ? snapshot.data()?.photos : [];
      renderPhotos(visiblePhotos(stored));
    },
    (error) => {
      console.error('Customer photos could not be loaded', error);
      settle();
      showState(STRINGS.loadError);
    },
  );
}
