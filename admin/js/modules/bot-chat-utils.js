export const BOT_LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const BOT_LINK_CODE_LENGTH = 8;
export const BOT_LINK_CODE_TTL_MS = 10 * 60 * 1000;

const SEND_BLOCKING_STATUSES = new Set(['pending', 'working', 'needs-confirm']);

export function generateBotLinkCode(cryptoApi = globalThis.crypto) {
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('secure-random-unavailable');
  }
  const bytes = new Uint8Array(BOT_LINK_CODE_LENGTH);
  cryptoApi.getRandomValues(bytes);
  return Array.from(bytes, (byte) => BOT_LINK_CODE_ALPHABET[byte % BOT_LINK_CODE_ALPHABET.length]).join('');
}

export function linkCodeCountdown(expiresAt, now = Date.now()) {
  const expiry = timestampMillis(expiresAt);
  const secondsRemaining = expiry > 0
    ? Math.max(0, Math.ceil((expiry - now) / 1000))
    : 0;
  return {
    expired: secondsRemaining === 0,
    secondsRemaining,
  };
}

export function formatBotCountdown(secondsRemaining, locale = 'en') {
  const safeSeconds = Math.max(0, Math.floor(Number(secondsRemaining) || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  const numberLocale = locale === 'ar' ? 'ar-EG' : 'en';
  const formatter = new Intl.NumberFormat(numberLocale, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${formatter.format(minutes)}:${formatter.format(seconds)}`;
}

export function botSendState(inbox = [], submitting = false) {
  if (submitting) return 'sending';
  return inbox.some((entry) => SEND_BLOCKING_STATUSES.has(String(entry?.status || '')))
    ? 'blocked'
    : 'ready';
}

export function botInboxStatusKey(status) {
  switch (String(status || '')) {
    case 'pending':
    case 'working':
      return 'admin.botChatPage.statusSending';
    case 'done':
      return 'admin.botChatPage.statusDone';
    case 'needs-confirm':
      return 'admin.botChatPage.statusNeedsConfirm';
    case 'error':
      return 'admin.botChatPage.statusError';
    default:
      return 'admin.botChatPage.statusUnknown';
  }
}

export function sortBotTurns(turns = []) {
  return [...turns].sort((a, b) => {
    const timeA = Date.parse(a?.at || '');
    const timeB = Date.parse(b?.at || '');
    return (Number.isFinite(timeA) ? timeA : Number.POSITIVE_INFINITY)
      - (Number.isFinite(timeB) ? timeB : Number.POSITIVE_INFINITY);
  });
}

export function isBotLinkCode(value) {
  return typeof value === 'string'
    && value.length === BOT_LINK_CODE_LENGTH
    && [...value].every((character) => BOT_LINK_CODE_ALPHABET.includes(character));
}

function timestampMillis(value) {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}
