/**
 * ROLLA DESSERTS — create-account page (username + password).
 */

import { initI18n, t, getLang, safeNext } from '../store/i18n.js';
import {
  signUpWithUsername,
  authErrorKey,
  isValidUsername,
  currentUser,
  saveUserProfile,
  getUserProfile,
} from '../store/auth.js';

const PENDING_PROFILE_KEY = 'rollaPendingProfile';

initI18n();

const form = document.getElementById('signUpForm');
const usernameInput = document.getElementById('username');
const fullNameInput = document.getElementById('fullName');
const phoneInput = document.getElementById('phone');
const passwordInput = document.getElementById('password');
const confirmInput = document.getElementById('confirmPassword');
const submitBtn = document.getElementById('submitBtn');
const errorEl = document.getElementById('formError');
const label = submitBtn.querySelector('[data-i18n]') || submitBtn;

function showError(message) {
  errorEl.textContent = message;
  errorEl.classList.add('is-visible');
}

function clearError() {
  errorEl.textContent = '';
  errorEl.classList.remove('is-visible');
}

function setBusy(busy) {
  submitBtn.disabled = busy;
  label.textContent = busy ? t('common.loading') : t('auth.createButton');
}

/* Write the profile and read it back until the document shows the username,
   so a slow first connection cannot leave a half-written account behind. */
async function confirmProfileSaved(uid, details, { attempts = 12, gap = 900 } = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await saveUserProfile(uid, details);
      const saved = await getUserProfile(uid);
      if (saved && saved.username) return true;
    } catch (error) {
      console.error('The profile write was refused, retrying', error);
    }
    await new Promise((resolve) => setTimeout(resolve, gap));
  }
  return false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const username = usernameInput.value.trim();
  const fullName = fullNameInput.value.trim();
  const phone = phoneInput.value.trim();
  const password = passwordInput.value;
  const confirm = confirmInput.value;

  if (!username || !fullName || !phone || !password) {
    showError(t('common.required'));
    return;
  }
  if (!isValidUsername(username)) {
    showError(t('auth.invalidUsername'));
    return;
  }
  if (password.length < 6) {
    showError(t('auth.invalidPassword'));
    return;
  }
  if (password !== confirm) {
    showError(t('auth.passwordMismatch'));
    return;
  }

  setBusy(true);
  try {
    await signUpWithUsername({ username, password, fullName, phone });
    /* Do not leave the page until the profile document really carries the
       details. Firestore can be unreachable for the first seconds of a new
       session, and navigating away cancels the write in flight. */
    const created = currentUser();
    const pending = { username, fullName, phone };
    try {
      sessionStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(pending));
    } catch {
      /* the retry below is the primary path */
    }
    if (created) {
      setBusy(true);
      const saved = await confirmProfileSaved(created.uid, pending);
      if (saved) {
        try {
          sessionStorage.removeItem(PENDING_PROFILE_KEY);
        } catch {
          /* nothing to clear */
        }
      } else {
        /* Hand it to the account page, which keeps trying after the move. */
        console.error('The profile was not confirmed before leaving the sign-up page');
      }
    }
    window.location.href = safeNext('account.html');
  } catch (error) {
    if (error && error.code === 'auth/invalid-username') {
      showError(t('auth.invalidUsername', getLang()));
    } else if (error && error.profileWriteFailed) {
      // Auth succeeded but the profile document could not be written. Keep the
      // session and tell the customer plainly instead of faking success.
      showError(t('auth.profileWarning', getLang()));
      setBusy(false);
    } else {
      showError(t(authErrorKey(error && error.code), getLang()));
      setBusy(false);
    }
  }
});

[usernameInput, fullNameInput, phoneInput, passwordInput, confirmInput].forEach((input) => {
  input.addEventListener('input', clearError);
});