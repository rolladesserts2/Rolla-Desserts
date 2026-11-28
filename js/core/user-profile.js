const PROFILE_FIELDS = ['username', 'fullName', 'phone', 'address', 'landmark'];

export function normalizeUserProfile(profile = {}) {
  return Object.fromEntries(
    PROFILE_FIELDS.map((field) => [field, String(profile[field] || '')]),
  );
}

export function userProfileWriteData(profile = {}) {
  return normalizeUserProfile(profile);
}
