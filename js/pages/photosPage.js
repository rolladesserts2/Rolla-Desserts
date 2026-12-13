/**
 * ROLLA DESSERTS — customer photos page (photos.html / photos-ar.html).
 *
 * Customers send a photo of their order; nothing is published until the
 * family approves it in the dashboard. The page itself only ever reads
 * approved photos.
 */

import {
  addDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { customerPhotosRef } from '../core/firestore.js';
import { getUserProfile, watchAuth } from '../store/auth.js';
import {
  approvedPhotos,
  createPhotoDataUrl,
  normalizePhotoName,
  photoDataUrlBytes,
  validatePhotoFile,
} from '../core/customer-photos.js';

const isArabic = document.documentElement.lang === 'ar';

const STRINGS = isArabic
  ? {
      signedOutTitle: 'سجّل الدخول عشان ترفع صورة طلبك',
      signedOutText: 'الصور بتاعة العملاء بتظهر بعد ما نراجعها ونوافق عليها.',
      signIn: 'سجّل الدخول',
      signUp: 'اعمل حساب جديد',
      fileLabel: 'صورة الطلب',
      nameLabel: 'اسمك',
      send: 'ابعت الصورة',
      sending: 'جارٍ إرسال الصورة…',
      note: 'كل صورة بنراجعها قبل ما تنشر. الصورة بتتصغّر على جهازك قبل الإرسال.',
      previewAlt: 'معاينة الصورة',
      success: 'وصلت صورتك. هنراجعها وننشرها هنا قريب.',
      required: 'اختار صورة الأول.',
      gridTitle: 'صور العملاء',
      empty: 'لسه مفيش صور منشورة. كن أول واحد يبعت صورة من طلبه.',
      loading: 'جارٍ تحميل الصور…',
      loadError: 'تعذّر تحميل الصور دلوقتي. جرّب تحديث الصفحة.',
      countLabel: (count) => `${count} ${count === 1 ? 'صورة' : 'صور'}`,
      unknownCustomer: 'عميل رولا',
      errors: {
        'photo.unsupported': 'الصورة لازم تكون JPG أو PNG أو WebP.',
        'photo.empty': 'الملف فاضي، جرّب صورة تانية.',
        'photo.tooLarge': 'الصورة كبيرة أوي، جرّب صورة أصغر.',
        'photo.tooLargeAfterResize': 'الصورة كبيرة أوي بعد التصغير، جرّب صورة أصغر.',
        fallback: 'تعذّر إرسال الصورة. حاول مرة أخرى.',
      },
    }
  : {
      signedOutTitle: 'Sign in to share a photo of your order',
      signedOutText: 'Customer photos appear here after we review and approve them.',
      signIn: 'Sign in',
      signUp: 'Create an account',
      fileLabel: 'Photo of your order',
      nameLabel: 'Your name',
      send: 'Send the photo',
      sending: 'Sending your photo…',
      note: 'Every photo is reviewed before it is published. It is resized on your device first.',
      previewAlt: 'Photo preview',
      success: 'Your photo arrived. We will review it and publish it here soon.',
      required: 'Choose a photo first.',
      gridTitle: 'Customer photos',
      empty: 'No customer photos yet. Be the first to share one from your order.',
      loading: 'Loading photos…',
      loadError: 'Photos could not be loaded right now. Try refreshing the page.',
      countLabel: (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`,
      unknownCustomer: 'Rolla customer',
      errors: {
        'photo.unsupported': 'The photo must be a JPG, PNG or WebP image.',
        'photo.empty': 'That file is empty. Try another photo.',
        'photo.tooLarge': 'That photo is too large. Try a smaller one.',
        'photo.tooLargeAfterResize': 'That photo is still too large after resizing. Try a smaller one.',
        fallback: 'The photo could not be sent. Please try again.',
      },
    };

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showFeedback(element, message, tone) {
  if (!element) return;
  element.textContent = message;
  element.hidden = !message;
  element.dataset.tone = tone || '';
}

function errorMessage(error) {
  const code = String(error?.message || '');
  return STRINGS.errors[code] || STRINGS.errors.fallback;
}

const gate = document.querySelector('[data-photo-gate]');
const form = document.querySelector('[data-photo-form]');
const fileInput = document.querySelector('[data-photo-file]');
const nameInput = document.querySelector('[data-photo-name]');
const preview = document.querySelector('[data-photo-preview]');
const submitButton = document.querySelector('[data-photo-submit]');
const feedback = document.querySelector('[data-photo-feedback]');
const grid = document.querySelector('[data-photo-grid]');
const emptyState = document.querySelector('[data-photo-empty]');
const countLabel = document.querySelector('[data-photo-count]');

let signedIn = false;
let sending = false;
let pendingImage = '';
let currentUid = '';

/* ------------------------------------------------------------------ */
/* Upload                                                              */
/* ------------------------------------------------------------------ */

if (gate) {
  gate.querySelectorAll('[data-photo-signin]').forEach((link) => {
    link.setAttribute('href', `sign-in.html?next=${isArabic ? 'photos-ar.html' : 'photos.html'}`);
  });
  gate.querySelectorAll('[data-photo-signup]').forEach((link) => {
    link.setAttribute('href', `sign-up.html?next=${isArabic ? 'photos-ar.html' : 'photos.html'}`);
  });
}

function applyAuthState() {
  if (gate) gate.hidden = signedIn;
  if (form) form.hidden = !signedIn;
}

fileInput?.addEventListener('change', async () => {
  pendingImage = '';
  showFeedback(feedback, '', '');
  if (preview) preview.hidden = true;

  const file = fileInput.files && fileInput.files[0];
  if (!file) return;

  const invalid = validatePhotoFile(file);
  if (invalid) {
    showFeedback(feedback, STRINGS.errors[invalid] || STRINGS.errors.fallback, 'error');
    fileInput.value = '';
    return;
  }

  if (submitButton) submitButton.disabled = true;
  try {
    pendingImage = await createPhotoDataUrl(file);
    if (preview) {
      preview.src = pendingImage;
      preview.hidden = false;
    }
  } catch (error) {
    showFeedback(feedback, errorMessage(error), 'error');
    fileInput.value = '';
  } finally {
    if (submitButton) submitButton.disabled = sending;
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  if (!signedIn) return;

  if (!pendingImage) {
    showFeedback(feedback, STRINGS.required, 'error');
    return;
  }

  const name = normalizePhotoName(nameInput?.value, STRINGS.unknownCustomer);
  sending = true;
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = STRINGS.sending;
  }
  showFeedback(feedback, '', '');

  try {
    await addDoc(customerPhotosRef, {
      userId: currentUid,
      name,
      image: pendingImage,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    form.reset();
    pendingImage = '';
    if (preview) preview.hidden = true;
    showFeedback(feedback, STRINGS.success, 'success');
  } catch (error) {
    console.error('Customer photo submission failed', error);
    showFeedback(feedback, STRINGS.errors.fallback, 'error');
  } finally {
    sending = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = STRINGS.send;
    }
  }
});

/* ------------------------------------------------------------------ */
/* Approved photos                                                     */
/* ------------------------------------------------------------------ */

function renderPhotos(photos) {
  if (!grid) return;
  if (countLabel) countLabel.textContent = photos.length ? STRINGS.countLabel(photos.length) : '';
  if (emptyState) emptyState.hidden = photos.length > 0;
  grid.innerHTML = photos
    .map((photo) => {
      const src = photoDataUrlBytes(photo.image) > 0 ? String(photo.image) : '';
      if (!src) return '';
      const name = normalizePhotoName(photo.name, STRINGS.unknownCustomer);
      return `
        <figure class="photo-card">
          <img class="photo-card__img" src="${src}" alt="${escapeHtml(name)}" loading="lazy" />
          <figcaption class="photo-card__name">${escapeHtml(name)}</figcaption>
        </figure>`;
    })
    .join('');
}

if (grid) {
  if (emptyState) {
    emptyState.hidden = false;
    emptyState.textContent = STRINGS.loading;
  }
  onSnapshot(
    query(customerPhotosRef, where('status', '==', 'approved')),
    (snapshot) => {
      const photos = approvedPhotos(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
      renderPhotos(photos);
      if (emptyState) emptyState.textContent = STRINGS.empty;
    },
    (error) => {
      console.error('Customer photos could not be loaded', error);
      if (emptyState) {
        emptyState.hidden = false;
        emptyState.textContent = STRINGS.loadError;
      }
    },
  );
}

/* ------------------------------------------------------------------ */
/* Sign-in gate                                                        */
/* ------------------------------------------------------------------ */

watchAuth(async (user) => {
  signedIn = Boolean(user);
  currentUid = user?.uid || '';
  if (!signedIn) {
    pendingImage = '';
    if (preview) preview.hidden = true;
  }
  applyAuthState();
  if (!user || !nameInput || nameInput.value) return;

  try {
    const profile = await getUserProfile(user.uid);
    if (profile?.fullName && !nameInput.value) nameInput.value = profile.fullName;
  } catch {
    /* the name is a convenience; the customer can type it */
  }
});
