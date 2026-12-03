// Run only against the Firestore emulator:
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node --test tests/firestore/bot-chat.rules.test.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

const emulator = process.env.FIRESTORE_EMULATOR_HOST || '';
const [emulatorHost, emulatorPortText] = emulator.split(':');
const rules = readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8');
const testEnv = emulator
  ? await initializeTestEnvironment({
    projectId: 'demo-rolla-bot-chat',
    firestore: {
      rules,
      host: emulatorHost,
      port: Number(emulatorPortText || 8080),
    },
  })
  : null;

before(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

after(async () => {
  await testEnv?.cleanup();
});

async function seed(path, id, data) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), path, id), data);
  });
}

async function seedActiveAdmin(uid) {
  await seed('adminUsers', uid, { role: 'admin', active: true });
}

function firestoreFor(uid, claims = {}) {
  return testEnv.authenticatedContext(uid, claims).firestore();
}

function botInboxPayload(adminUid, overrides = {}) {
  return {
    adminUid,
    text: 'Show today’s orders',
    status: 'pending',
    createdAt: serverTimestamp(),
    ...overrides,
  };
}

function botLinkPayload(adminUid, expiresAt, overrides = {}) {
  return {
    adminUid,
    used: false,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expiresAt),
    ...overrides,
  };
}

test('active staff can create only their own valid bot inbox request', {
  skip: !testEnv && 'Firestore emulator not configured; set FIRESTORE_EMULATOR_HOST.',
}, async () => {
  await testEnv.clearFirestore();
  await seedActiveAdmin('staff-a');
  const db = firestoreFor('staff-a');
  await assertSucceeds(setDoc(doc(db, 'botInbox', 'valid'), botInboxPayload('staff-a')));
  await assertFails(setDoc(doc(db, 'botInbox', 'other-uid'), botInboxPayload('staff-b')));
  await assertFails(setDoc(doc(db, 'botInbox', 'wrong-status'), botInboxPayload('staff-a', { status: 'done' })));
  await assertFails(setDoc(doc(db, 'botInbox', 'extra-key'), botInboxPayload('staff-a', { extra: true })));
  await assertFails(setDoc(doc(db, 'botInbox', 'too-long'), botInboxPayload('staff-a', { text: 'x'.repeat(1001) })));

  const claimOwner = firestoreFor('claim-owner', { owner: true });
  await assertSucceeds(setDoc(doc(claimOwner, 'botInbox', 'claim-owner'), botInboxPayload('claim-owner')));
});

test('users cannot read other users’ bot inbox, conversation, or link code', {
  skip: !testEnv && 'Firestore emulator not configured; set FIRESTORE_EMULATOR_HOST.',
}, async () => {
  await testEnv.clearFirestore();
  await seed('botInbox', 'inbox-b', { adminUid: 'staff-b', text: 'private', status: 'done' });
  await seed('botConversations', 'staff-b', { turns: [] });
  await seed('botLinkCodes', 'ABCDEFG2', { adminUid: 'staff-b', used: false });

  const db = firestoreFor('staff-a');
  await assertFails(getDoc(doc(db, 'botInbox', 'inbox-b')));
  await assertFails(getDoc(doc(db, 'botConversations', 'staff-b')));
  await assertFails(getDoc(doc(db, 'botLinkCodes', 'ABCDEFG2')));
});

test('decision is limited to ok/no on the caller’s needs-confirm request; conversations are read-only', {
  skip: !testEnv && 'Firestore emulator not configured; set FIRESTORE_EMULATOR_HOST.',
}, async () => {
  await testEnv.clearFirestore();
  await seedActiveAdmin('staff-a');
  await seed('botInbox', 'confirm-a', { adminUid: 'staff-a', status: 'needs-confirm', text: 'Please confirm' });
  await seed('botInbox', 'pending-a', { adminUid: 'staff-a', status: 'pending', text: 'Pending' });
  await seed('botInbox', 'confirm-b', { adminUid: 'staff-b', status: 'needs-confirm', text: 'Other user' });
  await seed('botConversations', 'staff-a', { turns: [] });

  const db = firestoreFor('staff-a');
  await assertSucceeds(updateDoc(doc(db, 'botInbox', 'confirm-a'), { decision: 'ok' }));
  await assertFails(updateDoc(doc(db, 'botInbox', 'confirm-a'), { decision: 'maybe' }));
  await assertFails(updateDoc(doc(db, 'botInbox', 'confirm-a'), { decision: 'no', extra: true }));
  await assertFails(updateDoc(doc(db, 'botInbox', 'pending-a'), { decision: 'ok' }));
  await assertFails(updateDoc(doc(db, 'botInbox', 'confirm-b'), { decision: 'no' }));
  await assertSucceeds(getDoc(doc(db, 'botConversations', 'staff-a')));
  await assertFails(setDoc(doc(db, 'botConversations', 'staff-a'), { turns: [] }));
  await assertFails(updateDoc(doc(db, 'botConversations', 'staff-a'), { turns: [] }));
  await assertFails(deleteDoc(doc(db, 'botConversations', 'staff-a')));

  const listOwnInbox = query(collection(db, 'botInbox'), where('adminUid', '==', 'staff-a'));
  await assertSucceeds(getDocs(listOwnInbox));
});

test('link code creation validates staff access, alphabet, and the 11-minute maximum', {
  skip: !testEnv && 'Firestore emulator not configured; set FIRESTORE_EMULATOR_HOST.',
}, async () => {
  await testEnv.clearFirestore();
  await seedActiveAdmin('staff-a');
  const db = firestoreFor('staff-a');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await assertSucceeds(setDoc(doc(db, 'botLinkCodes', 'ABCDEFG2'), botLinkPayload('staff-a', expiresAt)));
  await assertFails(setDoc(doc(db, 'botLinkCodes', 'ABCDIO23'), botLinkPayload('staff-a', expiresAt)));
  await assertFails(setDoc(
    doc(db, 'botLinkCodes', 'ABCDEFG3'),
    botLinkPayload('staff-a', new Date(Date.now() + 12 * 60 * 1000)),
  ));
  await assertFails(setDoc(
    doc(firestoreFor('inactive'), 'botLinkCodes', 'ABCDEFG4'),
    botLinkPayload('inactive', expiresAt),
  ));

  const claimOwner = firestoreFor('claim-owner', { owner: true });
  await assertSucceeds(setDoc(
    doc(claimOwner, 'botLinkCodes', 'ABCDEFG5'),
    botLinkPayload('claim-owner', expiresAt),
  ));
});
