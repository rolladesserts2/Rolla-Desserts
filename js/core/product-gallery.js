import { versionedUrl } from './site-cache.js';

/**
 * ROLLA DESSERTS — product photo gallery helpers.
 *
 * Every photo of a product is stored inside the product document: `img` holds
 * the cover, `images` holds the extra photos. A product can have up to
 * MAX_PRODUCT_IMAGES photos in total, so `imageCount` is always derived from
 * what is really stored and never claims photos that are not there.
 */

export const MAX_PRODUCT_IMAGES = 15;

/**
 * Where the site root sits, worked out from this module's own address rather
 * than hard-coded. The same code therefore resolves photos correctly when the
 * shop is served from a project path (/Rolla-Desserts/), from a domain root,
 * or from a local folder such as 127.0.0.1:5500.
 */
const SITE_ROOT = new URL('../../', import.meta.url);

/** Turn a stored photo path into a URL that loads from wherever the site runs. */
export function resolveImageSrc(value) {
  const src = String(value == null ? '' : value).trim();
  if (!src) return '';
  if (/^(?:data:|blob:|javascript:)/i.test(src)) return src;
  try {
    return versionedUrl(new URL(src, SITE_ROOT).href);
  } catch {
    return src;
  }
}

function cleanSrc(value) {
  return String(value == null ? '' : value).trim();
}

export function normalizeGalleryImages(value, limit = MAX_PRODUCT_IMAGES) {
  const seen = new Set();
  const list = [];
  (Array.isArray(value) ? value : []).forEach((entry) => {
    const src = cleanSrc(entry);
    if (!src || seen.has(src)) return;
    seen.add(src);
    list.push(src);
  });
  return list.slice(0, Math.max(0, limit));
}

export function coverImage(product) {
  return [product?.img, product?.imageUrl, product?.imagePath]
    .map(cleanSrc)
    .find(Boolean) || '';
}

export function legacySecondImage(product) {
  const cover = coverImage(product);
  return [product?.img2, product?.imagePath2, product?.imageUrl2]
    .map(cleanSrc)
    .filter((src) => src && src !== cover)[0] || '';
}

/**
 * The extra photos of a product, cover excluded.
 */
export function productExtraImages(product) {
  const extras = Array.isArray(product?.images) ? product.images : [];
  return normalizeGalleryImages(
    [...extras, legacySecondImage(product)],
    Math.max(0, MAX_PRODUCT_IMAGES - 1),
  ).filter((src) => src !== coverImage(product));
}

/**
 * Every photo of a product in display order: the cover first, then the extras.
 */
export function productGallery(product) {
  return normalizeGalleryImages([coverImage(product), ...productExtraImages(product)]);
}

export function productImageCount(product) {
  return productGallery(product).length;
}

export function photoCountLabel(count, lang = 'en', template = '') {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const pattern = String(template || '');
  if (pattern) return pattern.replace('{n}', String(total));
  if (lang === 'ar') {
    if (total === 1) return 'صورة واحدة';
    if (total === 2) return 'صورتان';
    if (total >= 3 && total <= 10) return `${total} صور`;
    return `${total} صورة`;
  }
  return total === 1 ? '1 photo' : `${total} photos`;
}
