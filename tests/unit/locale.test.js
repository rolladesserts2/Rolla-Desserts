import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  dirForLocale,
  isSupportedLocale,
  persistLocale,
  readStoredLocale,
  resolveLocale,
} from '../../js/core/locale.js';

test('Arabic is the default locale', () => {
  assert.equal(DEFAULT_LOCALE, 'ar');
  assert.deepEqual([...SUPPORTED_LOCALES], ['ar', 'en']);
});

test('only supported locales are accepted', () => {
  assert.equal(isSupportedLocale('ar'), true);
  assert.equal(isSupportedLocale('en'), true);
  assert.equal(isSupportedLocale('fr'), false);
  assert.equal(isSupportedLocale(''), false);
  assert.equal(isSupportedLocale(null), false);
  assert.equal(isSupportedLocale(undefined), false);
});

test('direction follows the locale', () => {
  assert.equal(dirForLocale('ar'), 'rtl');
  assert.equal(dirForLocale('en'), 'ltr');
  assert.equal(dirForLocale('unknown'), 'ltr');
});

test('stored locale falls back to Arabic when missing or invalid', () => {
  assert.equal(resolveLocale(null), 'ar');
  assert.equal(resolveLocale('fr'), 'ar');
  assert.equal(resolveLocale('ar'), 'ar');
  assert.equal(resolveLocale('en'), 'en');
});

test('stored locale is read defensively', () => {
  assert.equal(
    readStoredLocale({ getItem: (key) => (key === LOCALE_STORAGE_KEY ? 'en' : null) }),
    'en',
  );
  assert.equal(readStoredLocale({ getItem: () => null }), null);
  assert.equal(
    readStoredLocale({
      getItem: () => {
        throw new Error('storage blocked');
      },
    }),
    null,
  );
  assert.equal(readStoredLocale(), null);
});

test('legacy public locale preference is migrated without auto-detecting the browser language', () => {
  const writes = [];
  const storage = {
    getItem: (key) => (key === 'rolla.lang' ? 'en' : null),
    setItem: (key, value) => writes.push([key, value]),
  };

  assert.equal(readStoredLocale(storage), 'en');
  assert.deepEqual(writes, [[LOCALE_STORAGE_KEY, 'en']]);
  assert.equal(resolveLocale(null), DEFAULT_LOCALE);
});

test('persisting a locale validates and writes the value', () => {
  const writes = [];
  const storage = {
    setItem: (key, value) => {
      writes.push([key, value]);
    },
  };

  assert.equal(persistLocale('fr', storage), false);
  assert.deepEqual(writes, []);

  assert.equal(persistLocale('en', storage), true);
  assert.deepEqual(writes, [[LOCALE_STORAGE_KEY, 'en']]);
});
