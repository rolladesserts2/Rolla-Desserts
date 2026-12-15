import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_POLL_OPTIONS,
  formatMessageDate,
  messageView,
  pollPercent,
  pollVotePayload,
  pollView,
  tallyVotes,
  todayIsoDate,
  voteOf,
} from '../../js/core/manager-notes.js';
import { normalizeStoreSettings } from '../../js/store/settings-utils.js';

const message = (extra = {}) => ({
  active: true,
  text: { ar: 'أهلاً بيكم في رولا', en: 'Welcome to Rolla' },
  author: { ar: 'أحمد', en: 'Ahmed' },
  date: '2026-12-15',
  ...extra,
});

const poll = (extra = {}) => ({
  active: true,
  id: 'p-1',
  question: { ar: 'إيه المنتج اللي تحبه الشهر الجاي؟', en: 'Which dessert next month?' },
  options: [
    { id: 'o1', text: { ar: 'رولز', en: 'Rolls' } },
    { id: 'o2', text: { ar: 'وافل', en: 'Waffles' } },
  ],
  ...extra,
});

test('a hidden or empty manager note is not shown', () => {
  assert.equal(messageView(message({ active: false }), 'ar'), null);
  assert.equal(messageView(message({ text: { ar: '', en: '' } }), 'ar'), null);
  assert.equal(messageView(null, 'ar'), null);
  assert.equal(messageView(undefined, 'en'), null);
});

test('the manager note carries the text, the name and the date', () => {
  assert.deepEqual(messageView(message(), 'ar'), {
    text: 'أهلاً بيكم في رولا',
    author: 'أحمد',
    date: '2026-12-15',
  });
  assert.deepEqual(messageView(message(), 'en'), {
    text: 'Welcome to Rolla',
    author: 'Ahmed',
    date: '2026-12-15',
  });
});

test('a note written in one language still reads in the other', () => {
  const oneLanguage = message({ text: { ar: 'أهلاً بيكم', en: '' }, author: { ar: 'أحمد', en: '' } });
  assert.deepEqual(messageView(oneLanguage, 'en'), {
    text: 'أهلاً بيكم',
    author: 'أحمد',
    date: '2026-12-15',
  });
});

test('a date that is not a real date is dropped instead of shown', () => {
  assert.equal(messageView(message({ date: 'yesterday' }), 'ar').date, '');
  assert.equal(messageView(message({ date: '' }), 'ar').date, '');
  assert.equal(messageView(message({ date: undefined }), 'ar').date, '');
});

test('the note date reads in the page language', () => {
  assert.equal(formatMessageDate('2026-12-15', 'en'), '15 December 2026');
  assert.ok(formatMessageDate('2026-12-15', 'ar').includes('2026'));
  assert.equal(formatMessageDate('not-a-date', 'ar'), '');
  assert.equal(formatMessageDate('', 'en'), '');
});

test('a poll needs a question and at least two options with words in them', () => {
  assert.equal(pollView(poll(), 'ar').id, 'p-1');
  assert.equal(pollView(poll({ active: false }), 'ar'), null);
  assert.equal(pollView(poll({ id: '' }), 'ar'), null);
  assert.equal(pollView(poll({ question: { ar: '', en: '' } }), 'ar'), null);
  assert.equal(
    pollView(poll({ options: [{ id: 'o1', text: { ar: 'رولز', en: 'Rolls' } }] }), 'ar'),
    null,
  );
});

test('an option with no words is left out, and the list stops at six', () => {
  const view = pollView(
    poll({
      options: [
        { id: 'o1', text: { ar: 'رولز', en: 'Rolls' } },
        { id: 'o2', text: { ar: '', en: '' } },
        { id: 'o3', text: { ar: 'وافل', en: 'Waffles' } },
      ],
    }),
    'ar',
  );
  assert.deepEqual(view.options.map((option) => option.id), ['o1', 'o3']);

  const many = Array.from({ length: MAX_POLL_OPTIONS + 3 }, (unused, index) => ({
    id: `o${index + 1}`,
    text: { ar: `اختيار ${index + 1}`, en: `Option ${index + 1}` },
  }));
  assert.equal(pollView(poll({ options: many }), 'ar').options.length, MAX_POLL_OPTIONS);
});

test('a vote is one field on the voter own document', () => {
  assert.deepEqual(pollVotePayload('p-1', 'o2'), { pollVotes: { 'p-1': 'o2' } });
  assert.equal(pollVotePayload('', 'o2'), null);
  assert.equal(pollVotePayload('p-1', ''), null);
});

test('a vote is read back for the poll on the page only', () => {
  const profile = { pollVotes: { 'p-1': 'o2', 'p-old': 'o9' } };
  assert.equal(voteOf(profile, 'p-1'), 'o2');
  assert.equal(voteOf(profile, 'p-2'), '');
  assert.equal(voteOf({}, 'p-1'), '');
  assert.equal(voteOf(null, 'p-1'), '');
});

test('the tally counts the current poll, one vote per account', () => {
  const profiles = [
    { pollVotes: { 'p-1': 'o1' } },
    { pollVotes: { 'p-1': 'o1' } },
    { pollVotes: { 'p-1': 'o2' } },
    { pollVotes: { 'p-old': 'o1' } },
    { pollVotes: {} },
    {},
  ];
  const tally = tallyVotes(profiles, pollView(poll(), 'ar'));
  assert.equal(tally.total, 3);
  assert.deepEqual(tally.counts, { o1: 2, o2: 1 });
  assert.deepEqual(tally.leaders, ['o1', 'o2']);
});

test('an answer to an option the owner removed does not count', () => {
  const profiles = [{ pollVotes: { 'p-1': 'o9' } }, { pollVotes: { 'p-1': 'o1' } }];
  const tally = tallyVotes(profiles, pollView(poll(), 'ar'));
  assert.equal(tally.total, 1);
  assert.deepEqual(tally.counts, { o1: 1, o2: 0 });
});

test('an empty poll or no accounts means zero, never a crash', () => {
  assert.deepEqual(tallyVotes([], null), { total: 0, counts: {}, leaders: [] });
  assert.deepEqual(tallyVotes(null, pollView(poll(), 'ar')).counts, { o1: 0, o2: 0 });
  assert.equal(tallyVotes([], pollView(poll(), 'ar')).total, 0);
});

test('a share of the vote is a whole percentage', () => {
  assert.equal(pollPercent(1, 3), 33);
  assert.equal(pollPercent(2, 4), 50);
  assert.equal(pollPercent(0, 4), 0);
  assert.equal(pollPercent(1, 0), 0);
  assert.equal(pollPercent('x', 4), 0);
});

test('today reads as the date the dashboard stores', () => {
  assert.equal(todayIsoDate(new Date(2026, 11, 15, 23, 30)), '2026-12-15');
  assert.equal(todayIsoDate(new Date(2026, 0, 5, 1, 2)), '2026-01-05');
});

test('settings keep the manager note and the poll, and default them when absent', () => {
  const empty = normalizeStoreSettings();
  assert.deepEqual(empty.managerMessage, {
    active: false,
    text: { en: '', ar: '' },
    author: { en: '', ar: '' },
    date: '',
  });
  assert.deepEqual(empty.poll, { active: false, id: '', question: { en: '', ar: '' }, options: [] });

  const saved = normalizeStoreSettings({ managerMessage: message(), poll: poll() });
  assert.deepEqual(saved.managerMessage, message());
  assert.deepEqual(saved.poll, poll());
  assert.equal(saved.business.name.en, 'Rolla Desserts');
});

test('junk in either field falls back instead of breaking the shop', () => {
  const junk = normalizeStoreSettings({
    managerMessage: 'hello',
    poll: { active: 'yes', id: 42, question: null, options: 'nope' },
  });
  assert.deepEqual(junk.managerMessage, {
    active: false,
    text: { en: '', ar: '' },
    author: { en: '', ar: '' },
    date: '',
  });
  assert.deepEqual(junk.poll, { active: false, id: '', question: { en: '', ar: '' }, options: [] });

  const partial = normalizeStoreSettings({
    managerMessage: { active: true, text: { ar: 'أهلاً' }, date: '15/12/2026' },
    poll: {
      active: true,
      id: ' p-9 ',
      question: { ar: 'سؤال' },
      options: [{ text: { ar: 'اختيار' } }, { id: 'x' }],
    },
  });
  assert.equal(partial.managerMessage.active, true);
  assert.equal(partial.managerMessage.text.ar, 'أهلاً');
  assert.equal(partial.managerMessage.date, '');
  assert.equal(partial.poll.id, 'p-9');
  assert.deepEqual(partial.poll.options.map((option) => option.id), ['o1', 'x']);
});
