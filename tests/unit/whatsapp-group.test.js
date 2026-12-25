import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

import {
  DEFAULT_STORE_SETTINGS,
  DEFAULT_WHATSAPP_GROUP,
  normalizeStoreSettings,
  validateStoreSettings,
  whatsappGroupCode,
  whatsappGroupInvite,
  whatsappLinkUrl,
} from '../../js/store/settings-utils.js';
import { whatsappOrderUrl } from '../../js/core/whatsapp-order.js';

const GROUP = 'https://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc';
const MANAGER = '201286273755';

test('the store default points at the shop group', () => {
  assert.equal(DEFAULT_STORE_SETTINGS.business.whatsapp, GROUP);
  assert.equal(DEFAULT_WHATSAPP_GROUP, GROUP);
  assert.equal(normalizeStoreSettings().business.whatsapp, GROUP);
});

test('a group invite is read from the shapes people paste', () => {
  assert.equal(whatsappGroupCode(GROUP), 'IlEtHExEAHNA8lxsBhigMc');
  assert.equal(whatsappGroupCode('http://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc'), 'IlEtHExEAHNA8lxsBhigMc');
  assert.equal(whatsappGroupCode('chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc'), 'IlEtHExEAHNA8lxsBhigMc');
  assert.equal(whatsappGroupCode('https://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc/'), 'IlEtHExEAHNA8lxsBhigMc');
  assert.equal(whatsappGroupCode('https://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc?mode=ac_t'),
    'IlEtHExEAHNA8lxsBhigMc');
  assert.equal(whatsappGroupInvite('https://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc?mode=ac_t'), GROUP);
});

test('a number is not a group invite', () => {
  for (const value of ['201286273755', '+20 128 627 3755', '01286273755', '', null, undefined]) {
    assert.equal(whatsappGroupCode(value), '');
    assert.equal(whatsappGroupInvite(value), '');
  }
  assert.equal(whatsappGroupInvite('https://wa.me/201286273755'), '');
  assert.equal(whatsappGroupInvite('https://example.com/IlEtHExEAHNA8lxsBhigMc'), '');
  assert.equal(whatsappGroupInvite('javascript:alert(1)//IlEtHExEAHNA8lxsBhigMc'), '');
});

test('a link built from a group invite opens the group', () => {
  assert.equal(whatsappLinkUrl(GROUP), GROUP);
  assert.equal(whatsappLinkUrl(GROUP, 'an order message that a group cannot carry'), GROUP);
});

test('a link built from a number still carries the message', () => {
  const url = whatsappLinkUrl('0128 627 3755', 'hello there & welcome');
  assert.equal(url, `https://wa.me/${MANAGER}?text=hello%20there%20%26%20welcome`);
  assert.equal(whatsappLinkUrl('01286273755'), `https://wa.me/${MANAGER}`);
  assert.equal(whatsappLinkUrl(''), '');
});

test('the order link follows the stored value', () => {
  assert.equal(whatsappOrderUrl(GROUP, 'order 12'), GROUP);
  assert.match(whatsappOrderUrl('+20 128 627 3755', 'order 12'), /^https:\/\/wa\.me\/201286273755\?text=order%2012$/);
});

test('the settings validator accepts a group invite and still accepts a number', () => {
  const settings = normalizeStoreSettings();
  assert.deepEqual(validateStoreSettings(settings), {});

  settings.business.whatsapp = GROUP;
  assert.deepEqual(validateStoreSettings(settings), {});

  settings.business.whatsapp = '01286273755';
  assert.deepEqual(validateStoreSettings(settings), {});

  settings.business.whatsapp = 'not a number or a group';
  assert.equal(validateStoreSettings(settings)['business.whatsapp'], 'phone');

  settings.business.whatsapp = 'https://wa.me/201286273755';
  assert.equal(validateStoreSettings(settings)['business.whatsapp'], 'phone');
});

test('the settings rewriter leaves the per-dish question button alone', () => {
  const source = readFileSync(resolve('js/ui/site-settings.js'), 'utf8');
  assert.match(source, /whatsappLinkUrl\(business\.whatsapp\)/);
  assert.match(source, /link\.classList\.contains\('modal__wa'\)/);
  assert.doesNotMatch(source, /`https:\/\/wa\.me\/\$\{digits\}`/);
});

/* Every WhatsApp link on a public page opens the group, except the per-dish
   question button, which stays on the manager's line. */
const root = fileURLToPath(new URL('../../', import.meta.url));
const pages = ['index.html', 'ar.html', 'menu.html', 'menu-ar.html', 'available.html', 'available-ar.html',
  'photos.html', 'photos-ar.html', '404.html', 'forgot-password.html',
  'preview/index.html', 'preview/ar.html', 'preview/menu.html', 'preview/menu-ar.html',
  'preview/available.html', 'preview/available-ar.html', 'preview/photos.html', 'preview/photos-ar.html',
  'preview/order.html', 'preview/order-ar.html', 'preview/404.html', 'preview/forgot-password.html'];

test('every public page sends each WhatsApp button to the right place', () => {
  for (const page of pages) {
    const html = readFileSync(resolve(root, page), 'utf8');
    /* The whole tag, so an attribute after href (data-shop-chat) is seen too. */
    const links = [...html.matchAll(/<a\b[^>]*>/g)]
      .map((match) => {
        const tag = match[0];
        const href = tag.match(/href="(https:\/\/wa\.me\/[^"]*|https:\/\/chat\.whatsapp\.com\/[^"]*)"/);
        return href ? [tag, href[1]] : null;
      })
      .filter(Boolean);
    assert.ok(links.length > 0, `${page} has a WhatsApp link`);
    for (const [tag, href] of links) {
      if (tag.includes('modal__wa')) {
        assert.ok(href.startsWith(`https://wa.me/${MANAGER}`), `${page} keeps the per-dish button on the manager`);
      } else if (tag.includes('data-shop-chat')) {
        assert.equal(href, `https://wa.me/${MANAGER}`, `${page} sends "Chat with us" to the shop line, not the group`);
      } else {
        assert.equal(href, GROUP, `${page} sends its WhatsApp group button to the group`);
      }
    }
  }
});

test('the order and the reference photo stay on the shop line, with their text', () => {
  const cart = readFileSync(resolve(root, 'js/ui/cartPage.js'), 'utf8');
  assert.match(cart, /whatsappOrderUrl\(\s*SHOP_WHATSAPP,/);
  assert.doesNotMatch(cart, /business\.whatsapp/);

  const custom = readFileSync(resolve(root, 'js/ui/customRequest.js'), 'utf8');
  assert.match(custom, /whatsappLinkUrl\(SHOP_WHATSAPP, note\)/);
});

test('the per-dish question button still builds the manager link', () => {
  const source = readFileSync(resolve(root, 'js/core/product-whatsapp.js'), 'utf8');
  assert.match(source, /export const SHOP_WHATSAPP = '201286273755'/);
  assert.ok(readdirSync(resolve(root, 'js/pages')).length > 0);
});
