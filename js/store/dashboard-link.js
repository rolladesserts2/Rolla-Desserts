/**
 * Show admin navigation only after verifying the signed-in user's owner role.
 * The dashboard has its own server-enforced access guard; this is navigation
 * visibility, not an authorization boundary.
 */

import { isOwnerAccount, watchAuth } from './auth.js';

const links = Array.from(document.querySelectorAll('[data-owner-dashboard]'));
let authCheck = 0;

if (links.length) {
  watchAuth(async (user) => {
    const check = ++authCheck;
    let owner = false;
    if (user) {
      try {
        owner = await isOwnerAccount(user);
      } catch {
        owner = false;
      }
    }

    if (check !== authCheck) return;
    for (const link of links) {
      if (owner) {
        link.hidden = false;
      } else {
        link.remove();
      }
    }
  });
}
