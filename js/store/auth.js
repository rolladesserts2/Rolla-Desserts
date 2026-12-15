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
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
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
  deleteDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { auth, db } from './firebase.js';
import { hasOwnerAccessClaim } from '../core/admin-access.js';
import { normalizeUserProfile, userProfileWriteData } from '../core/user-profile.js';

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

  clearProfileDeleted();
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

  /* Firestore can refuse the write for a moment after the account is created,
     until the new user's token reaches it. Wait for the token, and give the
     write one more try, so a fresh account is never left without a profile. */
  try {
    await user.getIdToken(true);
  } catch {
    /* not fatal: the write below reports its own failure */
  }
  try {
    try {
      await setDoc(doc(db, 'users', user.uid), signUpProfile(user, {
        username: normalizeUsername(username),
        email: String(user.email || '').trim().toLowerCase(),
        fullName: displayName,
        phone: String(phone || '').trim(),
      }));
    } catch (firstError) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await user.getIdToken(true).catch(() => {});
      await setDoc(doc(db, 'users', user.uid), signUpProfile(user, {
        username: normalizeUsername(username),
        email: String(user.email || '').trim().toLowerCase(),
        fullName: displayName,
        phone: String(phone || '').trim(),
      }));
    }
  } catch (error) {
    error.profileWriteFailed = true;
    throw error;
  }

  return user;
}

function signUpProfile(user, values) {
  return {
    username: values.username,
    email: values.email,
    fullName: values.fullName,
    phone: values.phone,
    address: '',
    landmark: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function signInWithUsername(username, password) {
  clearProfileDeleted();
  return signInWithEmailAndPassword(auth, usernameToEmail(username), password);
}

export async function signOutUser() {
  await firebaseSignOut(auth);
}

/* Set right after a customer deletes their profile, so the sign-out that
   follows does not quietly write a fresh two-field document back and leave the
   person listed in Customers. */
const DELETED_PROFILE_KEY = 'rollaDeletedProfileUid';

function markProfileDeleted(uid) {
  try {
    localStorage.setItem(DELETED_PROFILE_KEY, String(uid || ''));
  } catch {
    /* storage unavailable: the delete still happened */
  }
}

function clearProfileDeleted() {
  try {
    localStorage.removeItem(DELETED_PROFILE_KEY);
  } catch {
    /* nothing to clear */
  }
}

function profileWasDeleted(uid) {
  try {
    return localStorage.getItem(DELETED_PROFILE_KEY) === String(uid || '');
  } catch {
    return false;
  }
}

export function watchAuth(callback) {
  /* Kept as a safety net while the sign-up write is not landing: a customer
     with no profile at all disappears from Customers, which is worse than a
     thin one. The trade-off is that it can re-create the profile of an account
     that was just deleted, so it must go once sign-up is proven. */
  return onAuthStateChanged(auth, (user) => {
    if (user?.email && profileWasDeleted(user.uid)) {
      callback(user);
      return;
    }
    if (user?.email) {
      const profileRef = doc(db, 'users', user.uid);
      getDoc(profileRef)
        .then((profile) => {
          if (profile.exists() && profile.data()?.email) return;
          return setDoc(
            profileRef,
            {
              email: String(user.email).trim().toLowerCase(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        })
        .catch((error) => {
          console.warn('Could not save the signed-in email to the user profile.', error);
        });
    }
    callback(user);
  });
}

export function currentUser() {
  return auth.currentUser;
}

export async function getUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...normalizeUserProfile(snap.data()) } : null;
}

/**
 * Deleting a sign-in account needs a fresh login. This re-proves the password
 * and then removes the account itself, so "delete my account" can mean it.
 */
export async function reauthenticateWithPassword(password) {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('no-user');
  const credential = EmailAuthProvider.credential(user.email, String(password || ''));
  await reauthenticateWithCredential(user, credential);
  await deleteUser(user);
}

/** Removes the sign-in account when the session is still fresh enough. */
export async function deleteAuthUser() {
  const user = auth.currentUser;
  if (!user) throw new Error('no-user');
  await deleteUser(user);
}

/** Removes the customer's own profile document. Orders keep their own copy. */
export async function deleteUserProfile(uid) {
  if (!uid) throw new Error('missing-uid');
  markProfileDeleted(uid);
  await deleteDoc(doc(db, 'users', uid));
}

export async function saveUserProfile(uid, data) {
  if (!uid) throw new Error('missing-uid');
  await setDoc(
    doc(db, 'users', uid),
    {
      ...userProfileWriteData(data),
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
export async function getAdminAccess(user = auth.currentUser) {
  if (!user) return null;
  const tokenResult = typeof user.getIdTokenResult === 'function'
    ? await user.getIdTokenResult()
    : null;
  if (hasOwnerAccessClaim(tokenResult?.claims)) {
    return {
      role: 'owner',
      active: true,
      permissions: {},
    };
  }
  const snap = await getDoc(doc(db, 'adminUsers', user.uid));
  if (!snap.exists()) return null;
  const data = snap.data() || {};
  if (data.active !== true || !['owner', 'admin'].includes(data.role)) return null;
  return {
    role: data.role,
    active: true,
    permissions: data.permissions || {},
  };
}

export async function isOwner(user = auth.currentUser) {
  try {
    return Boolean(await getAdminAccess(user));
  } catch {
    return false;
  }
}

export async function isOwnerAccount(user = auth.currentUser) {
  try {
    const access = await getAdminAccess(user);
    return access?.role === 'owner';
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
