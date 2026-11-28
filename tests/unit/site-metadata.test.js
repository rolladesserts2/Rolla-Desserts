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
  'owner.html',
  'products.html',
  'sign-in.html',
  'sign-up.html',
  'admin/index.html',
];

test('every HTML page links root-absolute favicon assets', () => {
  for (const page of htmlPages) {
    const html = readFileSync(resolve(page), 'utf8');
    for (const asset of [
      '/favicon.ico',
      '/assets/brand/favicon.ico',
      '/assets/brand/favicon-16x16.png',
      '/assets/brand/favicon-32x32.png',
      '/assets/brand/apple-touch-icon.png',
      '/assets/brand/android-chrome-192x192.png',
      '/assets/brand/android-chrome-512x512.png',
    ]) {
      assert.ok(html.includes(`href="${asset}"`), `${page} is missing ${asset}`);
    }
  }
});

test('root favicon fallback matches the branded icon', () => {
  assert.deepEqual(readFileSync(resolve('favicon.ico')), readFileSync(resolve('assets/brand/favicon.ico')));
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
