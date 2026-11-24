import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import ar from '../../js/i18n/ar.js';
import en from '../../js/i18n/en.js';

const pages = ['index.html', '404.html'].map((file) => ({
  file,
  path: fileURLToPath(new URL(`../../${file}`, import.meta.url)),
}));

const expectedStylesheets = [
  'css/tokens.css',
  'css/base.css',
  'css/layout.css',
  'css/components.css',
  'css/rtl.css',
];

function flattenKeys(value, prefix = '', keys = []) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      keys.push(path);
    } else if (child && typeof child === 'object') {
      flattenKeys(child, path, keys);
    }
  }
  return keys;
}

const dictionaryKeys = new Set([...flattenKeys(ar), ...flattenKeys(en)]);

function matchAll(source, pattern) {
  return Array.from(source.matchAll(pattern), (match) => match[1]);
}

for (const page of pages) {
  const html = readFileSync(page.path, 'utf8');

  test(`${page.file} declares Arabic RTL as the document defaults`, () => {
    assert.match(html, /^<!doctype html>/i);
    assert.match(html, /<html lang="ar" dir="rtl">/);
    assert.match(html, /<meta charset="utf-8"/);
    assert.match(html, /name="viewport"/);
  });

  test(`${page.file} loads the CSS layers in dependency order`, () => {
    assert.deepEqual(matchAll(html, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g), expectedStylesheets);
  });

  test(`${page.file} loads the enhancement flag before the module entry point`, () => {
    const bootIndex = html.indexOf('<script src="js/boot.js"></script>');
    const appIndex = html.indexOf('<script type="module" src="js/app.js"></script>');

    assert.ok(bootIndex > -1, 'js/boot.js is missing');
    assert.ok(appIndex > -1, 'module entry point is missing');
    assert.ok(bootIndex < appIndex, 'js/boot.js must run before js/app.js');
    assert.ok(bootIndex < html.indexOf('</head>'), 'js/boot.js must load in the head');
  });

  test(`${page.file} only references translation keys that exist`, () => {
    const attributes = matchAll(
      html,
      /data-i18n(?:-content|-aria-label|-title|-placeholder)?="([^"]+)"/g,
    );

    assert.ok(attributes.length > 0, 'no translated attributes found');
    for (const key of attributes) {
      assert.ok(dictionaryKeys.has(key), `missing translation key: ${key}`);
    }
  });

  test(`${page.file} only references local files that exist`, () => {
    const references = matchAll(html, /(?:href|src)="([^"]+)"/g);

    for (const reference of references) {
      if (/^(?:data:|https?:|mailto:|#)/.test(reference)) {
        continue;
      }

      const target = fileURLToPath(new URL(`../../${reference}`, import.meta.url));
      assert.ok(existsSync(target), `broken local reference: ${reference}`);
    }
  });

  test(`${page.file} describes a single page heading and a labelled main region`, () => {
    const h1Count = (html.match(/<h1\b/g) || []).length;
    assert.equal(h1Count, 1, 'expected exactly one h1');
    assert.match(html, /<main id="main" tabindex="-1">/);
    assert.match(html, /<a class="skip-link" href="#main"/);
  });

  test(`${page.file} has resolvable navigation and aria-controls targets`, () => {
    const ids = new Set(matchAll(html, /\bid="([^"]+)"/g));

    for (const target of matchAll(html, /aria-controls="([^"]+)"/g)) {
      assert.ok(ids.has(target), `aria-controls points to a missing id: ${target}`);
    }

    for (const target of matchAll(html, /aria-labelledby="([^"]+)"/g)) {
      assert.ok(ids.has(target), `aria-labelledby points to a missing id: ${target}`);
    }
  });

  test(`${page.file} ships no external or inline scripts`, () => {
    const scriptTags = Array.from(html.matchAll(/<script\b[^>]*>/g), (match) => match[0]);

    for (const tag of scriptTags) {
      assert.match(tag, /src="js\/(?:boot|app)\.js"/, `unexpected script tag: ${tag}`);
      assert.ok(!/https?:\/\//.test(tag), 'scripts must stay same-origin');
    }
  });
}
