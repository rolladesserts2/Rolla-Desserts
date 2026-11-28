import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeContactMessage } from '../../js/core/feedback-validation.js';

test('contact form trims fields and preserves a valid phone number', () => {
  assert.deepEqual(
    normalizeContactMessage({ name: '  Sara Ali ', phone: '+20 100 123 4567', message: '  Hello!  ' }),
    { name: 'Sara Ali', phone: '+20 100 123 4567', message: 'Hello!' },
  );
});

test('contact form rejects missing fields, invalid phone characters, and oversized text', () => {
  assert.throws(() => normalizeContactMessage({ name: '', phone: '01001234567', message: 'Hi' }), {
    message: 'invalid-contact-message',
  });
  assert.throws(() => normalizeContactMessage({ name: 'Sara', phone: 'call-me!!', message: 'Hi' }), {
    message: 'invalid-contact-message',
  });
  assert.throws(() => normalizeContactMessage({ name: 'Sara', phone: '01001234567', message: 'x'.repeat(1001) }), {
    message: 'invalid-contact-message',
  });
});
