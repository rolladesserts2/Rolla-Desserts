/**
 * ROLLA DESSERTS — admin authentication guard.
 *
 * Access is decided only by the trusted adminUsers/{uid} document check in
 * js/store/auth.js. Browser-supplied state is never trusted.
 * No role is ever read from localStorage or from browser-supplied state.
 */

import {
  currentUser,
  getAdminAccess,
  signInWithUsername,
  signOutUser,
  watchAuth,
} from '../../js/store/auth.js';
import { t } from './i18n-admin.js';

/**
 * Start watching Firebase Auth.
 *
 * handlers:
 *   onChecking()          — an access check has started
 *   onAuthorized(user, access) — signed in and verified against adminUsers/{uid}
 *   onSignedOut()         — no Firebase user
 *   onDenied(user)        — signed in, but not an owner/admin
 *   onError(error)        — the check itself failed (for example rules)
 */
export function startAuthGuard(handlers = {}) {
  return watchAuth(async (user) => {
    if (!user) {
      handlers.onSignedOut?.();
      return;
    }

    handlers.onChecking?.();

    try {
      const access = await getAdminAccess(user);
      if (access) {
        handlers.onAuthorized?.(user, access);
      } else {
        handlers.onDenied?.(user);
      }
    } catch (error) {
      handlers.onError?.(error);
    }
  });
}

/** Re-run the trusted access check for the current user. */
export async function recheckAccess() {
  const user = currentUser();
  if (!user) return { status: 'signed-out', user: null };

  try {
    const access = await getAdminAccess(user);
    return { status: access ? 'authorized' : 'denied', user, access };
  } catch (error) {
    return { status: 'error', user, error };
  }
}

export async function signInAdmin(username, password) {
  return signInWithUsername(username, password);
}

export async function signOutAdmin() {
  return signOutUser();
}

/** Map Firebase Auth failures to admin-specific, translated messages. */
export function authErrorMessage(error) {
  switch (error && error.code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-email':
    case 'auth/invalid-username':
      return t('admin.invalidCredentials');
    case 'auth/too-many-requests':
      return t('admin.tooManyAttempts');
    case 'auth/network-request-failed':
      return t('admin.networkError');
    default:
      return t('admin.authGenericError');
  }
}

/** A readable identity for the signed-in account (never a password). */
export function identityOf(user) {
  if (!user) return '—';
  const email = String(user.email || '');
  const username = email.includes('@') ? email.split('@')[0] : email;
  return username || user.uid || '—';
}
