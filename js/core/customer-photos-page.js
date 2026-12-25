/**
 * ROLLA DESSERTS — the customer photos page, the parts that hold no DOM.
 *
 * One document in `customerPhotos` is one photograph of the food that reached
 * a customer, their words under it and the name they post under. This module
 * turns those documents into the wall on photos.html / photos-ar.html, and
 * carries every word the page says, so both languages come from one place.
 *
 * Everything here is pure: it returns strings and can be tested in Node.
 */

import { escapeHtml } from './customer-photos.js';

const CAMERA_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M4 8.5h2.6l1.2-2h8.4l1.2 2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4"/></svg>`;

const APERTURE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 3 8.2 9.6M21 12h-7.6M12 21l3.8-6.6M3 12h7.6M8.2 14.4 12 21M15.8 9.6 12 3M15.8 14.4 21 12" stroke-linecap="round"/></svg>`;

const ARROW_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M4 12h15M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const CHECK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const CLOSE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/></svg>`;

const AR_COPY = {
  photoAlt: 'صورة أكل رفعها عميل',
  viewPhoto: 'شوف الصورة بحجمها',
  anonymous: 'عميل رولا',
  count: (total) => (total === 1 ? 'صورة واحدة' : `${total} صورة`),
  wallLabel: 'الحيطة',
  wallMeta: 'الأحدث الأول',
  emptyTitle: 'لسه مفيش صور',
  emptyLede: 'أول صورة على الحيطة ممكن تكون صورتك. صوّر الأكل اللي وصلك، اكتب رأيك، واكتب اسمك.',
  emptyNote: 'مفيش صور عملاء على الموقع لحد دلوقتي.',
  cta: 'ضيف صورتك',
  tileLabel: 'ضيف صورتك',
  tileSub: 'صورة من موبايلك وكلمتك',
  errorTitle: 'مقدرناش نحمّل الصور',
  errorLede: 'الشبكة قطعت في النص. جرّب تاني بعد لحظة.',
  retry: 'جرّب تاني',
  pick: 'اختار صورة الأكل',
  pickHint: 'صورة واحدة من موبايلك',
  remove: 'شيل الصورة',
  nameLabel: 'اسمك',
  namePlaceholder: 'اسمك',
  textLabel: 'كلمتك',
  textPlaceholder: 'إيه رأيك في الأكل؟',
  submit: 'ارفع الصورة',
  preparing: 'بنجهّز الصورة…',
  sending: 'بنرفع الصورة…',
  publicNote: 'الصورة والاسم بيظهروا لكل الناس على الصفحة دي.',
  signInNote: 'محتاج حساب عشان تنشر صورتك.',
  signInAction: 'ادخل أو اعمل حساب',
  needPhoto: 'اختار صورة الأكل الأول.',
  needText: 'اكتب رأيك في الأكل.',
  needName: 'اكتب اسمك.',
  photoError: 'الصورة دي مش مقروءة أو كبيرة أوي. جرّب صورة تانية.',
  error: 'مقدرناش نرفع الصورة. جرّب تاني.',
  doneTitle: 'وصلت الصورة',
  doneLede: 'صورتك بقت على الحيطة مع اسمك وكلمتك. شكرًا إنك شاركت.',
  doneSee: 'شوفها على الحيطة',
  doneAgain: 'ارفع صورة تانية',
  close: 'اقفل',
};

const EN_COPY = {
  photoAlt: 'A photo of the food uploaded by a customer',
  viewPhoto: 'View this photo',
  anonymous: 'Rolla customer',
  count: (total) => (total === 1 ? 'One photo' : `${total} photos`),
  wallLabel: 'The wall',
  wallMeta: 'Newest first',
  emptyTitle: 'No photos yet',
  emptyLede: 'The first photo on the wall could be yours. Photograph the food that reached you, add a line about it and your name.',
  emptyNote: 'No customer photos on the site yet.',
  cta: 'Add your photo',
  tileLabel: 'Add your photo',
  tileSub: 'A photo from your phone, and your words',
  errorTitle: "We couldn't load the photos",
  errorLede: 'The connection dropped. Try again in a moment.',
  retry: 'Try again',
  pick: 'Choose your food photo',
  pickHint: 'One photo, straight from your phone',
  remove: 'Remove photo',
  nameLabel: 'Your name',
  namePlaceholder: 'Your name',
  textLabel: 'Your words',
  textPlaceholder: 'How was the food?',
  submit: 'Upload photo',
  preparing: 'Preparing your photo…',
  sending: 'Uploading your photo…',
  publicNote: 'Your photo and your name are public on this page.',
  signInNote: 'You need an account to post your photo.',
  signInAction: 'Sign in or create one',
  needPhoto: 'Choose your food photo first.',
  needText: 'Write a line about the food.',
  needName: 'Add your name.',
  photoError: "That photo can't be read or is too large. Try another one.",
  error: "We couldn't upload your photo. Please try again.",
  doneTitle: 'Your photo is in',
  doneLede: 'It is on the wall with your name and your words. Thank you for sharing it.',
  doneSee: 'See it on the wall',
  doneAgain: 'Upload another',
  close: 'Close',
};

export function cpCopy(lang = 'ar') {
  return String(lang).toLowerCase().startsWith('ar') ? AR_COPY : EN_COPY;
}

/** "12 photos" / "١٢ صورة" — never shown for an empty wall. */
export function cpCountLabel(total, lang = 'ar') {
  return cpCopy(lang).count(Math.max(0, Number(total) || 0));
}

function nameOf(photo, copy) {
  const name = String(photo && photo.name ? photo.name : '').trim();
  return name || copy.anonymous;
}

function sourceOf(photo) {
  const image = String((photo && photo.image) || '');
  const thumb = String((photo && photo.thumb) || '');
  return { full: image, tile: thumb || image };
}

/**
 * One photograph. The first one on the page is the feature: the large frame
 * that carries the wall, the rest sit in the grid under it.
 */
export function cpCardMarkup(photo = {}, index = 0, copy = cpCopy('ar'), { feature = false } = {}) {
  const { full, tile } = sourceOf(photo);
  const text = String(photo.text || '').trim();
  const loading = feature ? 'eager' : 'lazy';
  return `<article class="cp-card${feature ? ' cp-card--feature' : ''}">
        ${
          full || tile
            ? `<button type="button" class="cp-card__media" data-cp-open="${Number(index) || 0}" aria-label="${escapeHtml(
                `${copy.viewPhoto} — ${nameOf(photo, copy)}`,
              )}">
          <img src="${escapeHtml(tile)}" data-full="${escapeHtml(full)}" alt="${escapeHtml(
            copy.photoAlt,
          )}" loading="${loading}" decoding="async" />
        </button>`
            : ''
        }
        <div class="cp-card__body">
          <span class="cp-card__rule" aria-hidden="true"></span>
          ${text ? `<p class="cp-card__text" dir="auto">${escapeHtml(text)}</p>` : ''}
          <p class="cp-card__name" dir="auto">${escapeHtml(nameOf(photo, copy))}</p>
        </div>
      </article>`;
}

/** The last tile of the wall, which takes the customer to the form. */
export function cpTileMarkup(copy = cpCopy('ar')) {
  return `<a class="cp-tile" href="#add-photo">
        <span class="cp-tile__icon" aria-hidden="true">${CAMERA_ICON}</span>
        <span class="cp-tile__copy">
          <span class="cp-tile__label">${escapeHtml(copy.tileLabel)}</span>
          <span class="cp-tile__sub">${escapeHtml(copy.tileSub)}</span>
        </span>
        <span class="cp-tile__arrow" aria-hidden="true">${ARROW_ICON}</span>
      </a>`;
}

export function cpGridMarkup(photos = [], copy = cpCopy('ar')) {
  const rows = (Array.isArray(photos) ? photos : []).filter(Boolean);
  if (!rows.length) return cpEmptyMarkup(copy);
  return rows
    .map((photo, index) => cpCardMarkup(photo, index, copy, { feature: index === 0 }))
    .join('');
}

export function cpEmptyMarkup(copy = cpCopy('ar')) {
  return `<div class="cp-state cp-state--empty">
        <div class="cp-state__frame" aria-hidden="true">${APERTURE_ICON}</div>
        <h2 class="cp-state__title">${escapeHtml(copy.emptyTitle)}</h2>
        <p class="cp-state__lede">${escapeHtml(copy.emptyLede)}</p>
        <a class="btn btn-amber" href="#add-photo">${escapeHtml(copy.cta)}</a>
        <p class="cp-state__note">${escapeHtml(copy.emptyNote)}</p>
      </div>`;
}

export function cpErrorMarkup(copy = cpCopy('ar')) {
  return `<div class="cp-state cp-state--error">
        <div class="cp-state__frame" aria-hidden="true">${CAMERA_ICON}</div>
        <h2 class="cp-state__title">${escapeHtml(copy.errorTitle)}</h2>
        <p class="cp-state__lede">${escapeHtml(copy.errorLede)}</p>
        <button type="button" class="btn btn-ghost" data-cp-retry>${escapeHtml(copy.retry)}</button>
      </div>`;
}

export function cpSkeletonMarkup(count = 6) {
  const total = Math.max(1, Number(count) || 1);
  let markup = `<div class="cp-skel cp-skel--feature" aria-hidden="true">
        <div class="cp-skel__media"></div>
        <div class="cp-skel__lines">
          <div class="cp-skel__line"></div>
          <div class="cp-skel__line cp-skel__line--short"></div>
        </div>
      </div>`;
  for (let index = 1; index < total; index += 1) {
    markup += `<div class="cp-skel" aria-hidden="true">
        <div class="cp-skel__media"></div>
        <div class="cp-skel__line"></div>
        <div class="cp-skel__line cp-skel__line--short"></div>
      </div>`;
  }
  return markup;
}

export function cpDoneMarkup(copy = cpCopy('ar')) {
  return `<div class="cp-done" data-cp-done>
        <span class="cp-done__mark" aria-hidden="true">${CHECK_ICON}</span>
        <h3 class="cp-done__title">${escapeHtml(copy.doneTitle)}</h3>
        <p class="cp-done__lede">${escapeHtml(copy.doneLede)}</p>
        <div class="cp-done__actions">
          <a class="btn btn-ghost btn-sm" href="#wall">${escapeHtml(copy.doneSee)}</a>
          <button type="button" class="btn btn-ghost btn-sm" data-cp-again>${escapeHtml(copy.doneAgain)}</button>
        </div>
      </div>`;
}

export const CP_ICONS = {
  camera: CAMERA_ICON,
  aperture: APERTURE_ICON,
  arrow: ARROW_ICON,
  check: CHECK_ICON,
  close: CLOSE_ICON,
};
