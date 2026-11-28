/**
 * ROLLA DESSERTS — published website content.
 *
 * The public storefront reads the published document. Owners edit a separate
 * draft document and publish explicitly, so unsaved edits can never overwrite
 * what customers see.
 *
 * Firestore layout (requires rules — see docs/firebase-setup.md):
 *   storeSettings/site       { content, publishedAt, publishedBy }
 *   storeSettings/siteDraft  { content, updatedAt, updatedBy }
 */

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';

export const SITE_ID = 'site';
export const DRAFT_ID = 'siteDraft';

function ref(id) {
  return doc(db, 'storeSettings', id);
}

export async function loadPublishedContent() {
  try {
    const snap = await getDoc(ref(SITE_ID));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return data.content || null;
  } catch {
    return null;
  }
}

export async function loadDraftContent() {
  try {
    const snap = await getDoc(ref(DRAFT_ID));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return { content: data.content || null, updatedAt: data.updatedAt || null, updatedBy: data.updatedBy || null };
  } catch {
    return null;
  }
}

export async function saveDraft(content, user) {
  await setDoc(
    ref(DRAFT_ID),
    {
      content,
      updatedBy: user ? user.uid : null,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function publishContent(content, user) {
  const now = serverTimestamp();
  await setDoc(
    ref(SITE_ID),
    {
      content,
      publishedBy: user ? user.uid : null,
      publishedAt: now,
    },
    { merge: true },
  );
  // Keep the draft aligned with what was published.
  await setDoc(
    ref(DRAFT_ID),
    {
      content,
      updatedBy: user ? user.uid : null,
      updatedAt: now,
    },
    { merge: true },
  );
}

export function normalizeContent(raw, fallback) {
  const base = fallback || { categories: [], dishes: [], ui: {}, heroSlides: [], featuredProductIds: [] };
  if (!raw || typeof raw !== 'object') return base;

  return {
    categories: Array.isArray(raw.categories) ? raw.categories : base.categories,
    dishes: Array.isArray(raw.dishes) ? raw.dishes : base.dishes,
    heroSlides: Array.isArray(raw.heroSlides) ? raw.heroSlides : base.heroSlides,
    ui: raw.ui && typeof raw.ui === 'object' ? { ...base.ui, ...raw.ui } : base.ui,
    featuredProductIds: Array.isArray(raw.featuredProductIds) ? raw.featuredProductIds : base.featuredProductIds,
  };
}

export function publicDishes(content) {
  const dishes = Array.isArray(content?.dishes) ? content.dishes : [];
  return dishes.filter((dish) => dish && dish.visible !== false);
}