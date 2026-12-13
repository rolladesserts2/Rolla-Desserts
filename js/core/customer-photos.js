/**
 * ROLLA DESSERTS — customer photos (حائط صور العملاء).
 *
 * A signed-in customer sends a photo of their order. It stays pending until
 * the family approves it in the dashboard, and only approved photos appear on
 * the public page.
 *
 * The project has no storage bucket: images are kept as resized JPEG data
 * URLs inside their own Firestore document. That keeps them out of the product
 * documents, so browsing the menu never downloads a customer photo.
 */

export const PHOTO_LIMITS = Object.freeze({
  /** What a phone camera is allowed to hand us before we resize it. */
  maxFileBytes: 12 * 1024 * 1024,
  /** A Firestore document is 1 MiB; leave room for the other fields. */
  maxDataUrlBytes: 700 * 1024,
  maxDimension: 900,
  quality: 0.7,
  fallbackDimension: 720,
  fallbackQuality: 0.55,
  /** The name shown next to the photo. */
  maxNameLength: 80,
});

export const PHOTO_IMAGE_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

const ACCEPTED_TYPES = /^image\/(?:jpeg|jpg|png|webp|heic|heif)$/i;

export function estimateDataUrlBytes(dataUrl) {
  const value = String(dataUrl || '');
  const comma = value.indexOf(',');
  const payload = comma === -1 ? value : value.slice(comma + 1);
  return Math.ceil((payload.length * 3) / 4);
}

/** Bytes of a stored photo, or 0 when the value is not a JPEG data URL. */
export function photoDataUrlBytes(value) {
  return PHOTO_IMAGE_PATTERN.test(String(value || '')) ? estimateDataUrlBytes(value) : 0;
}

/**
 * Returns an i18n key when the file cannot be used, or '' when it can.
 * Kept separate from the resize so the page can explain the problem first.
 */
export function validatePhotoFile(file) {
  if (!file || typeof file !== 'object') return 'photo.unsupported';
  if (!ACCEPTED_TYPES.test(String(file.type || ''))) return 'photo.unsupported';
  const size = Number(file.size) || 0;
  if (size <= 0) return 'photo.empty';
  if (size > PHOTO_LIMITS.maxFileBytes) return 'photo.tooLarge';
  return '';
}

/** A name for the photo card: trimmed, single-spaced and capped. */
export function normalizePhotoName(value, fallback = '') {
  const name = String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PHOTO_LIMITS.maxNameLength);
  if (name) return name;
  return String(fallback == null ? '' : fallback).replace(/\s+/g, ' ').trim().slice(0, PHOTO_LIMITS.maxNameLength);
}

export function photoStatus(photo) {
  const status = String(photo?.status || '').trim().toLowerCase();
  return status === 'approved' || status === 'rejected' || status === 'pending' ? status : 'unknown';
}

/** Newest first, without trusting the network order. */
export function sortPhotosNewestFirst(photos = []) {
  const millis = (value) => {
    if (typeof value?.toMillis === 'function') return value.toMillis();
    if (typeof value?.seconds === 'number') return value.seconds * 1000;
    if (value instanceof Date) return value.getTime();
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return [...photos].sort((a, b) => millis(b?.createdAt) - millis(a?.createdAt));
}

/** The public page shows these and nothing else. */
export function approvedPhotos(photos = []) {
  return sortPhotosNewestFirst(photos.filter((photo) => photoStatus(photo) === 'approved'));
}

async function encode(file, maxDimension, quality) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('photo-decode-failed'));
    });

    const scale = Math.min(1, maxDimension / image.naturalWidth, maxDimension / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('photo-encode-failed'))),
        'image/jpeg',
        quality,
      );
    });

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('photo-read-failed'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Shrink the photo on the customer's own phone until it fits a Firestore
 * document, so the upload never degrades the menu or fails at the last step.
 */
export async function createPhotoDataUrl(file) {
  const invalid = validatePhotoFile(file);
  if (invalid) throw new Error(invalid);

  let dataUrl = await encode(file, PHOTO_LIMITS.maxDimension, PHOTO_LIMITS.quality);
  if (estimateDataUrlBytes(dataUrl) <= PHOTO_LIMITS.maxDataUrlBytes) return dataUrl;

  dataUrl = await encode(file, PHOTO_LIMITS.fallbackDimension, PHOTO_LIMITS.fallbackQuality);
  if (estimateDataUrlBytes(dataUrl) <= PHOTO_LIMITS.maxDataUrlBytes) return dataUrl;

  throw new Error('photo.tooLargeAfterResize');
}
