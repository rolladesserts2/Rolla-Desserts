/**
 * ROLLA DESSERTS — customer photos, the parts that hold no DOM.
 *
 * A customer photo is one document in `customerPhotos`: the picture of the food
 * that reached them, their opinion underneath it, and their name. The picture is
 * a compressed JPEG data URL stored inside the document, so nothing needs
 * Firebase Storage and nothing gets billed.
 *
 * Everything here is pure so it can be tested without a browser.
 */

export const NAME_LIMIT = 60;
export const TEXT_LIMIT = 400;
export const PHOTO_MAX_CHARS = 120000;
/** Where a device keeps the name it posts under, so it is typed once. */
export const NAME_STORAGE_KEY = 'rolla.customerPhotoName';

const JPEG_DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

/** Throws instead of writing something the Firestore rules would refuse. */
export function normalizeCustomerPhoto(input = {}) {
  const name = String(input.name || '').trim().slice(0, NAME_LIMIT);
  const text = String(input.text || '').trim().slice(0, TEXT_LIMIT);
  const image = String(input.image || '');

  if (!name) throw new Error('invalid-customer-photo');
  if (!text) throw new Error('invalid-customer-photo');
  if (!image || !JPEG_DATA_URL.test(image)) throw new Error('invalid-customer-photo');
  if (image.length > PHOTO_MAX_CHARS + 20000) throw new Error('photo-too-large');

  return { name, text, image };
}

export function customerPhotoCardMarkup(photo = {}, copy = customerPhotoCopy('ar')) {
  const name = String(photo.name || '').trim() || copy.anonymous;
  const text = String(photo.text || '').trim();
  const image = String(photo.image || '');
  return `<article class="customer-photo-card">
        ${image ? `<img class="customer-photo-card__photo" src="${escapeHtml(photo.thumb || image)}" data-full="${escapeHtml(image)}" alt="${escapeHtml(copy.photoAlt)}" loading="lazy" decoding="async" />` : ''}
        ${text ? `<p class="customer-photo-card__text" dir="auto">${escapeHtml(text)}</p>` : ''}
        <strong class="customer-photo-card__name">${escapeHtml(name)}</strong>
      </article>`;
}

export function customerPhotoGridMarkup(photos = [], copy = customerPhotoCopy('ar')) {
  const rows = Array.isArray(photos) ? photos : [];
  if (!rows.length) return `<p class="customer-photo-state">${escapeHtml(copy.empty)}</p>`;
  return rows.map((photo) => customerPhotoCardMarkup(photo, copy)).join('');
}

const AR_COPY = {
  empty: 'لسه مفيش صور من العملاء. أول صورة ممكن تكون صورتك.',
  photoAlt: 'صورة أكل رفعها عميل',
  anonymous: 'عميل رولا',
  pick: 'اختر صورة الأكل',
  remove: 'شيل الصورة',
  opinionLabel: 'رأيك',
  opinionPlaceholder: 'إيه رأيك في الأكل؟',
  nameLabel: 'اسمك',
  namePlaceholder: 'اسمك',
  submit: 'ارفع',
  sending: 'بنبعت…',
  compressing: 'بنجهّز الصورة…',
  needPhoto: 'اختار صورة الأكل الأول.',
  needText: 'اكتب رأيك.',
  needName: 'اكتب اسمك.',
  photoError: 'الصورة دي مش مقروءة أو كبيرة أوي. جرّب صورة تانية.',
  success: 'تم! صورتك ورأيك بقوا على الصفحة.',
  error: 'مقدرناش نرفع الصورة. جرّب تاني.',
  loading: 'بنحمّل صور العملاء…',
  loadError: 'مقدرناش نحمّل الصور.',
};

const EN_COPY = {
  empty: 'No customer photos yet. Yours could be the first.',
  photoAlt: 'A photo of the food uploaded by a customer',
  anonymous: 'Rolla customer',
  pick: 'Choose your food photo',
  remove: 'Remove photo',
  opinionLabel: 'Your opinion',
  opinionPlaceholder: 'How was the food?',
  nameLabel: 'Your name',
  namePlaceholder: 'Your name',
  submit: 'Upload',
  sending: 'Uploading…',
  compressing: 'Preparing your photo…',
  needPhoto: 'Choose your food photo first.',
  needText: 'Write your opinion.',
  needName: 'Add your name.',
  photoError: "That photo can't be read or is too large. Try another one.",
  success: 'Done! Your photo and your opinion are on the page.',
  error: "We couldn't upload your photo. Please try again.",
  loading: 'Loading customer photos…',
  loadError: "We couldn't load the photos.",
};

export function customerPhotoCopy(lang = 'ar') {
  return lang === 'ar' ? AR_COPY : EN_COPY;
}
