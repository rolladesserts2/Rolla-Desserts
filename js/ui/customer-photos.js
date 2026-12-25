/**
 * ROLLA DESSERTS — the customer photos page.
 *
 * The wall of photographs, the panel that adds one, and the states in between
 * (loading, empty, failed, sent). The picture is shrunk in the browser and kept
 * inside the document, so there is no Firebase Storage and nothing is billed.
 *
 * A photo is public as soon as it is sent: that is what the live Firestore
 * rules allow (create with status "approved"), so the page never promises a
 * review it cannot perform.
 */

import {
  addDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';

import { auth } from '../config/firebase.js';
import { customerPhotosRef } from '../core/firestore.js';
import { currentUser } from '../store/auth.js';
import { normalizeCustomerPhoto } from '../core/customer-photos.js';
import {
  cpCopy,
  cpCountLabel,
  cpDoneMarkup,
  cpErrorMarkup,
  cpGridMarkup,
  cpSkeletonMarkup,
  cpTileMarkup,
} from '../core/customer-photos-page.js';
import { askSignIn } from './sign-in-gate.js';
import { compressReviewPhoto, makeThumbnail } from './product-reviews.js';
import { bindNameField } from './customer-name.js';
import { writeWithRetry } from '../core/retry-write.js';

const MAX_ON_WALL = 60;
/** The grid tile is 480px on the long edge; the rules cap the thumb at 40000 chars. */
const THUMB = { maxSide: 480, maxChars: 38000 };

function pageLang() {
  return String(document.documentElement.lang || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

function newestFirst(a, b) {
  const timeOf = (photo) =>
    typeof photo?.createdAt?.toMillis === 'function' ? photo.createdAt.toMillis() : 0;
  return timeOf(b) - timeOf(a);
}

function paintCount(total, lang) {
  document.querySelectorAll('[data-cp-count]').forEach((node) => {
    if (total > 0) {
      node.textContent = cpCountLabel(total, lang);
      node.hidden = false;
    } else {
      node.textContent = '';
      node.hidden = true;
    }
  });
}

function showMessage(element, message, tone) {
  if (!element) return;
  element.textContent = message;
  element.dataset.tone = tone === 'success' ? 'success' : 'error';
  element.hidden = false;
}

/* ------------------------------------------------------------------ */
/* The wall                                                           */
/* ------------------------------------------------------------------ */

function startWall({ grid, copy, lang, lightbox }) {
  let unsubscribe = null;
  let photos = [];

  const stop = () => {
    if (typeof unsubscribe === 'function') unsubscribe();
    unsubscribe = null;
  };

  const fail = (error) => {
    console.error('Customer photos could not be loaded', error);
    grid.innerHTML = cpErrorMarkup(copy);
    grid.setAttribute('aria-busy', 'false');
    grid.querySelector('[data-cp-retry]')?.addEventListener('click', load, { once: true });
  };

  function load() {
    stop();
    grid.innerHTML = cpSkeletonMarkup(6);
    grid.setAttribute('aria-busy', 'true');
    const approved = query(customerPhotosRef, where('status', '==', 'approved'));
    unsubscribe = onSnapshot(
      approved,
      (snapshot) => {
        photos = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort(newestFirst)
          .slice(0, MAX_ON_WALL);
        grid.innerHTML = photos.length
          ? `${cpGridMarkup(photos, copy)}${cpTileMarkup(copy)}`
          : cpGridMarkup(photos, copy);
        grid.setAttribute('aria-busy', 'false');
        paintCount(photos.length, lang);
      },
      fail,
    );
  }

  grid.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-cp-open]');
    if (!trigger) return;
    const index = Number(trigger.getAttribute('data-cp-open'));
    const photo = photos[index];
    if (photo) lightbox.open(photo, copy);
  });

  load();
  window.addEventListener('pagehide', stop, { once: true });
  return { reload: load, count: () => photos.length };
}

/* ------------------------------------------------------------------ */
/* The photograph, full size                                          */
/* ------------------------------------------------------------------ */

function initLightbox() {
  const dialog = document.querySelector('[data-cp-lightbox]');
  const img = dialog?.querySelector('[data-cp-lightbox-img]');
  const name = dialog?.querySelector('[data-cp-lightbox-name]');
  const text = dialog?.querySelector('[data-cp-lightbox-text]');
  const close = dialog?.querySelector('[data-cp-lightbox-close]');

  if (!dialog || typeof dialog.showModal !== 'function') {
    return { open() {} };
  }

  close?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    /* A click on the backdrop lands on the dialog box itself. */
    if (event.target === dialog) dialog.close();
  });

  return {
    open(photo, copy) {
      const full = String(photo.image || photo.thumb || '');
      if (!full || !img) return;
      img.src = full;
      img.alt = copy.photoAlt;
      if (name) name.textContent = String(photo.name || '').trim() || copy.anonymous;
      if (text) {
        text.textContent = String(photo.text || '').trim();
        text.dir = 'auto';
      }
      dialog.showModal();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Adding a photo                                                     */
/* ------------------------------------------------------------------ */

function initForm({ form, copy, lang }) {
  const input = form.querySelector('[data-customer-photo-input]');
  const pick = form.querySelector('[data-customer-photo-pick]');
  const preview = form.querySelector('[data-customer-photo-preview]');
  const previewImg = form.querySelector('[data-customer-photo-preview-img]');
  const previewName = form.querySelector('[data-cp-file]');
  const removeButton = form.querySelector('[data-customer-photo-remove]');
  const textInput = form.querySelector('[data-cp-text]') || form.querySelector('[name="text"]');
  const counter = form.querySelector('[data-cp-counter]');
  const submit = form.querySelector('[data-customer-photo-submit]');
  const feedback = form.querySelector('[data-customer-photo-feedback]');
  const signInHint = form.querySelector('[data-cp-signin-hint]');
  const slot = form.parentElement?.querySelector('[data-cp-done-slot]');
  const nameKeeper = bindNameField(form, { lang });

  let file = null;
  let previewUrl = '';

  const paintCounter = () => {
    if (!counter || !textInput) return;
    counter.textContent = `${textInput.value.length} / ${textInput.maxLength || 400}`;
  };

  const clearPhoto = () => {
    file = null;
    if (input) input.value = '';
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
    }
    previewImg?.removeAttribute('src');
    if (preview) preview.hidden = true;
    if (pick) pick.hidden = false;
    if (previewName) previewName.textContent = '';
  };

  pick?.addEventListener('click', () => input?.click());

  input?.addEventListener('change', () => {
    const chosen = input.files && input.files[0];
    if (!chosen) return;
    file = chosen;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(chosen);
    if (previewImg) previewImg.src = previewUrl;
    if (previewName) previewName.textContent = chosen.name || '';
    if (preview) preview.hidden = false;
    if (pick) pick.hidden = true;
    if (feedback) feedback.hidden = true;
  });

  removeButton?.addEventListener('click', clearPhoto);
  textInput?.addEventListener('input', paintCounter);
  paintCounter();

  /* A guest can still pick the photo; the gate answers when they send it. */
  if (signInHint) {
    signInHint.hidden = Boolean(currentUser());
    onAuthStateChanged(auth, (user) => {
      signInHint.hidden = Boolean(user);
    });
  }

  const showDone = () => {
    if (!slot) {
      showMessage(feedback, copy.doneTitle, 'success');
      return;
    }
    slot.innerHTML = cpDoneMarkup(copy);
    slot.hidden = false;
    form.hidden = true;
    slot.querySelector('[data-cp-again]')?.addEventListener('click', () => {
      slot.innerHTML = '';
      slot.hidden = true;
      form.hidden = false;
      pick?.focus();
    });
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!(await askSignIn({ host: form }))) {
      /* The gate says the same thing in full, so the standing hint steps aside. */
      if (signInHint) signInHint.hidden = true;
      return;
    }
    if (!file) {
      showMessage(feedback, copy.needPhoto, 'error');
      pick?.focus();
      return;
    }
    if (!textInput?.value.trim()) {
      showMessage(feedback, copy.needText, 'error');
      textInput?.focus();
      return;
    }
    const name = nameKeeper.get();
    if (!name) {
      showMessage(feedback, copy.needName, 'error');
      form.querySelector('[data-name-input]')?.focus();
      return;
    }

    const label = submit ? submit.textContent : '';
    if (submit) submit.disabled = true;
    if (feedback) feedback.hidden = true;
    try {
      if (submit) submit.textContent = copy.preparing;
      const image = await compressReviewPhoto(file);
      /* A smaller copy for the wall; the full one opens on the photograph. */
      const thumb = await makeThumbnail(file, THUMB).catch(() => '');
      if (submit) submit.textContent = copy.sending;
      const photo = normalizeCustomerPhoto({ name, text: textInput.value, image });
      const account = currentUser();
      await writeWithRetry(() =>
        addDoc(customerPhotosRef, {
          ...photo,
          ...(thumb ? { thumb } : {}),
          ...(account ? { userId: account.uid } : {}),
          status: 'approved',
          createdAt: serverTimestamp(),
        }),
      );
      form.reset();
      clearPhoto();
      paintCounter();
      nameKeeper.remember(name);
      showDone();
    } catch (error) {
      console.error('Customer photo upload failed', error);
      const photoProblem =
        error && (error.message === 'photo-too-large' || error.message === 'photo-unreadable');
      showMessage(feedback, photoProblem ? copy.photoError : copy.error, 'error');
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent = label || copy.submit;
      }
    }
  });
}

/* ------------------------------------------------------------------ */

export function initCustomerPhotosPage() {
  const grid = document.querySelector('[data-customer-photo-grid]');
  const form = document.querySelector('[data-customer-photo-form]');
  if (!grid && !form) return;

  const lang = pageLang();
  const copy = cpCopy(lang);
  const lightbox = initLightbox();

  if (grid) startWall({ grid, copy, lang, lightbox });
  if (form) initForm({ form, copy, lang });
}
