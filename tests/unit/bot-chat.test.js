import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BOT_LINK_CODE_ALPHABET,
  BOT_LINK_CODE_LENGTH,
  botInboxStatusKey,
  botSendState,
  formatBotCountdown,
  generateBotLinkCode,
  isBotLinkCode,
  linkCodeCountdown,
  sortBotTurns,
} from '../../admin/js/modules/bot-chat-utils.js';

test('link code generator uses secure random bytes and the allowed eight-character alphabet', () => {
  let calls = 0;
  const code = generateBotLinkCode({
    getRandomValues(bytes) {
      calls += 1;
      bytes.set([0, 1, 8, 13, 14, 23, 24, 31]);
      return bytes;
    },
  });

  assert.equal(calls, 1);
  assert.equal(code.length, BOT_LINK_CODE_LENGTH);
  assert.ok([...code].every((character) => BOT_LINK_CODE_ALPHABET.includes(character)));
  assert.equal(isBotLinkCode(code), true);
  assert.equal(isBotLinkCode('ABCDI234'), false);
  assert.equal(isBotLinkCode('ABCDEFG'), false);
});

test('link code expiry and countdown handle timestamp values and exact expiration', () => {
  const expiresAt = new Date('2026-12-03T18:10:00.000Z');
  assert.deepEqual(linkCodeCountdown(expiresAt, Date.parse('2026-12-03T18:05:00.000Z')), {
    expired: false,
    secondsRemaining: 300,
  });
  assert.equal(linkCodeCountdown(expiresAt, expiresAt.getTime()).expired, true);
  assert.equal(linkCodeCountdown('invalid', expiresAt.getTime()).expired, true);
  assert.equal(formatBotCountdown(300), '05:00');
  assert.match(formatBotCountdown(9, 'ar'), /٠٠:٠٩/);
});

test('send box state blocks pending, working, and confirmation requests only', () => {
  assert.equal(botSendState([], true), 'sending');
  for (const status of ['pending', 'working', 'needs-confirm']) {
    assert.equal(botSendState([{ status }]), 'blocked');
  }
  for (const status of ['done', 'error', 'unknown']) {
    assert.equal(botSendState([{ status }]), 'ready');
  }
  assert.equal(botSendState([]), 'ready');
});

test('inbox statuses map to localized sending, done, confirmation, and error labels', () => {
  assert.equal(botInboxStatusKey('pending'), 'admin.botChatPage.statusSending');
  assert.equal(botInboxStatusKey('working'), 'admin.botChatPage.statusSending');
  assert.equal(botInboxStatusKey('done'), 'admin.botChatPage.statusDone');
  assert.equal(botInboxStatusKey('needs-confirm'), 'admin.botChatPage.statusNeedsConfirm');
  assert.equal(botInboxStatusKey('error'), 'admin.botChatPage.statusError');
});

test('conversation turns render oldest first without mutating stored order', () => {
  const newest = { t: 'newest', at: '2026-12-03T10:02:00.000Z' };
  const oldest = { t: 'oldest', at: '2026-12-03T10:01:00.000Z' };
  const input = [newest, oldest];

  assert.deepEqual(sortBotTurns(input), [oldest, newest]);
  assert.deepEqual(input, [newest, oldest]);
});
