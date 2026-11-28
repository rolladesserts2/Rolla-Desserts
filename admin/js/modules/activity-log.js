import {
  addDoc,
  doc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { activityLogsRef } from '../../../js/core/firestore.js';

function activityData({ user, type, targetId = '', description }) {
  if (!user?.uid) throw new Error('activity-actor-required');
  return {
    actorId: user.uid,
    actorName: String(user.displayName || user.email || user.uid).slice(0, 100),
    type,
    targetId: String(targetId || '').slice(0, 120),
    description: String(description || '').slice(0, 240),
    createdAt: serverTimestamp(),
  };
}

export async function writeAdminActivity(entry) {
  await addDoc(activityLogsRef, activityData(entry));
}

export function stageAdminActivity(batch, entry) {
  const activityRef = doc(activityLogsRef);
  batch.set(activityRef, activityData(entry));
  return activityRef.id;
}
