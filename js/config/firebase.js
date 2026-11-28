/**
 * ROLLA DESSERTS — Firebase configuration.
 *
 * Firebase project: rolla-desserts
 * Web App ID: 1:674419321681:web:ea1658978e2850dda7c170
 *
 * The values below are derived from the Firebase Console project settings.
 * apiKey must be obtained from the Firebase Console (Project Settings > General).
 * This key is safe to include in client-side code — it is not a secret.
 *
 * NOTE: apiKey is not yet populated. Obtain it from the Firebase Console and
 * insert it here before the Firebase SDK will initialize successfully.
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCveMlD7cnaPKEerPV8nO7o8e304p_CRZI',
  authDomain: 'rolla-desserts.firebaseapp.com',
  databaseURL: 'https://rolla-desserts-default-rtdb.firebaseio.com',
  projectId: 'rolla-desserts',
  storageBucket: 'rolla-desserts.firebasestorage.app',
  messagingSenderId: '674419321681',
  appId: '1:674419321681:web:ea1658978e2850dda7c170',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export { firebaseConfig };