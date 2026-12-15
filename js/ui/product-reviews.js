/**
 * ROLLA DESSERTS — the review form and the review list under a product.
 *
 * The customer picks stars and may leave a name and a few words. Photos are
 * not part of this dialog: the compression helper below is kept for the
 * customer-photos tab that will take them, and the rules already accept an
 * `image` field when that lands.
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
import { auth } from '../store/firebase.js';
import { bindNameField } from './customer-name.js';
import { askSignIn } from './sign-in-gate.js';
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
import { writeWithRetry } from '../core/retry-write.js';

/** Tried in order until the encoded photo fits under the size cap. */
const QUALITY_STEPS = [0.75, 0.65, 0.55, 0.45, 0.35];
/** A file bigger than this is refused before it is even decoded. */
const PHOTO_MAX_INPUT_BYTES = 20 * 1024 * 1024;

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
  /* Refuse a huge file before decoding it, so a 40MB photo never freezes a phone. */
  if (Number(file.size) > PHOTO_MAX_INPUT_BYTES) throw new Error('photo-too-large');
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

/**
 * A small copy for grids and lists, so a page of photos does not download every
 * full-size image. 240px on the long edge is enough for a tile.
 */
export async function makeThumbnail(file, { maxSide = 240, maxChars = 24000 } = {}) {
  return compressReviewPhoto(file, { maxSide, maxChars });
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
        <label class="product-review-form__field" data-name-field>
          <input class="product-review-form__input" type="text" name="name" data-name-input maxlength="60" autocomplete="nickname" placeholder="${escapeHtml(
            copy.namePlaceholder,
          )}" />
        </label>
        <textarea class="product-review-form__input product-review-form__text" name="text" rows="2" maxlength="600" placeholder="${escapeHtml(
          copy.textPlaceholder,
        )}"></textarea>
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
  const submitButton = container.querySelector('[data-review-submit]');
  const feedback = container.querySelector('[data-review-feedback]');
  const nameKeeper = bindNameField(form, { lang });

  let currentId = '';
  let unsubscribe = null;
  let rating = 0;

  function paintStars() {
    starButtons.forEach((button) => {
      const value = Number(button.dataset.star);
      const on = value <= rating;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-checked', String(value === rating));
    });
  }

  function resetForm() {
    rating = 0;
    paintStars();
    form.reset();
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

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!(await askSignIn({ host: form }))) return;
    if (!rating) {
      showMessage(feedback, copy.needStars, 'error');
      return;
    }
    if (!nameKeeper.get()) {
      showMessage(feedback, copy.needName, 'error');
      nameInput?.focus();
      return;
    }
    if (!currentId) return;
    submitButton.disabled = true;
    hideMessage(feedback);
    try {
      submitButton.textContent = copy.sending;
      const review = normalizeProductReview({
        productId: currentId,
        rating,
        name: nameKeeper.get(),
        text: textInput.value,
      });
      const account = auth.currentUser;
      const payload = {
        ...review,
        /* The review belongs to the signed-in account, not just to a typed
           name, so the dashboard can tell who wrote it. */
        ...(account ? { userId: account.uid } : {}),
        status: 'approved',
        createdAt: serverTimestamp(),
      };
      /* The first seconds of a fresh session can fail with a Firestore
         "unavailable" error; one short retry saves the review instead of
         showing the customer an error. */
      await writeWithRetry(() => addDoc(reviewsRef, payload));
      nameKeeper.remember(review.name);
      resetForm();
      showMessage(feedback, copy.success, 'success');
    } catch (error) {
      console.error('Product review submission failed', error);
      showMessage(feedback, copy.error, 'error');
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
  }

  return { show, hide, destroy: hide };
}
