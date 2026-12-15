import { doc, getDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';
import { normalizeStoreSettings } from './settings-utils.js';
import { couponStoreFromSettings } from '../core/coupons.js';
import { normalizeBestsellers } from '../core/bestsellers.js';

export async function loadStoreSettings() {
  try {
    const snapshot = await getDoc(doc(db, 'storeSettings', 'site'));
    if (!snapshot.exists()) return normalizeStoreSettings();
    return normalizeStoreSettings(snapshot.data()?.settings);
  } catch {
    return normalizeStoreSettings();
  }
}

/**
 * Coupons live at the root of the same document, next to the settings map:
 * only fingerprints, the salt and the rounds. They are read on their own so the
 * settings normaliser does not have to know about them.
 */
export async function loadCouponSettings() {
  try {
    const snapshot = await getDoc(doc(db, 'storeSettings', 'site'));
    return couponStoreFromSettings(snapshot.exists() ? snapshot.data() : null);
  } catch {
    return couponStoreFromSettings(null);
  }
}

/** The cache version the dashboard publishes when the owner clears the site cache. */
export async function loadSiteCacheVersion() {
  try {
    const snapshot = await getDoc(doc(db, 'storeSettings', 'site'));
    return Number(snapshot.exists() ? snapshot.data()?.cacheVersion : 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * The cache version as a live value. The dashboard writes a new number when the
 * owner clears the site cache, and every open page hears about it straight away
 * instead of waiting for its next load. Returns the unsubscribe function.
 */
export function watchSiteCacheVersion(onVersion) {
  if (typeof onVersion !== 'function') return () => {};
  try {
    return onSnapshot(
      doc(db, 'storeSettings', 'site'),
      (snapshot) => {
        const version = Number(snapshot.exists() ? snapshot.data()?.cacheVersion : 0) || 0;
        try {
          onVersion(version);
        } catch {
          /* a failing handler must never take the listener down */
        }
      },
      () => {},
    );
  } catch {
    return () => {};
  }
}

/** The published bestsellers summary, written by the dashboard. */
export async function loadBestsellers() {
  try {
    const snapshot = await getDoc(doc(db, 'storeSettings', 'site'));
    return snapshot.exists() ? normalizeBestsellers(snapshot.data()?.bestsellers) : [];
  } catch {
    return [];
  }
}
