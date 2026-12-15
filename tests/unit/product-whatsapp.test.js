import assert from 'node:assert/strict';
import test from 'node:test';

import { SHOP_WHATSAPP, productWhatsAppLink } from '../../js/core/product-whatsapp.js';

test('the link opens the shop line with the dish name in the message', () => {
  const url = productWhatsAppLink('شوكولاتة', 'ar');
  assert.ok(url.startsWith(`https://wa.me/${SHOP_WHATSAPP}?text=`));
  const message = decodeURIComponent(url.split('text=')[1]);
  assert.ok(message.includes('شوكولاتة'));
});

test('the english message names the dish too', () => {
  const message = decodeURIComponent(productWhatsAppLink('Chocolate Roll', 'en').split('text=')[1]);
  assert.ok(message.includes('Chocolate Roll'));
  assert.ok(message.startsWith('Hello'));
});

test('a missing name never breaks the link', () => {
  const url = productWhatsAppLink(undefined, 'ar');
  assert.ok(url.startsWith('https://wa.me/'));
  assert.equal(productWhatsAppLink(null, 'ar').includes('undefined'), false);
});

test('the number can be overridden for another line', () => {
  assert.ok(productWhatsAppLink('x', 'ar', '201000000000').includes('wa.me/201000000000'));
});
