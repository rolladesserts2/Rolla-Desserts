import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const sourcePath = fileURLToPath(new URL('../../js/core/public-locale.js', import.meta.url));

function runBootstrap({ pathname = '/index.html', search = '', saved = null, legacy = null } = {}) {
  const listeners = {};
  const stored = new Map([
    ['rolla.locale', saved],
    ['rolla.lang', legacy],
  ]);
  const location = {
    pathname,
    search,
    hash: '#section',
    href: `https://rolla.example${pathname}${search}#section`,
    redirect: null,
    replace(url) { this.redirect = url; },
  };
  const window = {
    location,
    localStorage: {
      getItem: (key) => stored.get(key) || null,
      setItem: (key, value) => stored.set(key, value),
    },
  };
  const document = {
    documentElement: { lang: 'ar', dir: 'rtl' },
    addEventListener: (type, callback) => { listeners[type] = callback; },
  };
  class Element {}

  new Function('window', 'document', 'Element', 'URL', 'URLSearchParams', readFileSync(sourcePath, 'utf8'))(
    window,
    document,
    Element,
    URL,
    URLSearchParams,
  );
  return { document, location, listeners, stored, Element };
}

test('paired pages default to Arabic and apply the saved language direction before page scripts', () => {
  const fresh = runBootstrap();
  assert.equal(fresh.document.documentElement.lang, 'ar');
  assert.equal(fresh.document.documentElement.dir, 'rtl');
  assert.equal(fresh.location.redirect, 'https://rolla.example/ar.html#section');

  const english = runBootstrap({ saved: 'en' });
  assert.equal(english.document.documentElement.lang, 'en');
  assert.equal(english.document.documentElement.dir, 'ltr');
  assert.equal(english.location.redirect, null);
});

test('saved locale redirects to its paired document while preserving query and hash', () => {
  const result = runBootstrap({ pathname: '/index.html', search: '?campaign=home', saved: 'ar' });
  assert.equal(result.location.redirect, 'https://rolla.example/ar.html?campaign=home#section');
  assert.equal(result.document.documentElement.lang, 'ar');
  assert.equal(result.document.documentElement.dir, 'rtl');
});

test('language links persist the visitor selection', () => {
  const result = runBootstrap();
  const link = { getAttribute: () => 'en' };
  const target = Object.assign(new result.Element(), { closest: () => link });
  result.listeners.click({ target });
  assert.equal(result.stored.get('rolla.locale'), 'en');
});
