/**
 * ROLLA DESSERTS — product reviews, the parts that hold no DOM.
 *
 * A product review is one document in the same `reviews` collection the
 * site-wide reviews use, with two extra fields: `productId`, and `image`
 * (a compressed JPEG data URL) when the customer attaches a photo. The photo
 * lives inside the document itself, so nothing needs Firebase Storage and
 * nothing gets billed.
 *
 * Everything here is a pure function so it can be tested without a browser.
 */

export const MAX_STARS = 5;
export const NAME_LIMIT = 60;
export const TEXT_LIMIT = 600;
/**
 * A stored photo is a base64 data URL inside its own document, so its weight is
 * the page's weight. 900px on the long edge at quality 0.75 lands around 60-90KB
 * for a phone photo, which keeps a page of them light.
 */
export const PHOTO_MAX_CHARS = 120000;
/** Longest side of the stored photo, in pixels. */
export const PHOTO_MAX_SIDE = 900;
/** A file bigger than this is refused before it is even decoded. */
export const PHOTO_MAX_INPUT_BYTES = 20 * 1024 * 1024;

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

/** 0 when nothing valid was picked, otherwise a whole number of stars. */
export function clampRating(value) {
  const rating = Math.round(Number(value) || 0);
  if (rating < 1) return 0;
  return Math.min(MAX_STARS, rating);
}

/** Throws instead of writing a review the Firestore rules would reject. */
export function normalizeProductReview(input = {}) {
  const productId = String(input.productId || '').trim();
  const rating = Number(input.rating);
  const name = String(input.name || '').trim().slice(0, NAME_LIMIT);
  const text = String(input.text || '').trim().slice(0, TEXT_LIMIT);
  const image = String(input.image || '');

  if (!productId || productId.length > 80) throw new Error('invalid-product-review');
  if (!name) throw new Error('invalid-product-review');
  if (!Number.isInteger(rating) || rating < 1 || rating > MAX_STARS) {
    throw new Error('invalid-product-review');
  }
  if (image && !JPEG_DATA_URL.test(image)) throw new Error('invalid-product-review');
  if (image.length > PHOTO_MAX_CHARS + 20000) throw new Error('photo-too-large');

  const review = { productId, rating, name };
  if (text) review.text = text;
  if (image) review.image = image;
  return review;
}

/** The largest size that still fits inside a square of maxSide, never upscaled. */
export function fitWithin(width, height, maxSide = PHOTO_MAX_SIDE) {
  const w = Math.round(Number(width) || 0);
  const h = Math.round(Number(height) || 0);
  if (w <= 0 || h <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** A Firestore timestamp, Date, number or ISO string as milliseconds. */
export function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** null when there is nothing to average, so the page draws no summary. */
export function averageRating(reviews = []) {
  const ratings = (Array.isArray(reviews) ? reviews : [])
    .map((review) => Number(review && review.rating))
    .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= MAX_STARS);
  if (!ratings.length) return null;
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return {
    average: Math.round((total / ratings.length) * 10) / 10,
    count: ratings.length,
  };
}

export function starsText(rating) {
  const filled = clampRating(rating);
  return '★'.repeat(filled) + '☆'.repeat(MAX_STARS - filled);
}

export function reviewSummaryText(summary, lang = 'ar') {
  if (!summary) return '';
  return lang === 'ar'
    ? `${summary.average} من ${MAX_STARS} · ${summary.count} تقييم`
    : `${summary.average} out of ${MAX_STARS} · ${summary.count} review${summary.count === 1 ? '' : 's'}`;
}

function formatDate(value, lang) {
  const ms = toMillis(value);
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function reviewCardMarkup(review = {}, copy = reviewCopy('ar'), lang = 'ar') {
  const rating = clampRating(review.rating);
  const name = String(review.name || '').trim() || copy.anonymous;
  const text = String(review.text || '').trim();
  const image = String(review.image || '');
  return `<article class="product-review">
        <strong class="product-review__name">${escapeHtml(name)}</strong>
        ${text ? `<p class="product-review__text" dir="auto">${escapeHtml(text)}</p>` : ''}
        ${
          image
            ? `<img class="product-review__photo" src="${escapeHtml(image)}" alt="${escapeHtml(
                copy.photoAlt,
              )}" loading="lazy" decoding="async" />`
            : ''
        }
        <span class="product-review__stars" role="img" aria-label="${escapeHtml(
          copy.ratingLabel.replace('{rating}', rating),
        )}">${starsText(rating)}</span>
      </article>`;
}

export function reviewListMarkup(reviews = [], copy = reviewCopy('ar'), lang = 'ar') {
  const rows = Array.isArray(reviews) ? reviews : [];
  if (!rows.length) {
    return `<p class="product-reviews__state">${escapeHtml(copy.empty)}</p>`;
  }
  return rows.map((review) => reviewCardMarkup(review, copy, lang)).join('');
}

const AR_COPY = {
  title: 'تقييمات العملاء',
  formTitle: 'قيّم المنتج',
  starLabel: 'التقييم من نجمة لخمس نجوم',
  star: 'اختر {n} نجوم',
  ratingLabel: 'التقييم {rating} من 5',
  namePlaceholder: 'اسمك',
  textPlaceholder: 'اكتب رأيك (اختياري)',
  photoLabel: 'أضف صورة (اختياري)',
  photoChange: 'غيّر الصورة',
  photoRemove: 'شيل الصورة',
  photoAlt: 'صورة من تقييم عميل',
  submit: 'أرسل التقييم',
  sending: 'بنبعت…',
  compressing: 'بنجهّز الصورة…',
  needStars: 'اختار كام نجمة الأول.',
  needName: 'اكتب اسمك الأول.',
  photoError: 'الصورة دي مش مقروءة أو كبيرة أوي. جرّب صورة تانية.',
  success: 'شكراً! تقييمك بقى على المنتج.',
  error: 'مقدرناش نبعت التقييم. جرّب تاني.',
  loading: 'بنحمّل التقييمات…',
  loadError: 'مقدرناش نحمّل التقييمات.',
  empty: 'لسه محدش قيّم المنتج ده. كن أول واحد.',
  anonymous: 'عميل رولا',
};

const EN_COPY = {
  title: 'Customer reviews',
  formTitle: 'Rate this product',
  starLabel: 'Rating from one to five stars',
  star: 'Rate {n} stars',
  ratingLabel: 'Rated {rating} out of 5',
  namePlaceholder: 'Your name',
  textPlaceholder: 'Say a few words (optional)',
  photoLabel: 'Add a photo (optional)',
  photoChange: 'Change photo',
  photoRemove: 'Remove photo',
  photoAlt: 'Photo attached to a customer review',
  submit: 'Send review',
  sending: 'Sending…',
  compressing: 'Preparing your photo…',
  needStars: 'Pick a star rating first.',
  needName: 'Add your name first.',
  photoError: "That photo can't be read or is too large. Try another one.",
  success: 'Thanks! Your review is on the product page.',
  error: "We couldn't send your review. Please try again.",
  loading: 'Loading reviews…',
  loadError: "We couldn't load the reviews.",
  empty: 'No reviews yet. Be the first.',
  anonymous: 'Rolla customer',
};

export function reviewCopy(lang = 'ar') {
  return lang === 'ar' ? AR_COPY : EN_COPY;
}
