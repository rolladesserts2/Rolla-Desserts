import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const resolve = (file) => fileURLToPath(new URL(`../../${file}`, import.meta.url));

function runPwa({ lang = 'ar', standalone = false, ios = false } = {}) {
  const listeners = {};
  const elements = new Map();
  const navigator = {
    standalone: false,
    userAgent: ios ? 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1' : 'Chrome',
    platform: ios ? 'iPhone' : 'Linux',
    maxTouchPoints: ios ? 1 : 0,
    serviceWorker: { register: () => Promise.resolve() },
  };
  const window = {
    matchMedia: () => ({ matches: standalone }),
    addEventListener: (type, callback) => { listeners[type] = callback; },
  };
  const document = {
    documentElement: { lang },
    body: {
      appendChild: (element) => elements.set(element.id, element),
    },
    createElement: (tag) => ({
      tag,
      listeners: {},
      addEventListener(type, callback) { this.listeners[type] = callback; },
      setAttribute() {},
      remove() { this.removed = true; },
    }),
    getElementById: (id) => elements.get(id),
  };
  const source = readFileSync(resolve('js/ui/pwa.js'), 'utf8');
  new Function('window', 'navigator', 'document', source)(window, navigator, document);
  return { elements, listeners };
}

test('install button is hidden until installability is reported and uses the selected locale', async () => {
  const { elements, listeners } = runPwa();
  const button = elements.get('pwaInstallButton');
  assert.equal(button.hidden, true);

  let prevented = false;
  listeners.beforeinstallprompt({
    preventDefault() { prevented = true; },
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  });
  assert.equal(prevented, true);
  assert.equal(button.hidden, false);
  assert.equal(button.textContent, 'تثبيت التطبيق');

  await button.listeners.click();
  assert.equal(button.removed, true);
});

test('iOS Safari gets the localized Add to Home Screen hint, and installed apps get no prompt UI', () => {
  const ios = runPwa({ lang: 'en', ios: true });
  assert.equal(ios.elements.get('pwaInstallHint').textContent, 'Share > Add to Home Screen');

  const installed = runPwa({ standalone: true });
  assert.equal(installed.elements.has('pwaInstallButton'), false);
  assert.equal(installed.elements.has('pwaInstallHint'), false);
});

test('service worker passes Firestore and Firebase API requests through without interception', () => {
  const listeners = {};
  const networkRequests = [];
  const self = {
    addEventListener: (type, callback) => { listeners[type] = callback; },
    location: { origin: 'https://rolla.example' },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
  };
  const caches = {
    open: async () => ({ addAll: async () => {}, put: async () => {} }),
    keys: async () => [],
    match: async () => undefined,
  };
  const source = readFileSync(resolve('sw.js'), 'utf8');
  vm.runInNewContext(source, {
    self,
    caches,
    URL,
    fetch: async (request) => networkRequests.push(request),
  });

  for (const url of [
    'https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents/orders',
    'https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/image',
    'https://demo.firebaseio.com/orders.json',
  ]) {
    let intercepted = false;
    listeners.fetch({
      request: { url, method: 'GET', mode: 'cors' },
      respondWith() { intercepted = true; },
    });
    assert.equal(intercepted, false, `${url} should use the browser's normal network path`);
  }
  assert.deepEqual(networkRequests, []);
});
