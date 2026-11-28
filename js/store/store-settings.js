import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';
import { normalizeStoreSettings } from './settings-utils.js';

export async function loadStoreSettings() {
  try {
    const snapshot = await getDoc(doc(db, 'storeSettings', 'site'));
    if (!snapshot.exists()) return normalizeStoreSettings();
    return normalizeStoreSettings(snapshot.data()?.settings);
  } catch {
    return normalizeStoreSettings();
  }
}
