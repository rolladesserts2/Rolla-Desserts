import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  CACHE_VERSION_KEY,
  PURGE_MARK_KEY,
  clearSiteCaches,
  enforceSiteCache,
  freshUrl,
  normalizeVersion,
  shouldPurge,
} from '../../js/core/site-cache.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    dump: () => Object.fromEntries(data),
  };
}

function fakeScope({ localStorage = memoryStorage(), sessionStorage = memoryStorage(), caches = null } = {}) {
  const replaced = [];
  return {
    localStorage,
    sessionStorage,
    replaced,
    caches,
    location: {
      href: 'https://shop.example/Rolla-Desserts/menu-ar.html?x=1',
      origin: 'https://shop.example',
      replace: (url) => replaced.push(url),
    },
    navigator: {},
  };
}

test('normalizeVersion keeps positive millisecond stamps and rejects junk', () => {
  assert.equal(normalizeVersion(1700000000000), 1700000000000);
  assert.equal(normalizeVersion('1700000000000'), 1700000000000);
  assert.equal(normalizeVersion(1700000000000.7), 1700000000000);
  assert.equal(normalizeVersion(0), 0);
  assert.equal(normalizeVersion(-5), 0);
  assert.equal(normalizeVersion(''), 0);
  assert.equal(normalizeVersion(null), 0);
  assert.equal(normalizeVersion(undefined), 0);
  assert.equal(normalizeVersion('abc'), 0);
});

test('shouldPurge only fires when the site moved past what this device holds', () => {
  assert.equal(shouldPurge(1000, 2000), true);
  assert.equal(shouldPurge(2000, 2000), false);
  assert.equal(shouldPurge(3000, 2000), false);
  assert.equal(shouldPurge(null, 2000), false, 'a first visit records instead of purging');
  assert.equal(shouldPurge(1000, 0), false);
});

test('freshUrl adds the version without losing the existing query', () => {
  const url = new URL(freshUrl('https://shop.example/menu-ar.html?x=1', 1700000000000));
  assert.equal(url.searchParams.get('x'), '1');
  assert.equal(url.searchParams.get('fresh'), '1700000000000');
});

test('a new device records the version and does not reload', async () => {
  const scope = fakeScope();
  assert.equal(await enforceSiteCache(2000, scope), 'recorded');
  assert.equal(scope.localStorage.dump()[CACHE_VERSION_KEY], '2000');
  assert.deepEqual(scope.replaced, []);
});

test('a device already on the current version does nothing', async () => {
  const scope = fakeScope({ localStorage: memoryStorage({ [CACHE_VERSION_KEY]: '2000' }) });
  assert.equal(await enforceSiteCache(2000, scope), 'current');
  assert.deepEqual(scope.replaced, []);
});

test('an older device purges its caches and reloads once with the new version', async () => {
  const deleted = [];
  const scope = fakeScope({
    localStorage: memoryStorage({ [CACHE_VERSION_KEY]: '1000' }),
    caches: {
      keys: async () => ['rolla-shell-v9', 'photos'],
      delete: async (key) => deleted.push(key),
    },
  });
  assert.equal(await enforceSiteCache(2000, scope), 'purged');
  assert.deepEqual(deleted.sort(), ['photos', 'rolla-shell-v9']);
  assert.equal(scope.localStorage.dump()[CACHE_VERSION_KEY], '2000');
  assert.equal(scope.sessionStorage.dump()[PURGE_MARK_KEY], '2000');
  assert.equal(scope.replaced.length, 1);
  assert.match(scope.replaced[0], /fresh=2000/);

  assert.equal(await enforceSiteCache(2000, scope), 'current', 'it must not purge twice');
});

test('clearSiteCaches removes every cache and unregisters the service worker', async () => {
  const deleted = [];
  const unregistered = [];
  const fetched = [];
  const scope = {
    caches: { keys: async () => ['a', 'b'], delete: async (key) => deleted.push(key) },
    navigator: {
      serviceWorker: {
        getRegistrations: async () => [
          { unregister: async () => unregistered.push('one') },
          { unregister: async () => unregistered.push('two') },
        ],
      },
    },
    location: { href: 'https://shop.example/menu-ar.html', origin: 'https://shop.example' },
    document: {
      querySelectorAll: () => [
        { href: 'https://shop.example/css/rolla.css', src: undefined },
        { href: undefined, src: 'https://shop.example/js/app.js' },
        { href: 'https://other.example/style.css', src: undefined },
      ],
    },
    fetch: async (url) => fetched.push(url),
  };
  const removed = await clearSiteCaches(scope);
  assert.deepEqual(removed.sort(), ['a', 'b']);
  assert.deepEqual(unregistered, ['one', 'two']);
  assert.deepEqual(fetched.sort(), [
    'https://shop.example/css/rolla.css',
    'https://shop.example/js/app.js',
  ]);
});

test('the storefront checks the published cache version on every page', () => {
  const source = readFileSync(resolve('js/ui/site-settings.js'), 'utf8');
  assert.match(source, /loadSiteCacheVersion\(\)/);
  assert.match(source, /enforceSiteCache\(version\)/);
});

test('the dashboard writes the version the storefront reads', () => {
  const source = readFileSync(resolve('admin/js/modules/settings.js'), 'utf8');
  assert.match(source, /cacheVersion: version/);
  assert.match(source, /data-cache-clear/);
  assert.match(source, /clearSiteCaches\(\)/);
});
