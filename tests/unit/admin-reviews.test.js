import assert from 'node:assert/strict';
import test from 'node:test';

import { filterReviews } from '../../admin/js/modules/reviews-utils.js';

const reviews = [
  { id: 'one', status: 'pending' },
  { id: 'two', status: 'approved' },
  { id: 'three', status: 'hidden' },
];

test('review status filters separate pending, approved and hidden submissions', () => {
  assert.deepEqual(filterReviews(reviews, 'pending').map((review) => review.id), ['one']);
  assert.deepEqual(filterReviews(reviews, 'approved').map((review) => review.id), ['two']);
  assert.deepEqual(filterReviews(reviews, 'hidden').map((review) => review.id), ['three']);
});

test('all reviews remain in the original order', () => {
  assert.deepEqual(filterReviews(reviews).map((review) => review.id), ['one', 'two', 'three']);
});
