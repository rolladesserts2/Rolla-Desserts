/**
 * ROLLA DESSERTS — the customer photos page.
 *
 * Anyone can upload a picture of the food that reached them with their opinion
 * and their name. The picture is shrunk in the browser and stored inside the
 * document, so there is no Firebase Storage and no billing. A photo shows on
 * the page for everyone as soon as it is sent.
 */

import {
  addDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { customerPhotosRef } from '../core/firestore.js';
import { currentUser } from '../store/auth.js';
import {
  customerPhotoCopy,
  customerPhotoGridMarkup,
  escapeHtml,
  normalizeCustomerPhoto,
} from '../core/customer-photos.js';
import { askSignIn } from './sign-in-gate.js';
import { compressReviewPhoto, makeThumbnail } from './product-reviews.js';
import { bindNameField } from './customer-name.js';
import { writeWithRetry } from '../core/retry-write.js';

function showMessage(element, message, tone) {
  if (!element) return;
  element.textContent = message;
  element.classList.remove('form-error', 'form-success', 'is-visible');
  element.classList.add(tone === 'success' ? 'form-success' : 'form-error');
  if (tone === 'success') element.classList.add('is-visible');
  element.hidden = false;
}

export function initCustomerPhotosPage() {
  const form = document.querySelector('[data-customer-photo-form]');
  const grid = document.querySelector('[data-customer-photo-grid]');
  if (!form && !grid) return;

  const lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
  const copy = customerPhotoCopy(lang);

  if (form) {
    const photoInput = form.querySelector('[data-customer-photo-input]');
    const photoPick = form.querySelector('[data-customer-photo-pick]');
    const preview = form.querySelector('[data-customer-photo-preview]');
    const previewImg = form.querySelector('[data-customer-photo-preview-img]');
    const removeButton = form.querySelector('[data-customer-photo-remove]');
    const textInput = form.querySelector('[name="text"]');
    const submitButton = form.querySelector('[data-customer-photo-submit]');
    const feedback = form.querySelector('[data-customer-photo-feedback]');
    const nameKeeper = bindNameField(form, { lang });

    let photoFile = null;
    let previewUrl = '';

    const clearPhoto = () => {
      photoFile = null;
      photoInput.value = '';
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = '';
      }
      previewImg.removeAttribute('src');
      preview.hidden = true;
      photoPick.hidden = false;
    };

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

    removeButton.addEventListener('click', clearPhoto);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!(await askSignIn({ host: form }))) return;
      if (!photoFile) {
        showMessage(feedback, copy.needPhoto, 'error');
        return;
      }
      if (!textInput.value.trim()) {
        showMessage(feedback, copy.needText, 'error');
        textInput.focus();
        return;
      }
      const name = nameKeeper.get();
      if (!name) {
        showMessage(feedback, copy.needName, 'error');
        form.querySelector('[data-name-input]')?.focus();
        return;
      }

      submitButton.disabled = true;
      feedback.hidden = true;
      try {
        submitButton.textContent = copy.compressing;
        const image = await compressReviewPhoto(photoFile);
        /* A small copy for the grid; the full one opens with the photo. */
        const thumb = await makeThumbnail(photoFile).catch(() => '');
        submitButton.textContent = copy.sending;
        const photo = normalizeCustomerPhoto({
          name,
          text: textInput.value,
          image,
        });
        /* The photo belongs to the account that sent it, not just to a typed
           name, so the dashboard can show it on that customer's profile. */
        const account = currentUser();
        await writeWithRetry(() => addDoc(customerPhotosRef, {
          ...photo,
          ...(thumb ? { thumb } : {}),
          ...(account ? { userId: account.uid } : {}),
          status: 'approved',
          createdAt: serverTimestamp(),
        }));
        form.reset();
        clearPhoto();
        nameKeeper.remember(name);
        showMessage(feedback, copy.success, 'success');
      } catch (error) {
        console.error('Customer photo upload failed', error);
        const photoProblem =
          error && (error.message === 'photo-too-large' || error.message === 'photo-unreadable');
        showMessage(feedback, photoProblem ? copy.photoError : copy.error, 'error');
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = copy.submit;
      }
    });
  }

  if (grid) {
    grid.innerHTML = `<p class="customer-photo-state">${escapeHtml(copy.loading)}</p>`;
    const approved = query(customerPhotosRef, where('status', '==', 'approved'));
    const unsubscribe = onSnapshot(
      approved,
      (snapshot) => {
        const photos = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort((a, b) => {
            const aTime = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
            const bTime = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
            return bTime - aTime;
          })
          .slice(0, 60);
        grid.innerHTML = customerPhotoGridMarkup(photos, copy);
      },
      (error) => {
        console.error('Customer photos could not be loaded', error);
        grid.innerHTML = `<p class="customer-photo-state">${escapeHtml(copy.loadError)}</p>`;
      },
    );
    window.addEventListener('pagehide', unsubscribe, { once: true });
  }
}
