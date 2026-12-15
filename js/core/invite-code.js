/**
 * ROLLA DESSERTS — a customer's invite code.
 *
 * Derived from the account id, so it is the same code every time they look and
 * needs nothing stored. No code is invented: an account without an id has none.
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function inviteCodeFor(uid, prefix = 'ROLLA') {
  const id = String(uid == null ? '' : uid).replace(/[^A-Za-z0-9]/g, '');
  if (id.length < 6) return '';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    const char = id.charCodeAt(i);
    code += ALPHABET[char % ALPHABET.length];
  }
  return `${prefix}-${code}`;
}

/** What the customer pastes to a friend: the code and where to use it. */
export function inviteMessage(code, link, lang = 'ar') {
  if (!code) return '';
  const where = String(link || '').trim();
  return lang === 'ar'
    ? `اطلب من رولا ديزرتس واكتب الكود ${code}${where ? ` — ${where}` : ''}`
    : `Order from ROLLA DESSERTS and use the code ${code}${where ? ` - ${where}` : ''}`;
}
