const PROFILE_FIELDS = ['username', 'fullName', 'phone', 'address', 'landmark'];

/** Photos live inside the profile document, so they are kept small on purpose. */
export const MAX_PHOTO_CHARS = 180000;

export function normalizeUserProfile(profile = {}) {
  const data = Object.fromEntries(
    PROFILE_FIELDS.map((field) => [field, String(profile[field] || '')]),
  );
  /* These three are read back with the profile too. Without them the page
     always came up with the notifications switch off and no photo. */
  data.photo = normalizePhoto(profile.photo);
  data.notifications = profile.notifications === true;
  data.addresses = normalizeAddresses(profile.addresses);
  return data;
}

export function normalizePhoto(value) {
  const photo = String(value || '').trim();
  if (!photo.startsWith('data:image/')) return '';
  return photo.length <= MAX_PHOTO_CHARS ? photo : '';
}

/** A saved address may carry the fix the customer used to fill it. */
export function normalizeAddressLocation(value) {
  if (!value || typeof value !== 'object') return null;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const accuracy = Number(value.accuracy);
  return Number.isFinite(accuracy) && accuracy >= 0 ? { lat, lng, accuracy } : { lat, lng };
}

export function normalizeAddresses(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry, index) => {
      const location = normalizeAddressLocation(entry?.location);
      return {
        id: String(entry?.id || `addr-${index + 1}`),
        address: String(entry?.address || '').trim(),
        landmark: String(entry?.landmark || '').trim(),
        ...(location ? { location } : {}),
      };
    })
    .filter((entry) => entry.address)
    .slice(0, 10);
}

export function userProfileWriteData(profile = {}) {
  /* Only the fields the caller actually passed are written. A save that only
     carries an address or a photo must not blank the name, the username or the
     phone, which is what a full-field map used to do. */
  const data = {};
  PROFILE_FIELDS.forEach((field) => {
    if (field in profile) data[field] = String(profile[field] || '');
  });
  if ('photo' in profile) data.photo = normalizePhoto(profile.photo);
  if ('notifications' in profile) data.notifications = profile.notifications === true;
  if ('addresses' in profile) data.addresses = normalizeAddresses(profile.addresses);
  return data;
}
