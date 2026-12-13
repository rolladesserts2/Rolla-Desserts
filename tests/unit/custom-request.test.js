import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CUSTOM_REQUEST_LIMITS,
  composeCustomRequest,
  occasionLabel,
  requestReference,
  validateCustomRequest,
} from '../../js/core/custom-request.js';

const good = {
  occasion: 'birthday',
  date: '2026-12-24',
  people: '20',
  budget: '1500',
  description: 'طبقتين فراولة وشوكولاتة وكتابة على الوش',
  name: 'أحمد',
  phone: '01012345678',
};

test('a filled request passes and a half-filled one names what is missing', () => {
  assert.deepEqual(validateCustomRequest(good), { ok: true, errors: [] });
  const bad = validateCustomRequest({ ...good, name: '', phone: 'abc', description: 'قصير', date: '', people: '0' });
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.errors, ['name', 'phone', 'description', 'date', 'people']);
});

test('the message carries every answer the shop needs', () => {
  const ar = composeCustomRequest(good, 'ar');
  assert.match(ar, /طلب خاص/);
  assert.match(ar, /عيد ميلاد/);
  assert.match(ar, /2026-12-24/);
  assert.match(ar, /20/);
  assert.match(ar, /1500 ج.م/);
  assert.match(ar, /طبقتين/);
  const en = composeCustomRequest(good, 'en');
  assert.match(en, /Custom request/);
  assert.match(en, /Birthday/);
  assert.match(en, /1500 EGP/);
});

test('a long description still fits the message the rules allow', () => {
  const long = composeCustomRequest({ ...good, description: 'x'.repeat(2000) }, 'en');
  assert.ok(long.length <= CUSTOM_REQUEST_LIMITS.maxMessage);
  assert.equal(validateCustomRequest({ ...good, description: 'x'.repeat(2000) }).errors[0], 'descriptionLong');
});

test('the reference is short, readable and quotable', () => {
  assert.equal(requestReference('AbCdEf123456'), 'REQ-123456');
  assert.equal(requestReference(''), '');
  assert.equal(occasionLabel('wedding', 'ar'), 'فرح');
  assert.equal(occasionLabel('nonsense', 'en'), 'Something else');
});

const read = (file) => readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the page sends on the messages path customers can already write', () => {
  const ui = read('js/ui/customRequest.js');
  assert.match(ui, /addDoc\(messagesRef/);
  assert.match(ui, /normalizeContactMessage/);
  assert.match(ui, /requestReference/);
  const html = read('custom-ar.html');
  assert.match(html, /data-custom-request-form/);
  assert.match(html, /name="occasion"/);
  assert.match(html, /name="phone"/);
  assert.match(html, /data-custom-success/);
  assert.match(read('custom.html'), /data-custom-request-form/);
  assert.match(read('menu-ar.html'), /custom-ar\.html/, 'the page is reachable from the menu');
  assert.match(read('admin/js/modules/messages.js'), /wa\.me/);
});
