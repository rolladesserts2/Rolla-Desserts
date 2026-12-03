/**
 * ROLLA DESSERTS — internationalisation runtime.
 *
 * Responsibilities:
 * - Read and persist the active locale (Arabic is the default).
 * - Set <html lang> and <html dir>.
 * - Translate text, attributes and document metadata.
 * - Keep language controls and other modules in sync via "localechange".
 *
 * DOM access only happens inside functions, so the dictionary helpers remain
 * testable in Node.
 */

import ar from '../i18n/ar.js';
import en from '../i18n/en.js';
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  dirForLocale,
  isSupportedLocale,
  persistLocale,
  readStoredLocale,
  resolveLocale,
} from './locale.js';

const dictionaries = Object.freeze({ ar, en });

let currentLocale = DEFAULT_LOCALE;
let initialized = false;

function getMessage(dictionary, key) {
  return key
    .split('.')
    .reduce((value, part) => (value && typeof value === 'object' ? value[part] : undefined), dictionary);
}

function interpolate(template, variables) {
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    if (!Object.prototype.hasOwnProperty.call(variables, name)) {
      return match;
    }
    return String(variables[name]);
  });
}

/**
 * Translate a dot-separated key for an explicit locale.
 * Falls back to the default locale, then to the key itself.
 */
export function translate(locale, key, variables = {}) {
  const safeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  const primary = getMessage(dictionaries[safeLocale], key);
  const fallback = getMessage(dictionaries[DEFAULT_LOCALE], key);
  const message =
    typeof primary === 'string' ? primary : typeof fallback === 'string' ? fallback : key;

  return interpolate(message, variables);
}

/** Translate a key for the active locale. */
export function t(key, variables = {}) {
  return translate(currentLocale, key, variables);
}

export function getLocale() {
  return currentLocale;
}

function applyDocumentLocale(locale) {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = dirForLocale(locale);
  // Distinct from the `data-locale` control attribute so selectors never
  // confuse the root element with a language button.
  root.dataset.activeLocale = locale;
}

function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });

  root.querySelectorAll('[data-i18n-content]').forEach((element) => {
    element.setAttribute('content', t(element.dataset.i18nContent));
  });

  root.querySelectorAll('[data-i18n-aria-label]').forEach((element) => {
    element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
  });

  root.querySelectorAll('[data-i18n-title]').forEach((element) => {
    element.setAttribute('title', t(element.dataset.i18nTitle));
  });

  root.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
  });
}

function syncLocaleControls() {
  document.querySelectorAll('button[data-locale]').forEach((control) => {
    const isActive = control.getAttribute('data-locale') === currentLocale;
    control.setAttribute('aria-pressed', String(isActive));
  });
}

function announceLocaleChange() {
  document.dispatchEvent(
    new CustomEvent('localechange', {
      detail: { locale: currentLocale },
    }),
  );
}

/**
 * Switch the active locale, update the document and persist the choice.
 * Invalid locales are ignored and the current locale is returned.
 */
export function setLocale(locale, { persist = true } = {}) {
  if (!isSupportedLocale(locale)) {
    return currentLocale;
  }

  currentLocale = locale;
  applyDocumentLocale(locale);
  applyTranslations(document);
  syncLocaleControls();

  if (persist) {
    persistLocale(locale);
  }

  announceLocaleChange();
  return currentLocale;
}

/**
 * Initialise the language system once per page.
 */
export function initI18n() {
  if (initialized) {
    return getLocale();
  }

  initialized = true;
  currentLocale = resolveLocale(readStoredLocale());
  applyDocumentLocale(currentLocale);
  applyTranslations(document);
  syncLocaleControls();

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const control = target.closest('button[data-locale]');
    if (control) {
      const locale = control.getAttribute('data-locale');
      if (isSupportedLocale(locale) && locale !== currentLocale) {
        setLocale(locale);
      }
    }

    const languageLink = target.closest('a[hreflang]');
    const linkLocale = languageLink?.getAttribute('hreflang');
    if (isSupportedLocale(linkLocale)) persistLocale(linkLocale);
  });

  window.addEventListener('storage', (event) => {
    if (
      event.key === LOCALE_STORAGE_KEY &&
      isSupportedLocale(event.newValue) &&
      event.newValue !== currentLocale
    ) {
      setLocale(event.newValue, { persist: false });
    }
  });

  return getLocale();
}
