/**
 * ROLLA DESSERTS — sign-in page.
 */

import { initI18n, t, getLang, safeNext } from '../store/i18n.js';
import {
  signInWithUsername,
  authErrorKey,
  isValidUsername,
  watchAuth,
} from '../store/auth.js';

initI18n();

const form = document.getElementById('signInForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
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
  label.textContent = busy ? t('common.loading') : t('auth.signInButton');
}

// Already signed in? Skip the form.
watchAuth((user) => {
  if (user) {
    window.location.replace(safeNext('account.html'));
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username || !password) {
    showError(t('auth.invalidCredentials'));
    return;
  }
  if (!isValidUsername(username)) {
    showError(t('auth.invalidUsername'));
    return;
  }

  setBusy(true);
  try {
    await signInWithUsername(username, password);
    window.location.href = safeNext('account.html');
  } catch (error) {
    showError(t(authErrorKey(error && error.code), getLang()));
    setBusy(false);
  }
});

[usernameInput, passwordInput].forEach((input) => {
  input.addEventListener('input', clearError);
});