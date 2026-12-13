import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';
import { normalizeStoreSettings } from './settings-utils.js';
import { couponStoreFromSettings } from '../core/coupons.js';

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
