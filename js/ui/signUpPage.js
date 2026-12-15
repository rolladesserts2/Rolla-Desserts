/**
 * ROLLA DESSERTS — create-account page (username + password).
 */

import { initI18n, t, getLang, safeNext } from '../store/i18n.js';
import {
  signUpWithUsername,
  authErrorKey,
  isValidUsername,
  watchAuth,
  currentUser,
  saveUserProfile,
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

watchAuth((user) => {
  if (user) window.location.replace(safeNext('account.html'));
});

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
    /* Belt and braces: if anything raced the profile write and left it thin,
       this merges the name, username and phone back in before we move on. */
    const created = currentUser();
    if (created) {
      try {
        await saveUserProfile(created.uid, { username, fullName, phone });
        sessionStorage.removeItem(PENDING_PROFILE_KEY);
      } catch (profileError) {
        /* A brand new session can be refused for a moment. Hand the details to
           the account page, which retries them once the session is settled. */
        console.error('The profile details could not be completed after sign-up', profileError);
        try {
          sessionStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify({ username, fullName, phone }));
        } catch {
          /* nothing else to do */
        }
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