/**
 * ROLLA DESSERTS — customer authentication and order helpers.
 *
 * Username authentication is implemented without a username→email lookup:
 * the username is normalised and turned into a deterministic, internal Firebase
 * Auth identifier. The synthetic address is never shown to customers and is
 * not a mailbox. Firebase Auth enforces uniqueness of that identifier, so no
 * client-side directory of usernames or emails is required.
 *
 * Passwords are only ever sent to Firebase Auth. They are never written to
 * Firestore or localStorage.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { auth, db } from './firebase.js';

const USERNAME_DOMAIN = 'users.rolla-desserts.app';
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,23}$/;

export function normalizeUsername(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

export function isValidUsername(value) {
  return USERNAME_PATTERN.test(normalizeUsername(value));
}

/**
 * Deterministic internal Auth identifier. This is deliberately not a lookup:
 * the same username always maps to the same identifier, and Firebase Auth is
 * responsible for rejecting duplicates.
 */
export function usernameToEmail(username) {
  return `${normalizeUsername(username)}@${USERNAME_DOMAIN}`;
}

export function authErrorKey(code) {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'auth.usernameTaken';
    case 'auth/weak-password':
      return 'auth.weakPassword';
    case 'auth/too-many-requests':
      return 'auth.tooMany';
    case 'auth/network-request-failed':
      return 'common.network';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-email':
      return 'auth.invalidCredentials';
    case 'permission-denied':
      return 'common.permission';
    default:
      return 'auth.genericError';
  }
}

export async function signUpWithUsername({ username, password, fullName, phone }) {
  if (!isValidUsername(username)) {
    const error = new Error('invalid-username');
    error.code = 'auth/invalid-username';
    throw error;
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    usernameToEmail(username),
    password,
  );

  const user = credential.user;
  const displayName = String(fullName || '').trim();
  if (displayName) {
    try {
      await updateProfile(user, { displayName });
    } catch {
      /* the Firestore profile still carries the name */
    }
  }

  try {
    await setDoc(doc(db, 'users', user.uid), {
      username: normalizeUsername(username),
      fullName: displayName,
      phone: String(phone || '').trim(),
      address: '',
      landmark: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // The Auth account exists, so keep the user signed in and surface a clear
    // warning instead of pretending the profile was saved.
    error.profileWriteFailed = true;
    throw error;
  }

  return user;
}

export async function signInWithUsername(username, password) {
  return signInWithEmailAndPassword(auth, usernameToEmail(username), password);
}

export async function signOutUser() {
  await firebaseSignOut(auth);
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function currentUser() {
  return auth.currentUser;
}

export async function getUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveUserProfile(uid, data) {
  if (!uid) throw new Error('missing-uid');
  await setDoc(
    doc(db, 'users', uid),
    {
      fullName: String(data.fullName || '').trim(),
      phone: String(data.phone || '').trim(),
      address: String(data.address || '').trim(),
      landmark: String(data.landmark || '').trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/**
 * Owner access is never read from localStorage or a browser-supplied role.
 * A Firebase custom claim is preferred; otherwise a trusted adminUsers
 * document is read. Firestore rules must make adminUsers writable only by
 * trusted administrators (see docs/firebase-setup.md).
 */
export async function isOwner(user = auth.currentUser) {
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult();
    if (token.claims && (token.claims.owner === true || token.claims.admin === true)) {
      return true;
    }
  } catch {
    /* fall through to the adminUsers document */
  }

  try {
    const snap = await getDoc(doc(db, 'adminUsers', user.uid));
    if (!snap.exists()) return false;
    const data = snap.data() || {};
    return data.active !== false && (data.role === 'owner' || data.role === 'admin');
  } catch {
    return false;
  }
}

export async function isOwnerAccount(user = auth.currentUser) {
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult();
    if (token.claims?.owner === true) return true;
  } catch {
    /* Check the trusted adminUsers document if token claims are unavailable. */
  }

  try {
    const snap = await getDoc(doc(db, 'adminUsers', user.uid));
    if (!snap.exists()) return false;
    const data = snap.data() || {};
    return data.active !== false && data.role === 'owner';
  } catch {
    return false;
  }
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortOrders(orders) {
  return [...orders].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function getUserOrders(uid) {
  if (!uid) return [];
  const snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', uid)));
  return sortOrders(snap.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
}

export async function getAllOrders() {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc')));
    return snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
  } catch {
    // A single-field orderBy normally needs no composite index. If the project
    // has not created it yet, fall back to an unordered read and sort locally.
    const snap = await getDocs(collection(db, 'orders'));
    return sortOrders(snap.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
  }
}

export async function updateOrderStatus(orderId, status, updatedBy) {
  await updateDoc(doc(db, 'orders', orderId), {
    status,
    updatedBy: updatedBy || null,
    updatedAt: serverTimestamp(),
  });
}

export function formatOrderDate(value, lang) {
  const millis = toMillis(value);
  if (!millis) return '—';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(millis));
  } catch {
    return new Date(millis).toLocaleString();
  }
}

export function orderTotal(order) {
  if (Number.isFinite(order.total)) return order.total;
  if (Number.isFinite(order.subtotal)) return order.subtotal;
  const items = Array.isArray(order.items) ? order.items : [];
  return items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
}
