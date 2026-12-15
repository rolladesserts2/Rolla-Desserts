import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import ar from '../../js/i18n/ar.js';
import en from '../../js/i18n/en.js';
import { MODULES } from '../../admin/js/modules/registry.js';

const ADMIN_DIR = fileURLToPath(new URL('../../admin', import.meta.url));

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

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (full.endsWith('.js') || full.endsWith('.html')) {
      files.push(full);
    }
  }
  return files;
}

/** Every translation key referenced by admin markup or scripts. */
function usedKeys() {
  const keys = new Set();

  for (const file of walk(ADMIN_DIR)) {
    const source = readFileSync(file, 'utf8');

    for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) {
      keys.add(match[1]);
    }

    for (const match of source.matchAll(/data-i18n(?:-[a-z-]+)?="([^"$]+)"/g)) {
      keys.add(match[1]);
    }
  }

  for (const module of MODULES) {
    keys.add(module.i18n);
  }

  return [...keys].sort();
}

const arKeys = new Set(flattenKeys(ar));
const enKeys = new Set(flattenKeys(en));

function lookup(dictionary, key) {
  return key
    .split('.')
    .reduce((value, part) => (value && typeof value === 'object' ? value[part] : undefined), dictionary);
}

test('every translation key used by the admin dashboard exists in both dictionaries', () => {
  const keys = usedKeys();
  assert.ok(keys.length > 50, `expected a substantial key set, found ${keys.length}`);

  const missing = [];
  for (const key of keys) {
    if (typeof lookup(ar, key) !== 'string') missing.push(`ar:${key}`);
    if (typeof lookup(en, key) !== 'string') missing.push(`en:${key}`);
  }

  assert.deepEqual(missing, []);
});

test('admin module registry lists all planned modules exactly once', () => {
  const ids = MODULES.map((module) => module.id);
  assert.equal(ids.length, 15, 'order-entry joined the fourteen planned modules');
  assert.equal(new Set(ids).size, 15);
  assert.ok(ids.includes('overview'));
  assert.ok(ids.includes('order-entry'));
  assert.ok(ids.includes('order-requests'));
  assert.ok(ids.includes('admins'));
  assert.ok(ids.includes('bot-chat'));
});

test('every implemented module is marked ready', () => {
  const ready = MODULES.filter((module) => module.ready).map((module) => module.id);
  assert.deepEqual(ready, ['overview', 'products', 'categories', 'orders', 'order-entry', 'order-requests', 'customers', 'messages', 'bot-chat', 'reviews', 'offers', 'gallery', 'settings', 'activity', 'admins']);
});

test('Bot chat is mounted as an admin route', () => {
  const source = readFileSync(join(ADMIN_DIR, 'js', 'admin-app.js'), 'utf8');
  assert.match(source, /import \{ mountBotChat \} from '\.\/modules\/bot-chat\.js'/);
  assert.match(source, /['"]bot-chat['"]:\s*mountBotChat/);
});

test('admin markup never loads a bundler or the public Tailwind CDN', () => {
  const html = readFileSync(join(ADMIN_DIR, 'index.html'), 'utf8');
  assert.ok(!/cdn\.tailwindcss\.com/.test(html));
  assert.ok(!/<script[^>]+src="https?:\/\//.test(html));
});
