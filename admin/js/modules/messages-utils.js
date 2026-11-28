export function isUnreadMessage(message) {
  return message?.isRead !== true;
}

export function filterMessages(messages, filter = 'all') {
  return filter === 'unread' ? messages.filter(isUnreadMessage) : [...messages];
}
