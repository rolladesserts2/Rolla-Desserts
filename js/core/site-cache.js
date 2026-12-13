/**
 * ROLLA DESSERTS — site-wide cache purge.
 *
 * The owner presses "مسح كاش الموقع" in the dashboard. That writes one number
 * (cacheVersion) on storeSettings/site. Every device reads that number on the
 * next page it opens; when it is newer than the number the device last saw, the
 * device throws away the cached copy of the whole site (service worker, cached
 * pages, photos, styles and scripts) and reloads once so what it shows is the
 * current version.
 *
 * Nothing here needs a Firestore rules change: storeSettings/site is already
 * readable by everyone and writable by the owner, and the version is just one
 * more field on that document.
 */

export const CACHE_VERSION_KEY = 'rolla.siteCacheVersion';
export const PURGE_MARK_KEY = 'rolla.siteCachePurge';
export const FRESH_PARAM = 'fresh';

/** A version is a positive whole number of milliseconds. Anything else is 0. */
export function normalizeVersion(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

/**
 * True when the site published a version newer than the one this device has
 * already loaded. A device with no stored version is brand new: it is recording
 * its first version, not purging anything.
 */
export function shouldPurge(storedVersion, serverVersion) {
  const stored = normalizeVersion(storedVersion);
  const server = normalizeVersion(serverVersion);
  if (!server || !stored) return false;
  return server > stored;
}

let cachedVersion = null;

/** The version this page should stamp on the files it loads. */
export function currentAssetVersion() {
  if (cachedVersion === null) {
    try {
      cachedVersion = normalizeVersion(globalThis.localStorage?.getItem(CACHE_VERSION_KEY));
    } catch {
      cachedVersion = 0;
    }
  }
  return cachedVersion;
}

export function setAssetVersion(version) {
  cachedVersion = normalizeVersion(version);
  return cachedVersion;
}

/**
 * Stamp a same-origin file with the published version. A new version therefore
 * means a new URL, so the browser and the CDN cannot answer with the old file.
 */
export function versionedUrl(href, version = currentAssetVersion()) {
  const source = String(href == null ? '' : href).trim();
  if (!source || !version) return source;
  try {
    const url = new URL(source);
    if (url.origin !== globalThis.location?.origin) return source;
    url.searchParams.set('v', String(version));
    return url.href;
  } catch {
    return source;
  }
}

/** The page URL to reload with, carrying the version so the HTML is fetched fresh. */
export function freshUrl(href, version) {
  const url = new URL(href);
  url.searchParams.set(FRESH_PARAM, String(normalizeVersion(version) || Date.now()));
  return url.href;
}

/**
 * Drop every cache this origin holds and stop any service worker that would
 * serve the old copy back. Scripts and styles are also refetched with the HTTP
 * cache bypassed, so the next load picks up the current files.
 */
export async function clearSiteCaches(scope = globalThis) {
  const removed = [];

  const registrations = scope.navigator?.serviceWorker?.getRegistrations;
  if (typeof registrations === 'function') {
    const workers = await scope.navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(workers.map((worker) => worker.unregister().catch(() => false)));
  }

  const documentRef = scope.document;
  const origin = scope.location?.origin;
  if (documentRef?.querySelectorAll && origin && typeof scope.fetch === 'function') {
    const urls = new Set();
    documentRef.querySelectorAll('link[rel="stylesheet"][href], script[src]').forEach((node) => {
      const value = node.href || node.src;
      try {
        if (value && new URL(value, scope.location.href).origin === origin) urls.add(value);
      } catch {
        /* an unreadable URL is simply skipped */
      }
    });
    await Promise.all(
      [...urls].map((url) => scope.fetch(url, { cache: 'reload' }).catch(() => null)),
    );
  }

  /* The caches are emptied last, so nothing the refetch above touched is left behind. */
  const container = scope.caches;
  if (container && typeof container.keys === 'function') {
    const keys = await container.keys().catch(() => []);
    await Promise.all(
      keys.map((key) => container.delete(key).then(() => removed.push(key)).catch(() => {})),
    );
  }

  return removed;
}

/**
 * Compare the published version with the one this device holds and purge when
 * the site has moved on. Returns what it did, which is what the tests check.
 */
export async function enforceSiteCache(version, scope = globalThis) {
  const server = normalizeVersion(version);
  if (!server) return 'no-version';

  const storage = scope.localStorage;
  const session = scope.sessionStorage;

  try {
    const stored = normalizeVersion(storage?.getItem(CACHE_VERSION_KEY));
    if (!stored) {
      storage?.setItem(CACHE_VERSION_KEY, String(server));
      return 'recorded';
    }
    if (server <= stored) return 'current';
    if (session?.getItem(PURGE_MARK_KEY) === String(server)) return 'already-purged';

    session?.setItem(PURGE_MARK_KEY, String(server));
    await clearSiteCaches(scope);
    storage?.setItem(CACHE_VERSION_KEY, String(server));
    setAssetVersion(server);
    if (typeof scope.location?.replace === 'function') {
      scope.location.replace(freshUrl(scope.location.href, server));
    }
    return 'purged';
  } catch {
    return 'error';
  }
}

/**
 * Point the service worker at the published version. A new version is a new
 * worker URL, so the browser installs it at once instead of waiting out its
 * own update schedule.
 */
export function workerUrl(version = currentAssetVersion()) {
  const v = normalizeVersion(version);
  return v ? `./sw.js?v=${v}` : './sw.js';
}

/**
 * Stamp same-origin script and stylesheet URLs in an HTML string with the
 * published version. A new version means new URLs, so neither the browser cache
 * nor the CDN edge can answer with the old file. Used by the service worker on
 * every page it serves, which is the one place the stamp lands before the page
 * starts parsing.
 */
const ASSET_REF = /\b(src|href)="((?!https?:|\/\/|#|data:|mailto:|tel:)[^"]*?\.(?:js|css))(?:\?[^"]*)?"/gi;

export function stampAssetUrls(html, version = currentAssetVersion()) {
  const v = normalizeVersion(version);
  const source = String(html == null ? '' : html);
  if (!v) return source;
  return source.replace(ASSET_REF, (match, attr, path) => `${attr}="${path}?v=${v}"`);
}
