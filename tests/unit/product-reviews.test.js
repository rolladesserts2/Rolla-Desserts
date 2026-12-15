import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  PHOTO_MAX_CHARS,
  averageRating,
  clampRating,
  fitWithin,
  normalizeProductReview,
  reviewCopy,
  reviewListMarkup,
  reviewSummaryText,
  starsText,
} from '../../js/core/product-reviews.js';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

test('a product review keeps its stars and a required name, and the words stay optional', () => {
  assert.deepEqual(
    normalizeProductReview({ productId: ' roll-1 ', rating: '4', name: '  Mona ', text: '  حلو أوي  ' }),
    { productId: 'roll-1', rating: 4, name: 'Mona', text: 'حلو أوي' },
  );

  assert.deepEqual(normalizeProductReview({ productId: 'roll-1', rating: 5, name: ' Mona ', text: '' }), {
    productId: 'roll-1',
    rating: 5,
    name: 'Mona',
  });
});

test('a review without a name is refused', () => {
  for (const name of ['', '   ', undefined]) {
    assert.throws(() => normalizeProductReview({ productId: 'roll-1', rating: 5, name }), {
      message: 'invalid-product-review',
    });
  }
});

test('a product review carries the photo only when one was attached', () => {
  assert.equal(normalizeProductReview({ productId: 'roll-1', rating: 5, name: 'Mona', image: JPEG }).image, JPEG);
  assert.equal('image' in normalizeProductReview({ productId: 'roll-1', rating: 5, name: 'Mona', image: '' }), false);
});

test('product reviews reject anything the Firestore rules would refuse', () => {
  for (const rating of [0, 6, 2.5, '', 'abc']) {
    assert.throws(() => normalizeProductReview({ productId: 'roll-1', rating, name: 'Mona' }), {
      message: 'invalid-product-review',
    });
  }
  assert.throws(() => normalizeProductReview({ productId: '', rating: 5, name: 'Mona' }), {
    message: 'invalid-product-review',
  });
  assert.throws(() => normalizeProductReview({ productId: 'x'.repeat(81), rating: 5, name: 'Mona' }), {
    message: 'invalid-product-review',
  });
  assert.throws(
    () => normalizeProductReview({ productId: 'roll-1', rating: 5, name: 'Mona', image: 'data:image/png;base64,AAA' }),
    { message: 'invalid-product-review' },
  );
  assert.throws(
    () => normalizeProductReview({ productId: 'roll-1', rating: 5, name: 'Mona', image: `data:image/jpeg;base64,${'A'.repeat(PHOTO_MAX_CHARS + 30000)}` }),
    { message: 'photo-too-large' },
  );
});

test('name and text are cut to the limits the rules allow', () => {
  const review = normalizeProductReview({
    productId: 'roll-1',
    rating: 5,
    name: 'ن'.repeat(90),
    text: 'ك'.repeat(900),
  });
  assert.equal(review.name.length, 60);
  assert.equal(review.text.length, 600);
});

test('a photo is scaled down to fit the stored size and is never upscaled', () => {
  assert.deepEqual(fitWithin(4000, 3000, 1000), { width: 1000, height: 750 });
  assert.deepEqual(fitWithin(3000, 4000, 1000), { width: 750, height: 1000 });
  assert.deepEqual(fitWithin(320, 240, 1000), { width: 320, height: 240 });
  assert.deepEqual(fitWithin(0, 240, 1000), { width: 0, height: 0 });
});

test('the summary averages whole stars and stays quiet when there is nothing to average', () => {
  assert.deepEqual(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), { average: 4.3, count: 3 });
  assert.deepEqual(averageRating([{ rating: 5 }]), { average: 5, count: 1 });
  assert.equal(averageRating([]), null);
  assert.equal(averageRating([{ rating: 0 }, { rating: 9 }, {}]), null);
  assert.equal(reviewSummaryText({ average: 4.3, count: 3 }, 'ar'), '4.3 من 5 · 3 تقييم');
  assert.equal(reviewSummaryText({ average: 5, count: 1 }, 'en'), '5 out of 5 · 1 review');
});

test('stars are drawn for a whole rating and nothing is drawn without one', () => {
  assert.equal(starsText(4), '★★★★☆');
  assert.equal(starsText(0), '☆☆☆☆☆');
  assert.equal(clampRating('7'), 5);
  assert.equal(clampRating(''), 0);
});

test('a review card shows the stars, the words and the photo, and escapes what a customer typed', () => {
  const copy = reviewCopy('ar');
  const markup = reviewListMarkup(
    [
      {
        rating: 5,
        name: '<b>سارة</b>',
        text: 'تحفة & <script>alert(1)</script>',
        image: JPEG,
        createdAt: 1765750000000,
      },
    ],
    copy,
    'ar',
  );

  assert.match(markup, /★★★★★/);
  assert.match(markup, /&lt;b&gt;سارة&lt;\/b&gt;/);
  assert.match(markup, /تحفة &amp; &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(markup, new RegExp(`src="${JPEG.replace(/[/+]/g, (character) => `\\${character}`)}"`));
  assert.doesNotMatch(markup, /<script>/);
});

test('the card reads name, then words, then the stars, and an empty list says so', () => {
  const copy = reviewCopy('en');
  const markup = reviewListMarkup([{ rating: 4, name: 'Mona', text: 'Lovely' }], copy, 'en');
  assert.ok(markup.indexOf('Mona') < markup.indexOf('Lovely'), 'the name comes first');
  assert.ok(markup.indexOf('Lovely') < markup.indexOf('★★★★☆'), 'the stars come last');
  assert.doesNotMatch(markup, /product-review__date/);
  assert.match(reviewListMarkup([], copy, 'en'), /No reviews yet/);
});

test('every product modal offers the review section, and the rules accept a product review', () => {
  for (const page of ['menu.html', 'menu-ar.html', 'available.html', 'available-ar.html']) {
    const html = readFileSync(new URL(`../../${page}`, import.meta.url), 'utf8');
    assert.match(html, /data-product-reviews/, `${page} mounts the review section`);
  }
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /request\.resource\.data\.productId is string/);
  assert.match(rules, /request\.resource\.data\.image\.size\(\) <= 400000/);
});
