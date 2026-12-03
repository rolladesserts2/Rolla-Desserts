/**
 * Pure locale helpers.
 *
 * Kept free of DOM access so the behaviour can be tested with Node's built-in
 * test runner. Arabic is the default locale for this project.
 */

export const DEFAULT_LOCALE = 'ar';
export const SUPPORTED_LOCALES = Object.freeze(['ar', 'en']);
export const LOCALE_STORAGE_KEY = 'rolla.locale';

export function isSupportedLocale(value) {
  return typeof value === 'string' && SUPPORTED_LOCALES.includes(value);
}

export function dirForLocale(locale) {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function resolveLocale(storedLocale) {
  return isSupportedLocale(storedLocale) ? storedLocale : DEFAULT_LOCALE;
}

export function readStoredLocale(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const stored = target?.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(stored)) return stored;

    const legacy = target?.getItem('rolla.lang');
    if (isSupportedLocale(legacy)) {
      try {
        target?.setItem(LOCALE_STORAGE_KEY, legacy);
      } catch {
        // Keep honoring the legacy preference when storage is read-only.
      }
      return legacy;
    }
    return null;
  } catch {
    return null;
  }
}

export function persistLocale(locale, storage) {
  if (!isSupportedLocale(locale)) {
    return false;
  }

  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem(LOCALE_STORAGE_KEY, locale);
    return Boolean(target);
  } catch {
    return false;
  }
}
