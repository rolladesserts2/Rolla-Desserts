/**
 * ROLLA DESSERTS — Firebase Authentication module.
 *
 * Handles sign-in, sign-up, sign-out, password reset, and session persistence
 * using Firebase Authentication (email/password).
 *
 * All functions return promises and throw errors with user-friendly messages
 * in the active locale.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  onAuthStateChanged,
  updateProfile,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';

import { auth } from '../config/firebase.js';
import { t } from './i18n.js';

/**
 * Authentication error messages keyed by Firebase error code.
 * Messages are provided in both Arabic (default) and English.
 */
const AUTH_ERRORS = {
  'auth/user-not-found': {
    ar: 'لا يوجد مستخدم مسجل بهذا البريد الإلكتروني.',
    en: 'No user found with this email address.',
  },
  'auth/wrong-password': {
    ar: 'كلمة المرور غير صحيحة.',
    en: 'Incorrect password.',
  },
  'auth/email-already-in-use': {
    ar: 'البريد الإلكتروني مسجل مسبقًا.',
    en: 'This email is already registered.',
  },
  'auth/weak-password': {
    ar: 'كلمة المرور ضعيفة جدًا. يرجى استخدام كلمة مرور أقوى.',
    en: 'Password is too weak. Please use a stronger password.',
  },
  'auth/invalid-email': {
    ar: 'البريد الإلكتروني غير صالح.',
    en: 'Invalid email address.',
  },
  'auth/too-many-requests': {
    ar: 'محاولات كثيرة جدًا. يرجى المحاولة لاحقًا.',
    en: 'Too many attempts. Please try again later.',
  },
  'auth/network-request-failed': {
    ar: 'فشل الاتصال بالشبكة. يرجى التحقق من اتصالك بالإنترنت.',
    en: 'Network error. Please check your internet connection.',
  },
  'auth/invalid-credential': {
    ar: 'بيانات الاعتماد غير صالحة.',
    en: 'Invalid credentials.',
  },
  'auth/operation-not-allowed': {
    ar: 'هذه العملية غير مفعلة.',
    en: 'This operation is not allowed.',
  },
  'auth/user-disabled': {
    ar: 'تم تعطيل هذا الحساب.',
    en: 'This account has been disabled.',
  },
  'auth/missing-email': {
    ar: 'البريد الإلكتروني مطلوب.',
    en: 'Email is required.',
  },
  'auth/missing-password': {
    ar: 'كلمة المرور مطلوبة.',
    en: 'Password is required.',
  },
};

/**
 * Get a localized error message for a Firebase auth error code.
 */
export function getAuthErrorMessage(errorCode, locale = 'ar') {
  const error = AUTH_ERRORS[errorCode];
  if (error) {
    return locale === 'en' ? error.en : error.ar;
  }
  return locale === 'en'
    ? 'An unexpected error occurred. Please try again.'
    : 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';
}

/**
 * Sign up a new user with email and password.
 * @param {string} email
 * @param {string} password
 * @param {string} displayName
 * @returns {Promise<import('firebase/auth').UserCredential>}
 */
export async function signUp(email, password, displayName = '') {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName && credential.user) {
    await updateProfile(credential.user, { displayName });
  }
  return credential;
}

/**
 * Sign in a user with email and password.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').UserCredential>}
 */
export async function signIn(email, password) {
  return await signInWithEmailAndPassword(auth, email, password);
}

/**
 * Sign out the current user.
 * @returns {Promise<void>}
 */
export async function signOut() {
  await firebaseSignOut(auth);
}

/**
 * Send a password reset email.
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email);
}

/**
 * Confirm a password reset with oobCode and new password.
 * @param {string} oobCode
 * @param {string} newPassword
 * @returns {Promise<void>}
 */
export async function resetPassword(oobCode, newPassword) {
  await confirmPasswordReset(auth, oobCode, newPassword);
}

/**
 * Listen to authentication state changes.
 * @param {function} callback - Called with the user object or null.
 * @returns {function} Unsubscribe function.
 */
export function onAuthStateChange(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Get the current authenticated user.
 * @returns {import('firebase/auth').User|null}
 */
export function getCurrentUser() {
  return auth.currentUser;
}