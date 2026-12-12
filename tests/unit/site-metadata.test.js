import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const resolve = (file) => fileURLToPath(new URL(`../../${file}`, import.meta.url));

const htmlPages = [
  '404.html',
  'account.html',
  'ar.html',
  'available-ar.html',
  'available.html',
  'cart.html',
  'checkout.html',
  'forgot-password.html',
  'index.html',
  'menu-ar.html',
  'menu.html',
  'products.html',
  'sign-in.html',
  'sign-up.html',
  'admin/index.html',
];

test('HTML pages use subpath-safe relative favicon assets', () => {
  for (const page of htmlPages) {
    const html = readFileSync(resolve(page), 'utf8');
    const prefix = page === 'admin/index.html' ? '../' : '';
    for (const asset of [
      `${prefix}favicon.ico`,
      `${prefix}assets/brand/favicon.ico`,
      `${prefix}assets/brand/favicon-16x16.png`,
      `${prefix}assets/brand/favicon-32x32.png`,
      `${prefix}assets/brand/apple-touch-icon.png`,
      `${prefix}assets/brand/android-chrome-192x192.png`,
      `${prefix}assets/brand/android-chrome-512x512.png`,
    ]) {
      assert.ok(html.includes(`href="${asset}"`), `${page} is missing ${asset}`);
    }
    assert.doesNotMatch(html, /(?:href|src)="\//, `${page} has a root-absolute URL`);
  }
});

test('root favicon fallback matches the branded icon', () => {
  assert.deepEqual(readFileSync(resolve('favicon.ico')), readFileSync(resolve('assets/brand/favicon.ico')));
});

test('favicon images are resized from the supplied logo for each declared size', () => {
  const pngSizes = [
    ['assets/brand/favicon-16x16.png', 16],
    ['assets/brand/favicon-32x32.png', 32],
    ['assets/brand/apple-touch-icon.png', 180],
    ['assets/brand/android-chrome-192x192.png', 192],
    ['assets/brand/android-chrome-512x512.png', 512],
  ];

  for (const [file, size] of pngSizes) {
    const image = readFileSync(resolve(file));
    assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a', `${file} is a PNG`);
    assert.equal(image.readUInt32BE(16), size, `${file} width`);
    assert.equal(image.readUInt32BE(20), size, `${file} height`);
  }
});

test('public page headers use the supplied logo without changing the existing brand text', () => {
  const pages = [
    'index.html',
    'ar.html',
    'menu.html',
    'menu-ar.html',
    'available.html',
    'available-ar.html',
  ];

  for (const page of pages) {
    const html = readFileSync(resolve(page), 'utf8');
    const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    assert.match(header, /src="assets\/brand\/rolla-logo\.jpg"/, `${page} header logo`);
    assert.match(header, /Rolla|رولا/, `${page} header brand text`);
  }

  for (const page of [
    'account.html',
    'cart.html',
    'forgot-password.html',
    'sign-in.html',
    'sign-up.html',
  ]) {
    const html = readFileSync(resolve(page), 'utf8');
    const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    assert.match(header, /<img class="store-brand__mark" src="assets\/brand\/rolla-logo\.jpg"/, `${page} header logo`);
  }
});

test('public documents declare Arabic RTL as their no-preference default', () => {
  for (const page of htmlPages.filter((name) => name !== 'admin/index.html')) {
    const html = readFileSync(resolve(page), 'utf8');
    assert.match(html, /<html lang="ar" dir="rtl"/, `${page} default language`);
  }
  for (const page of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    assert.match(readFileSync(resolve(page), 'utf8'), /js\/core\/public-locale\.js/, `${page} saved locale routing`);
  }
  const bootstrap = readFileSync(resolve('js/core/public-locale.js'), 'utf8');
  assert.match(bootstrap, /rolla\.locale/);
  assert.match(bootstrap, /rolla\.lang/);
  assert.doesNotMatch(bootstrap, /navigator\.language/);
});

test('all storefront pages link the install manifest and use a relative service worker', () => {
  for (const page of [
    'index.html',
    'ar.html',
    'menu.html',
    'menu-ar.html',
    'available.html',
    'available-ar.html',
    'cart.html',
    'account.html',
  ]) {
    const html = readFileSync(resolve(page), 'utf8');
    assert.match(html, /<link rel="manifest" href="manifest\.webmanifest"/, page);
    assert.match(html, /js\/ui\/pwa\.js/, page);
  }
});

test('service worker refreshes JavaScript modules and invalidates the previous cache', () => {
  const serviceWorker = readFileSync(resolve('sw.js'), 'utf8');
  assert.match(serviceWorker, /const CACHE_NAME = 'rolla-shell-v\d+'/);
  assert.match(serviceWorker, /request\.destination === 'script' \|\| request\.destination === 'style'/);
  assert.match(serviceWorker, /fetch\(request,\s*\{\s*cache: 'no-store'\s*\}\)[\s\S]*?cache\.put\(request, response\.clone\(\)\)/);
  assert.match(serviceWorker, /url\.hostname\.endsWith\('\.googleapis\.com'\)[\s\S]*?return;/);
  assert.match(serviceWorker, /manifest\.webmanifest/);
});

test('only the home pages include the hero intro tagline', () => {
  assert.match(readFileSync(resolve('index.html'), 'utf8'), /Because Every Celebration Deserves Something Sweet/);
  assert.match(readFileSync(resolve('ar.html'), 'utf8'), /لأن كل احتفال يستحق شيئًا حلوًا/);
  for (const page of ['menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    const html = readFileSync(resolve(page), 'utf8');
    assert.doesNotMatch(html, /Because Every Celebration Deserves Something Sweet|لأن كل احتفال يستحق شيئًا حلوًا/);
  }
});

test('public pages and bundled copy use Alexandria instead of Cairo', () => {
  for (const page of ['index.html', 'menu.html', 'available.html']) {
    const html = readFileSync(resolve(page), 'utf8');
    assert.match(html, /Alexandria, Egypt/);
    assert.doesNotMatch(html, /\bCairo\b/);
  }
  for (const page of ['ar.html', 'menu-ar.html', 'available-ar.html']) {
    const html = readFileSync(resolve(page), 'utf8');
    assert.match(html, /الإسكندرية، مصر/);
    assert.doesNotMatch(html, /القاهرة/);
  }

  const bundledCopy = readFileSync(resolve('js/rolla-data.js'), 'utf8');
  assert.match(bundledCopy, /Alexandria, Egypt/);
  assert.match(bundledCopy, /الإسكندرية، مصر/);
  assert.doesNotMatch(bundledCopy, /\bCairo\b|القاهرة/);
});

test('public contact pages load shared business settings and checkout policy gates', () => {
  for (const page of [
    'index.html',
    'ar.html',
    'menu.html',
    'menu-ar.html',
    'available.html',
    'available-ar.html',
    'products.html',
    'forgot-password.html',
  ]) {
    assert.match(readFileSync(resolve(page), 'utf8'), /js\/ui\/site-settings\.js/);
  }

  const cartPage = readFileSync(resolve('js/ui/cartPage.js'), 'utf8');
  const checkoutPage = readFileSync(resolve('js/ui/checkoutPage.js'), 'utf8');
  for (const source of [cartPage, checkoutPage]) {
    assert.match(source, /storeSettingsReady/);
    assert.match(source, /orderEligibility/);
  }
});
