/**
 * ROLLA DESSERTS — the sign-in gate.
 *
 * Ahmed's rule: a signed-out visitor can browse the menu, open a dish and read
 * the cart, but cannot act. Saving a dish, rating it, commenting, posting a
 * photo, adding to the cart and messaging the manager all need an account.
 * WhatsApp stays open to everyone, because that is how a guest asks about a
 * dish.
 *
 * This module is only the decision and the words. The UI module paints them.
 */

export const SIGN_IN_HREF = 'account.html';

/** Where a guest is sent: the account page holds both sign-in and sign-up. */
export function signInHref() {
  return SIGN_IN_HREF;
}

/** The words for the notice, in the language of the page. */
export function gateCopy(lang) {
  if (String(lang || '').toLowerCase().startsWith('ar')) {
    return { message: 'سجل دخول الأول', action: 'ادخل أو اعمل حساب' };
  }
  return { message: 'Sign in first', action: 'Sign in or create an account' };
}

/** True when the action must be refused. An account is the only pass. */
export function signInRequired({ signedIn } = {}) {
  return !signedIn;
}
