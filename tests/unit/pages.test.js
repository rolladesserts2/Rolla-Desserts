import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const resolve = (file) => fileURLToPath(new URL(`../../${file}`, import.meta.url));

function matchAll(source, pattern) {
  return Array.from(source.matchAll(pattern), (match) => match[1]);
}

/* --------------------------------------------------------------------------
   Legacy 404 page keeps its original static contract.
   -------------------------------------------------------------------------- */

const notFound = readFileSync(resolve('404.html'), 'utf8');

const expectedLegacyStylesheets = [
  'css/tokens.css',
  'css/base.css',
  'css/layout.css',
  'css/components.css',
  'css/rtl.css',
];

test('404.html declares Arabic RTL as the document defaults', () => {
  assert.match(notFound, /^<!doctype html>/i);
  assert.match(notFound, /<html lang="ar" dir="rtl">/);
  assert.match(notFound, /<meta charset="utf-8"/);
  assert.match(notFound, /name="viewport"/);
});

test('404.html loads the legacy CSS layers in dependency order', () => {
  assert.deepEqual(
    matchAll(notFound, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g),
    expectedLegacyStylesheets,
  );
});

test('404.html describes a single page heading and a labelled main region', () => {
  assert.equal((notFound.match(/<h1\b/g) || []).length, 1, 'expected exactly one h1');
  assert.match(notFound, /<main id="main" tabindex="-1">/);
  assert.match(notFound, /<a class="skip-link" href="#main"/);
});

/* --------------------------------------------------------------------------
   New bilingual homepage.
   -------------------------------------------------------------------------- */

const pages = [
  { file: 'index.html', counterpart: 'ar.html' },
  { file: 'ar.html', counterpart: 'index.html' },
];

for (const page of pages) {
  const html = readFileSync(resolve(page.file), 'utf8');

  test(`${page.file} starts in Arabic RTL and resolves the saved public language`, () => {
    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /<html lang="ar" dir="rtl"/);
    assert.match(html, /js\/core\/public-locale\.js/);
    assert.match(html, /<meta charset="utf-8"/);
    assert.match(html, /name="viewport"/);
    assert.match(html, /<title>[^<]+<\/title>/);
  });

  test(`${page.file} loads Tailwind, the display fonts and the homepage stylesheet`, () => {
    assert.match(html, /https:\/\/cdn\.tailwindcss\.com/);
    assert.match(html, /fonts\.googleapis\.com/);
    assert.match(html, /family=Plus\+Jakarta\+Sans/);
    assert.match(html, /family=Playfair\+Display/);
    assert.match(html, /<link rel="stylesheet" href="css\/rolla\.css" \/>/);
  });

  test(`${page.file} loads the menu data before the homepage controller`, () => {
    const dataIndex = html.indexOf('<script src="js/rolla-data.js"></script>');
    const appIndex = html.indexOf('<script type="module" src="js/rolla.js"></script>');

    assert.ok(dataIndex > -1, 'js/rolla-data.js is missing');
    assert.ok(appIndex > -1, 'js/rolla.js is missing');
    assert.ok(dataIndex < appIndex, 'js/rolla-data.js must run before js/rolla.js');
  });

  test(`${page.file} links to the ${page.counterpart} language mirror`, () => {
    assert.match(html, new RegExp(`href="${page.counterpart}"`));
  });

  test(`${page.file} exposes the Chef's Work section in desktop and mobile navigation`, () => {
    assert.match(html, /<section[^>]+id="chefs-work"[^>]+data-chef-work/);
    assert.equal((html.match(/href="#chefs-work"/g) || []).length, 2);
    assert.match(html, /data-chef-work-grid/);
    assert.match(html, /js\/ui\/chef-work\.js/);
  });

  test(`${page.file} contains every required section`, () => {
    for (const id of ['home', 'featured', 'order']) {
      assert.match(html, new RegExp(`id="${id}"`), `missing section #${id}`);
    }
    for (const id of ['splash', 'featuredGrid', 'specialStage', 'dishModal', 'cartBadge', 'navToggle', 'mobileNav']) {
      assert.match(html, new RegExp(`id="${id}"`), `missing element #${id}`);
    }
    assert.doesNotMatch(html, /ownerEditButton|owner-edit-btn|owner-button\.js|owner\.html/);
    assert.equal((html.match(/data-owner-dashboard/g) || []).length, 2);
  });

  test(`${page.file} does not advertise restaurant-only features`, () => {
    for (const forbidden of [
      /Book a Table/i,
      /Reserve Now/i,
      /Book Now/i,
      /table reservation/i,
      /window seat/i,
      /Working Hours/i,
      /2,400\+? guests/i,
      /4\.9 from/i,
      /12:00 PM/i,
      /احجز طاولة/i,
      /الحجوزات/i,
      /ساعات العمل/i,
      /طاولة بجانب/i,
    ]) {
      assert.doesNotMatch(html, forbidden);
    }
  });

  test(`${page.file} has one h1, a main region and valid aria targets`, () => {
    assert.equal((html.match(/<h1\b/g) || []).length, 1, 'expected exactly one h1');
    assert.match(html, /<main>/);

    const ids = new Set(matchAll(html, /\bid="([^"]+)"/g));
    for (const target of matchAll(html, /aria-controls="([^"]+)"/g)) {
      assert.ok(ids.has(target), `aria-controls points to a missing id: ${target}`);
    }
    for (const target of matchAll(html, /aria-labelledby="([^"]+)"/g)) {
      assert.ok(ids.has(target), `aria-labelledby points to a missing id: ${target}`);
    }
  });

  test(`${page.file} only references local files that exist`, () => {
    const references = matchAll(html, /(?:href|src)="([^"]+)"/g);

    for (const reference of references) {
      if (/^(?:data:|https?:|mailto:|tel:|#)/.test(reference)) continue;
      assert.ok(existsSync(resolve(reference)), `broken local reference: ${reference}`);
    }
  });
}

/* --------------------------------------------------------------------------
   Shared menu data.
   -------------------------------------------------------------------------- */

const dataSource = readFileSync(resolve('js/rolla-data.js'), 'utf8');
const sandbox = { window: {} };
new Function('window', dataSource)(sandbox.window);
const data = sandbox.window.ROLLA_DATA;

test('menu data exposes five categories with six dishes each', () => {
  assert.equal(data.categories.length, 5);
  assert.equal(data.dishes.length, 30);

  for (const category of data.categories) {
    const dishes = data.dishes.filter((dish) => dish.category === category.id);
    assert.equal(dishes.length, 6, `${category.id} should have six dishes`);
  }
});

test('every dish has bilingual copy, a price and two existing photos', () => {
  for (const dish of data.dishes) {
    for (const field of ['name', 'desc', 'ingredients']) {
      assert.ok(dish[field] && dish[field].en, `${dish.id} is missing ${field}.en`);
      assert.ok(dish[field] && dish[field].ar, `${dish.id} is missing ${field}.ar`);
    }
    assert.ok(Number.isFinite(dish.price) && dish.price > 0, `${dish.id} has no price`);
    assert.ok(existsSync(resolve(dish.img)), `${dish.id} first photo is missing`);
    assert.ok(existsSync(resolve(dish.img2)), `${dish.id} second photo is missing`);
  }
});

test('hero slides reference real dishes and both UI languages exist', () => {
  assert.ok(data.heroSlides.length >= 3);
  for (const slide of data.heroSlides) {
    assert.ok(data.dishes.some((dish) => dish.id === slide.dishId), `unknown dish: ${slide.dishId}`);
  }
  assert.ok(data.ui.en && data.ui.ar);
});

/* --------------------------------------------------------------------------
   Functional pages (cart, auth, account, owner).
   -------------------------------------------------------------------------- */

const storePages = ['cart.html', 'sign-in.html', 'sign-up.html', 'account.html'];

for (const file of storePages) {
  test(`${file} exists and only references local files that exist`, () => {
    const html = readFileSync(resolve(file), 'utf8');
    assert.match(html, /<meta charset="utf-8"/);
    assert.match(html, /name="viewport"/);
    assert.match(html, /css\/rolla\.css/);
    assert.match(html, /css\/store\.css/);

    for (const reference of matchAll(html, /(?:href|src)="([^"]+)"/g)) {
      if (/^(?:data:|https?:|mailto:|tel:|#)/.test(reference)) continue;
      assert.ok(existsSync(resolve(reference)), `${file} has a broken local reference: ${reference}`);
    }
  });
}

test('cart page collects the required customer fields and confirms before ordering', () => {
  const html = readFileSync(resolve('cart.html'), 'utf8');
  for (const name of ['fullName', 'phone', 'address', 'landmark', 'notes']) {
    assert.match(html, new RegExp(`name="${name}"`), `cart is missing the ${name} field`);
  }
  assert.match(html, /id="confirmCheck"/);
  assert.match(html, /id="placeOrderBtn"/);
  assert.match(html, /id="orderSuccess"/);
});

test('cart and account headers expose the shared cart badge outside the mobile nav', () => {
  for (const file of ['cart.html', 'account.html']) {
    const html = readFileSync(resolve(file), 'utf8');
    assert.match(html, /id="cartPill"[^>]*class="cart-pill"/);
    assert.match(html, /id="cartBadge"[^>]*class="store-cart-badge"/);
    assert.match(html, /js\/ui\/public-header\.js/);
    assert.equal((html.match(/id="cartBadge"/g) || []).length, 1);
  }
});

test('sign-in page asks for a username, never an email address', () => {
  const html = readFileSync(resolve('sign-in.html'), 'utf8');
  assert.match(html, /name="username"/);
  assert.match(html, /name="password"/);
  assert.doesNotMatch(html, /type="email"/);
});

test('the legacy owner editor is not deployed or linked', () => {
  assert.equal(existsSync(resolve('owner.html')), false);
  for (const file of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html', 'account.html']) {
    assert.doesNotMatch(readFileSync(resolve(file), 'utf8'), /owner\.html/);
  }
});

test('public dashboard links are gated by the authenticated owner role', () => {
  const dashboardModule = readFileSync(resolve('js/store/dashboard-link.js'), 'utf8');
  assert.match(dashboardModule, /isOwnerAccount\(user\)/);
  assert.match(dashboardModule, /link\.remove\(\)/);

  for (const file of ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    const html = readFileSync(resolve(file), 'utf8');
    assert.doesNotMatch(html, /owner\.html/);
    assert.match(html, /href="admin\/index\.html"[^>]+data-owner-dashboard hidden/);
    assert.match(html, /js\/store\/dashboard-link\.js/);
  }

  const account = readFileSync(resolve('account.html'), 'utf8');
  assert.match(account, /href="admin\/index\.html" hidden data-i18n="common\.dashboard"/);
  assert.doesNotMatch(account, /owner\.html/);
});
