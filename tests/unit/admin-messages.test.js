import assert from 'node:assert/strict';
import test from 'node:test';

import { filterMessages, isUnreadMessage } from '../../admin/js/modules/messages-utils.js';

const messages = [
  { id: 'new', isRead: false },
  { id: 'legacy' },
  { id: 'read', isRead: true },
];

test('messages without a read flag remain unread for legacy compatibility', () => {
  assert.equal(isUnreadMessage(messages[1]), true);
  assert.deepEqual(filterMessages(messages, 'unread').map((message) => message.id), ['new', 'legacy']);
});

test('the all-messages filter returns a copy without changing the source order', () => {
  const all = filterMessages(messages);
  assert.deepEqual(all.map((message) => message.id), ['new', 'legacy', 'read']);
  assert.notEqual(all, messages);
});
