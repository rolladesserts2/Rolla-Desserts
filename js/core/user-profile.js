const PROFILE_FIELDS = ['username', 'fullName', 'phone', 'address', 'landmark'];

/** Photos live inside the profile document, so they are kept small on purpose. */
export const MAX_PHOTO_CHARS = 180000;

export function normalizeUserProfile(profile = {}) {
  return Object.fromEntries(
    PROFILE_FIELDS.map((field) => [field, String(profile[field] || '')]),
  );
}

export function normalizePhoto(value) {
  const photo = String(value || '').trim();
  if (!photo.startsWith('data:image/')) return '';
  return photo.length <= MAX_PHOTO_CHARS ? photo : '';
}

export function normalizeAddresses(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry, index) => ({
      id: String(entry?.id || `addr-${index + 1}`),
      address: String(entry?.address || '').trim(),
      landmark: String(entry?.landmark || '').trim(),
    }))
    .filter((entry) => entry.address)
    .slice(0, 10);
}

export function userProfileWriteData(profile = {}) {
  const data = normalizeUserProfile(profile);
  if ('photo' in profile) data.photo = normalizePhoto(profile.photo);
  if ('notifications' in profile) data.notifications = profile.notifications === true;
  if ('addresses' in profile) data.addresses = normalizeAddresses(profile.addresses);
  return data;
}
