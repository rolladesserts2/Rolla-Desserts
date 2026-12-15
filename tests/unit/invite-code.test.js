import assert from 'node:assert/strict';
import test from 'node:test';

import { inviteCodeFor, inviteMessage } from '../../js/core/invite-code.js';

test('the same account always gets the same code', () => {
  const a = inviteCodeFor('abc123XYZ789');
  const b = inviteCodeFor('abc123XYZ789');
  assert.equal(a, b);
  assert.match(a, /^ROLLA-[A-Z0-9]{6}$/);
});

test('two different accounts do not share a code', () => {
  assert.notEqual(inviteCodeFor('abc123XYZ789'), inviteCodeFor('zzz999QQQ111'));
});

test('an account with no usable id gets no code rather than an invented one', () => {
  assert.equal(inviteCodeFor(''), '');
  assert.equal(inviteCodeFor(null), '');
  assert.equal(inviteCodeFor('ab'), '');
});

test('the message carries the code, in both languages', () => {
  assert.ok(inviteMessage('ROLLA-ABC123', '', 'ar').includes('ROLLA-ABC123'));
  assert.ok(inviteMessage('ROLLA-ABC123', 'rolladesserts2.github.io', 'en').includes('ROLLA-ABC123'));
  assert.equal(inviteMessage('', '', 'ar'), '');
});
