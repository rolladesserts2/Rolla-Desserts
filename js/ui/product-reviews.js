/**
 * ROLLA DESSERTS — the review form and the review list under a product.
 *
 * The customer picks stars, may leave a name and a few words, and may attach
 * one photo. The photo is shrunk in the browser and stored inside the review
 * document as a compressed JPEG, so no Firebase Storage and no billing.
 *
 * A review is written already approved, so it shows on the product page as
 * soon as it is sent. The owner can delete a junk one from the dashboard.
 */

import {
  addDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { reviewsRef } from '../core/firestore.js';
import {
  PHOTO_MAX_CHARS,
  PHOTO_MAX_SIDE,
  averageRating,
  clampRating,
  escapeHtml,
  normalizeProductReview,
  reviewCopy,
  reviewListMarkup,
  reviewSummaryText,
  toMillis,
} from '../core/product-reviews.js';

/** Tried in order until the encoded photo fits under the size cap. */
const QUALITY_STEPS = [0.72, 0.62, 0.52, 0.42, 0.34];

async function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to the <img> path below */
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('photo-unreadable'));
    };
    image.src = url;
  });
}

/**
 * A JPEG data URL under maxChars, scaled down from the phone photo.
 * Throws 'photo-unreadable' or 'photo-too-large' when it cannot get there.
 */
export async function compressReviewPhoto(file, { maxSide = PHOTO_MAX_SIDE, maxChars = PHOTO_MAX_CHARS } = {}) {
  if (!file) throw new Error('photo-unreadable');
  const source = await loadBitmap(file);
  const sourceWidth = source.width || source.naturalWidth || 0;
  const sourceHeight = source.height || source.naturalHeight || 0;
  let side = maxSide;
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const scale = Math.min(1, side / Math.max(sourceWidth, sourceHeight || 1));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      if (!sourceWidth || !sourceHeight) throw new Error('photo-unreadable');

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('photo-unreadable');
      // JPEG has no transparency: paint white first so a PNG does not go black.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(source, 0, 0, width, height);

      for (const quality of QUALITY_STEPS) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= maxChars) return dataUrl;
      }
      side = Math.round(side * 0.75);
    }
  } finally {
    if (typeof source.close === 'function') source.close();
  }
  throw new Error('photo-too-large');
}

function showMessage(element, message, tone) {
  if (!element) return;
  element.textContent = message;
  element.classList.remove('form-error', 'form-success', 'is-visible');
  element.classList.add(tone === 'success' ? 'form-success' : 'form-error');
  if (tone === 'success') element.classList.add('is-visible');
  element.hidden = false;
}

function hideMessage(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = '';
}

function formMarkup(copy) {
  const stars = [1, 2, 3, 4, 5]
    .map(
      (value) =>
        `<button type="button" class="review-star" role="radio" aria-checked="false" aria-label="${escapeHtml(
          copy.star.replace('{n}', value),
        )}" data-star="${value}">★</button>`,
    )
    .join('');
  return `<form class="product-review-form" data-review-form novalidate>
        <p class="product-review-form__label">${escapeHtml(copy.formTitle)}</p>
        <div class="review-star-input" role="radiogroup" aria-label="${escapeHtml(copy.starLabel)}" data-star-input>${stars}</div>
        <input class="product-review-form__input" type="text" name="name" maxlength="60" autocomplete="name" placeholder="${escapeHtml(
          copy.namePlaceholder,
        )}" />
        <textarea class="product-review-form__input product-review-form__text" name="text" rows="2" maxlength="600" placeholder="${escapeHtml(
          copy.textPlaceholder,
        )}"></textarea>
        <div class="product-review-form__photo">
          <input type="file" accept="image/*" data-review-photo-input hidden />
          <button type="button" class="product-review-form__photo-btn" data-review-photo-pick>📷 ${escapeHtml(
            copy.photoLabel,
          )}</button>
          <div class="product-review-form__preview" data-review-preview hidden>
            <img alt="" data-review-preview-img />
            <button type="button" class="product-review-form__photo-btn product-review-form__photo-btn--ghost" data-review-photo-remove>${escapeHtml(
              copy.photoRemove,
            )}</button>
          </div>
        </div>
        <button type="submit" class="btn btn-primary product-review-form__submit" data-review-submit>${escapeHtml(
          copy.submit,
        )}</button>
        <p class="form-error" data-review-feedback role="status" hidden></p>
      </form>`;
}

/**
 * Wires the review section that lives inside a product's modal.
 * Returns { show(productId), hide(), destroy() }.
 */
export function createProductReviews(container, { lang = 'ar' } = {}) {
  if (!container) return { show() {}, hide() {}, destroy() {} };

  const copy = reviewCopy(lang);
  container.innerHTML = `<div class="product-reviews__head">
        <h3 class="product-reviews__title">${escapeHtml(copy.title)}</h3>
        <span class="product-reviews__summary" data-review-summary hidden></span>
      </div>
      <div class="product-reviews__list" data-review-list aria-live="polite"></div>
      ${formMarkup(copy)}`;

  const list = container.querySelector('[data-review-list]');
  const summary = container.querySelector('[data-review-summary]');
  const form = container.querySelector('[data-review-form]');
  const starWrap = container.querySelector('[data-star-input]');
  const starButtons = Array.from(container.querySelectorAll('[data-star]'));
  const nameInput = form.querySelector('[name="name"]');
  const textInput = form.querySelector('[name="text"]');
  const photoInput = container.querySelector('[data-review-photo-input]');
  const photoPick = container.querySelector('[data-review-photo-pick]');
  const photoRemove = container.querySelector('[data-review-photo-remove]');
  const preview = container.querySelector('[data-review-preview]');
  const previewImg = container.querySelector('[data-review-preview-img]');
  const submitButton = container.querySelector('[data-review-submit]');
  const feedback = container.querySelector('[data-review-feedback]');

  let currentId = '';
  let unsubscribe = null;
  let rating = 0;
  let photoFile = null;
  let previewUrl = '';

  function paintStars() {
    starButtons.forEach((button) => {
      const value = Number(button.dataset.star);
      const on = value <= rating;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-checked', String(value === rating));
    });
  }

  function clearPhoto() {
    photoFile = null;
    photoInput.value = '';
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
    }
    previewImg.removeAttribute('src');
    preview.hidden = true;
    photoPick.hidden = false;
  }

  function resetForm() {
    rating = 0;
    paintStars();
    form.reset();
    clearPhoto();
    hideMessage(feedback);
    submitButton.disabled = false;
    submitButton.textContent = copy.submit;
  }

  starWrap.addEventListener('click', (event) => {
    const button = event.target.closest('[data-star]');
    if (!button) return;
    rating = clampRating(button.dataset.star);
    paintStars();
    hideMessage(feedback);
  });

  photoPick.addEventListener('click', () => photoInput.click());

  photoInput.addEventListener('change', () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    photoFile = file;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    previewImg.src = previewUrl;
    preview.hidden = false;
    photoPick.hidden = true;
  });

  photoRemove.addEventListener('click', () => {
    photoInput.value = '';
    clearPhoto();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!rating) {
      showMessage(feedback, copy.needStars, 'error');
      return;
    }
    if (!currentId) return;
    submitButton.disabled = true;
    hideMessage(feedback);
    try {
      let image = '';
      if (photoFile) {
        submitButton.textContent = copy.compressing;
        image = await compressReviewPhoto(photoFile);
        submitButton.textContent = copy.sending;
      } else {
        submitButton.textContent = copy.sending;
      }
      const review = normalizeProductReview({
        productId: currentId,
        rating,
        name: nameInput.value,
        text: textInput.value,
        image,
      });
      await addDoc(reviewsRef, {
        ...review,
        status: 'approved',
        createdAt: serverTimestamp(),
      });
      resetForm();
      showMessage(feedback, copy.success, 'success');
    } catch (error) {
      console.error('Product review submission failed', error);
      const photoProblem = error && (error.message === 'photo-too-large' || error.message === 'photo-unreadable');
      showMessage(feedback, photoProblem ? copy.photoError : copy.error, 'error');
      submitButton.disabled = false;
      submitButton.textContent = copy.submit;
    }
  });

  function renderReviews(reviews) {
    const rows = Array.isArray(reviews) ? reviews.slice(0, 30) : [];
    list.innerHTML = reviewListMarkup(rows, copy, lang);
    const summaryData = averageRating(rows);
    if (summaryData) {
      summary.textContent = reviewSummaryText(summaryData, lang);
      summary.hidden = false;
    } else {
      summary.hidden = true;
      summary.textContent = '';
    }
  }

  function stopWatching() {
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  }

  function show(productId) {
    const id = String(productId || '');
    if (!id) return;
    currentId = id;
    container.hidden = false;
    resetForm();
    list.innerHTML = `<p class="product-reviews__state">${escapeHtml(copy.loading)}</p>`;
    summary.hidden = true;
    stopWatching();
    const approvedForProduct = query(
      reviewsRef,
      where('productId', '==', id),
      where('status', '==', 'approved'),
    );
    unsubscribe = onSnapshot(
      approvedForProduct,
      (snapshot) => {
        if (currentId !== id) return;
        const reviews = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        renderReviews(reviews);
      },
      (error) => {
        if (currentId !== id) return;
        console.error('Product reviews could not be loaded', error);
        list.innerHTML = `<p class="product-reviews__state">${escapeHtml(copy.loadError)}</p>`;
      },
    );
  }

  function hide() {
    stopWatching();
    currentId = '';
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
    }
  }

  return { show, hide, destroy: hide };
}
