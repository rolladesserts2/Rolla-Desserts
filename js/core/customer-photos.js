/**
 * ROLLA DESSERTS — customer photos (حائط صور العملاء).
 *
 * The family receives order photos from customers on WhatsApp and adds them
 * from the dashboard; nothing appears on the website until they add it there.
 *
 * The project has no storage bucket and no rules for a new collection, so the
 * wall lives in one settings document (storeSettings/customerPhotos) that is
 * public-read and owner-write with the rules already deployed. Photos are
 * resized on the machine adding them so several fit inside one document, and
 * they never touch the product documents, so the menu never downloads one.
 */

export const PHOTO_LIMITS = Object.freeze({
  /** What a phone camera is allowed to hand us before we resize it. */
  maxFileBytes: 12 * 1024 * 1024,
  /** One photo, small enough that a wall of them fits in one document. */
  maxDataUrlBytes: 90 * 1024,
  maxDimension: 760,
  quality: 0.62,
  fallbackDimension: 600,
  fallbackQuality: 0.5,
  /** The wall is one Firestore document (1 MiB); stay well inside it. */
  maxPhotos: 8,
  maxTotalBytes: 780 * 1024,
  maxCaptionLength: 60,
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
 * Kept separate from the resize so the dashboard can explain the problem first.
 */
export function validatePhotoFile(file) {
  if (!file || typeof file !== 'object') return 'photo.unsupported';
  if (!ACCEPTED_TYPES.test(String(file.type || ''))) return 'photo.unsupported';
  const size = Number(file.size) || 0;
  if (size <= 0) return 'photo.empty';
  if (size > PHOTO_LIMITS.maxFileBytes) return 'photo.tooLarge';
  return '';
}

/** The caption under a photo: trimmed, single-spaced and capped. */
export function normalizeCaption(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PHOTO_LIMITS.maxCaptionLength);
}

export function photoId(seed = Date.now()) {
  return `p${Number(seed).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** One stored entry, with everything the page needs and nothing it does not. */
export function normalizePhotoEntry(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const bytes = photoDataUrlBytes(raw.image);
  if (!bytes) return null;
  const caption = raw.caption && typeof raw.caption === 'object' ? raw.caption : {};
  return {
    id: String(raw.id || photoId(index + 1)),
    image: String(raw.image),
    bytes,
    caption: { en: normalizeCaption(caption.en), ar: normalizeCaption(caption.ar) },
    visible: raw.visible !== false,
    createdAt: raw.createdAt || null,
  };
}

function millis(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortPhotosNewestFirst(photos = []) {
  return [...photos].sort((a, b) => millis(b?.createdAt) - millis(a?.createdAt));
}

/** Everything stored, newest first, ready to render in the dashboard. */
export function storedPhotos(list = []) {
  const entries = (Array.isArray(list) ? list : [])
    .map((raw, index) => normalizePhotoEntry(raw, index))
    .filter(Boolean);
  return sortPhotosNewestFirst(entries);
}

/** The public page shows the visible ones only. */
export function visiblePhotos(list = []) {
  return storedPhotos(list).filter((photo) => photo.visible);
}

export function photosTotalBytes(photos = []) {
  return photos.reduce((sum, photo) => sum + (Number(photo?.bytes) || photoDataUrlBytes(photo?.image)), 0);
}

/** Whether one more photo of this size still fits the wall document. */
export function canAddPhoto(photos = [], bytes = 0) {
  const list = Array.isArray(photos) ? photos : [];
  if (list.length >= PHOTO_LIMITS.maxPhotos) return { ok: false, reason: 'photo.wallFull' };
  const total = photosTotalBytes(list) + (Number(bytes) || 0);
  if (total > PHOTO_LIMITS.maxTotalBytes) return { ok: false, reason: 'photo.wallTooBig' };
  return { ok: true, reason: '' };
}

export function addPhoto(photos = [], entry) {
  const list = Array.isArray(photos) ? photos : [];
  const photo = normalizePhotoEntry(entry, list.length);
  if (!photo) return list;
  return [photo, ...list];
}

export function removePhoto(photos = [], id) {
  return (Array.isArray(photos) ? photos : []).filter((photo) => String(photo?.id) !== String(id));
}

export function setPhotoVisibility(photos = [], id, visible) {
  return (Array.isArray(photos) ? photos : []).map((photo) =>
    String(photo?.id) === String(id) ? { ...photo, visible: Boolean(visible) } : photo,
  );
}

/** What gets written back to Firestore: only the fields the document keeps. */
export function photosForStorage(photos = []) {
  return (Array.isArray(photos) ? photos : []).map((photo) => ({
    id: String(photo.id),
    image: String(photo.image),
    caption: { en: String(photo.caption?.en || ''), ar: String(photo.caption?.ar || '') },
    visible: photo.visible !== false,
    createdAt: photo.createdAt || null,
  }));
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
 * Shrink the photo until it fits the wall budget, so adding photos never
 * degrades the menu or fails at the last step.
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
