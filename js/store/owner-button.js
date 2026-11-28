/**
 * ROLLA DESSERTS — owner-only floating edit button.
 *
 * The button stays hidden (HTML `hidden`) unless Firebase Auth reports a signed
 * in user who passes the trusted owner check. No role is read from the browser.
 */

import { watchAuth, isOwner } from './auth.js';

const button = document.getElementById('ownerEditButton');

if (button) {
  watchAuth(async (user) => {
    if (!user) {
      button.hidden = true;
      return;
    }
    try {
      const owner = await isOwner(user);
      button.hidden = !owner;
    } catch {
      button.hidden = true;
    }
  });
}