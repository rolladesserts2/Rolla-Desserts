import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { normalizeContactMessage, normalizeReviewSubmission } from '../../js/core/feedback-validation.js';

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

  test('review form accepts only a name, whole-number rating from 1 to 5, and bounded review text', () => {
    assert.deepEqual(
      normalizeReviewSubmission({ name: '  Omar  ', rating: '5', text: '  Lovely desserts. ' }),
      { name: 'Omar', rating: 5, text: 'Lovely desserts.' },
    );
    for (const rating of ['0', '6', '2.5', '']) {
      assert.throws(() => normalizeReviewSubmission({ name: 'Omar', rating, text: 'Good' }), {
        message: 'invalid-review',
      });

      test('English and Arabic home pages expose both validated feedback forms', () => {
        for (const page of ['index.html', 'ar.html']) {
          const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
          assert.match(html, /data-contact-message-form/);
          assert.match(html, /data-review-form/);
          assert.match(html, /data-approved-reviews/);
          assert.match(html, /js\/ui\/public-feedback\.js/);
        }
      });
    }
    assert.throws(() => normalizeReviewSubmission({ name: 'Omar', rating: '4', text: 'x'.repeat(1001) }), {
      message: 'invalid-review',
    });
  });
  assert.throws(() => normalizeContactMessage({ name: 'Sara', phone: 'call-me!!', message: 'Hi' }), {
    message: 'invalid-contact-message',
  });
  assert.throws(() => normalizeContactMessage({ name: 'Sara', phone: '01001234567', message: 'x'.repeat(1001) }), {
    message: 'invalid-contact-message',
  });
});
