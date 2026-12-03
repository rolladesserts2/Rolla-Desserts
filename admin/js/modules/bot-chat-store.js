import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';

const inboxRef = collection(db, 'botInbox');

export const botChatStore = Object.freeze({
  watchConversation(uid, onData, onError) {
    return onSnapshot(
      doc(db, 'botConversations', uid),
      (snapshot) => onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null),
      onError,
    );
  },

  watchInbox(uid, onData, onError) {
    return onSnapshot(
      query(inboxRef, where('adminUid', '==', uid), orderBy('createdAt', 'desc'), limit(20)),
      (snapshot) => onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))),
      onError,
    );
  },

  getLinkCode(code) {
    return getDoc(doc(db, 'botLinkCodes', code)).then((snapshot) => (
      snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
    ));
  },

  watchLinkCode(code, onData, onError) {
    return onSnapshot(
      doc(db, 'botLinkCodes', code),
      (snapshot) => onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null),
      onError,
    );
  },

  async createLinkCode({ code, adminUid, expiresAt }) {
    await setDoc(doc(db, 'botLinkCodes', code), {
      adminUid,
      used: false,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(expiresAt),
    });
  },

  createInboxMessage({ adminUid, text }) {
    return addDoc(inboxRef, {
      adminUid,
      text,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  },

  setDecision(id, decision) {
    return updateDoc(doc(db, 'botInbox', id), { decision });
  },
});
