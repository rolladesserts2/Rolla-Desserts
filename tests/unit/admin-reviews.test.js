import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { filterReviews, normalizeReviewStatus } from '../../admin/js/modules/reviews-utils.js';

const reviews = [
  { id: 'one', status: 'pending', name: 'Customer One', text: 'Good cake' },
  { id: 'two', status: 'approved', name: 'Customer Two', text: 'Nice dessert' },
  { id: 'three', status: 'rejected' },
  { id: 'four', status: 'hidden', name: 'Legacy', text: 'Old hidden review' },
];

test('review status filters separate pending, approved and rejected submissions', () => {
  assert.deepEqual(filterReviews(reviews, 'pending').map((review) => review.id), ['one']);
  assert.deepEqual(filterReviews(reviews, 'approved').map((review) => review.id), ['two']);
  assert.deepEqual(filterReviews(reviews, 'rejected').map((review) => review.id), ['three', 'four']);
});

test('all reviews remain in the original order', () => {
  assert.deepEqual(filterReviews(reviews).map((review) => review.id), ['one', 'two', 'three', 'four']);
});

test('search filters by reviewer and review text without changing the status filter', () => {
  assert.deepEqual(filterReviews(reviews, 'all', 'CUSTOMER').map((review) => review.id), ['one', 'two']);
  assert.deepEqual(filterReviews(reviews, 'rejected', 'old hidden').map((review) => review.id), ['four']);
});

test('legacy hidden reviews are presented as rejected', () => {
  assert.equal(normalizeReviewStatus('hidden'), 'rejected');
  assert.equal(normalizeReviewStatus('approved'), 'approved');
});

test('Firestore exposes approved reviews publicly and limits moderation to authorized reviewers', () => {
  const rules = readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8');
  const reviewRules = rules.match(/match \/reviews\/\{reviewId\} \{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(reviewRules);
  assert.match(reviewRules, /allow get, list: if canManageReviews\(\) \|\| resource\.data\.status == 'approved'/);
  assert.match(reviewRules, /allow update: if canManageReviews\(\)/);
  assert.match(reviewRules, /request\.resource\.data\.status in \['approved', 'rejected'\]/);
  assert.match(
    rules,
    /allow delete: if request\.auth != null\s*&& exists\(\/databases\/\$\(database\)\/documents\/adminUsers/,
  );
  assert.match(rules, /'review\.approved', 'review\.rejected'/);
});
