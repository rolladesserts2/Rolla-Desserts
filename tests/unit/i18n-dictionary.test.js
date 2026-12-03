import assert from 'node:assert/strict';
import test from 'node:test';

import ar from '../../js/i18n/ar.js';
import en from '../../js/i18n/en.js';
import { translate } from '../../js/core/i18n.js';
import { getDict as getStoreDict } from '../../js/store/i18n.js';

function flattenKeys(value, prefix = '', keys = []) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      keys.push(path);
    } else if (child && typeof child === 'object') {
      flattenKeys(child, path, keys);
    } else {
      throw new Error(`Unsupported dictionary value at "${path}"`);
    }
  }
  return keys;
}

const arKeys = flattenKeys(ar).sort();
const enKeys = flattenKeys(en).sort();

test('Arabic and English dictionaries expose exactly the same keys', () => {
  assert.deepEqual(arKeys, enKeys);
});

test('storefront utility dictionary has a full Arabic translation for every English key', () => {
  const storeAr = getStoreDict('ar');
  const storeEn = getStoreDict('en');
  assert.deepEqual(flattenKeys(storeAr).sort(), flattenKeys(storeEn).sort());
});

test('no dictionary value is empty or whitespace only', () => {
  const values = [
    ...flattenValues(ar),
    ...flattenValues(en),
  ];

  for (const [path, value] of values) {
    assert.equal(typeof value, 'string', `${path} must be a string`);
    assert.ok(value.trim().length > 0, `${path} must not be empty`);
  }
});

function flattenValues(value, prefix = '', entries = []) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === 'string') {
      entries.push([path, child]);
    } else if (child && typeof child === 'object') {
      flattenValues(child, path, entries);
    }
  }
  return entries;
}

test('required Phase 1 interface keys exist', () => {
  const requiredKeys = [
    'meta.home.title',
    'meta.home.description',
    'meta.notFound.title',
    'common.skipToContent',
    'common.backToHome',
    'nav.primary',
    'nav.home',
    'nav.menu',
    'nav.contact',
    'nav.openMenu',
    'nav.closeMenu',
    'home.eyebrow',
    'home.lead',
    'home.status.title',
    'home.status.structure',
    'home.status.bilingual',
    'home.status.responsive',
    'notFound.title',
    'notFound.lead',
    'footer.note',
    'footer.rights',
  ];

  for (const key of requiredKeys) {
    assert.ok(arKeys.includes(key), `Arabic dictionary is missing ${key}`);
    assert.ok(enKeys.includes(key), `English dictionary is missing ${key}`);
  }
});

test('translate resolves both locales and handles fallbacks', () => {
  assert.equal(translate('ar', 'nav.home'), 'الرئيسية');
  assert.equal(translate('en', 'nav.home'), 'Home');
  assert.equal(translate('en', 'notFound.title'), 'Page not found');
  assert.equal(translate('unsupported', 'nav.home'), 'الرئيسية');
  assert.equal(translate('en', 'missing.key'), 'missing.key');
});
