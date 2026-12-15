/**
 * ROLLA DESSERTS — the name a device posts under.
 *
 * One remembered name for the whole site: the customer photos page, the rating
 * under a product, and the reviews section. It is typed once on a device, kept
 * in localStorage, and reused everywhere; changing it anywhere changes it
 * everywhere.
 */

export const NAME_STORAGE_KEY = 'rolla.customerPhotoName';
export const NAME_LIMIT = 60;

export function normalizeCustomerName(value) {
  return String(value == null ? '' : value).trim().slice(0, NAME_LIMIT);
}

export function readSavedName(storage) {
  try {
    const store = storage || globalThis.localStorage;
    return normalizeCustomerName(store?.getItem(NAME_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function saveName(name, storage) {
  const clean = normalizeCustomerName(name);
  if (!clean) return '';
  try {
    const store = storage || globalThis.localStorage;
    store?.setItem(NAME_STORAGE_KEY, clean);
  } catch {
    /* a private-mode browser can refuse storage; the name still works this once */
  }
  return clean;
}
