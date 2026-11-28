import { addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { activityLogsRef } from '../../../js/core/firestore.js';

export async function writeAdminActivity({ user, type, targetId = '', description }) {
  if (!user?.uid) throw new Error('activity-actor-required');
  await addDoc(activityLogsRef, {
    actorId: user.uid,
    actorName: String(user.displayName || user.email || user.uid).slice(0, 100),
    type,
    targetId: String(targetId || '').slice(0, 120),
    description: String(description || '').slice(0, 240),
    createdAt: serverTimestamp(),
  });
}
