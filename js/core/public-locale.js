(function () {
  'use strict';

  var storageKey = 'rolla.locale';
  var legacyStorageKey = 'rolla.lang';
  var pairedPages = {
    'index.html': { ar: 'ar.html', en: 'index.html' },
    'ar.html': { ar: 'ar.html', en: 'index.html' },
    'menu.html': { ar: 'menu-ar.html', en: 'menu.html' },
    'menu-ar.html': { ar: 'menu-ar.html', en: 'menu.html' },
    'available.html': { ar: 'available-ar.html', en: 'available.html' },
    'available-ar.html': { ar: 'available-ar.html', en: 'available.html' },
    'photos.html': { ar: 'photos-ar.html', en: 'photos.html' },
    'photos-ar.html': { ar: 'photos-ar.html', en: 'photos.html' },
  };

  function isLocale(value) {
    return value === 'ar' || value === 'en';
  }

  function saveLocale(locale) {
    if (!isLocale(locale)) return;
    try {
      window.localStorage.setItem(storageKey, locale);
    } catch (error) {
      // The paired document still provides the requested language.
    }
  }

  function getSavedLocale() {
    try {
      var saved = window.localStorage.getItem(storageKey);
      if (isLocale(saved)) return saved;
      saved = window.localStorage.getItem(legacyStorageKey);
      if (isLocale(saved)) {
        saveLocale(saved);
        return saved;
      }
    } catch (error) {
      // Default to Arabic when storage is unavailable.
    }
    return 'ar';
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    var link = target.closest('a[hreflang]');
    if (link) saveLocale(link.getAttribute('hreflang'));
  });

  var page = window.location.pathname.split('/').pop() || 'index.html';
  var pairing = pairedPages[page];
  if (!pairing) return;

  var queryLocale = new URLSearchParams(window.location.search).get('lang');
  if (isLocale(queryLocale)) saveLocale(queryLocale);
  var locale = isLocale(queryLocale) ? queryLocale : getSavedLocale();
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  var targetPage = pairing[locale];
  if (targetPage && targetPage !== page) {
    var target = new URL(targetPage, window.location.href);
    target.search = window.location.search;
    target.hash = window.location.hash;
    window.location.replace(target.href);
  }
})();
