/**
 * ROLLA DESSERTS — showing the sign-in gate.
 *
 * `askSignIn` is the one call a surface makes before it writes anything. It
 * returns true for a customer with an account. For a guest it paints the notice
 * where they pressed, with the link to the account page, and returns false, so
 * the caller does nothing: no Firestore write, and nothing kept on the device
 * as a substitute.
 */

import { gateCopy, signInHref } from '../core/sign-in-gate.js';

const NOTICE_ATTR = 'data-signin-gate';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageLang(root) {
  return String(root?.documentElement?.lang || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

/**
 * Paint the notice inside `host` (or replace the one already there, so pressing
 * twice does not stack messages). Returns the element, or null without a host.
 */
export function gateNotice(host, { root = typeof document !== 'undefined' ? document : null } = {}) {
  if (!host || !root) return null;
  let notice = host.querySelector ? host.querySelector(`[${NOTICE_ATTR}]`) : null;
  if (!notice) {
    notice = root.createElement('p');
    notice.className = 'signin-gate';
    notice.setAttribute(NOTICE_ATTR, '');
    notice.setAttribute('role', 'alert');
    host.appendChild(notice);
  }
  const copy = gateCopy(pageLang(root));
  notice.innerHTML =
    `${escapeHtml(copy.message)} ` +
    `<a class="signin-gate__link" href="${signInHref()}">${escapeHtml(copy.action)}</a>`;
  notice.hidden = false;
  return notice;
}

/** True when the customer has an account; false after painting the notice. */
export async function askSignIn({ host, root = typeof document !== 'undefined' ? document : null } = {}) {
  const auth = await import('../store/auth.js').catch(() => null);
  const signedIn = Boolean(auth && typeof auth.currentUser === 'function' && auth.currentUser());
  if (signedIn) return true;
  gateNotice(host, { root });
  return false;
}
