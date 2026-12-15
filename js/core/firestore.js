/**
 * ROLLA DESSERTS — Firestore module.
 *
 * Provides typed helper functions for reading and writing Firestore documents
 * and collections. All customer data access respects ownership rules.
 *
 * Collections:
 *   users, adminUsers, products, categories, orders, messages,
 *   storeSettings, activityLogs, offers
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../config/firebase.js';
import { writeWithRetry } from './retry-write.js';

/* ------------------------------------------------------------------ */
/* Collection references                                              */
/* ------------------------------------------------------------------ */

export const usersRef = collection(db, 'users');
export const adminUsersRef = collection(db, 'adminUsers');
export const productsRef = collection(db, 'products');
export const categoriesRef = collection(db, 'categories');
export const ordersRef = collection(db, 'orders');
export const messagesRef = collection(db, 'messages');
export const storeSettingsRef = collection(db, 'storeSettings');
export const activityLogsRef = collection(db, 'activityLogs');
export const offersRef = collection(db, 'offers');
export const galleryRef = collection(db, 'gallery');
export const reviewsRef = collection(db, 'reviews');
export const customerPhotosRef = collection(db, 'customerPhotos');
export const productImagesRef = collection(db, 'productImages');

/* ------------------------------------------------------------------ */
/* Generic helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Get a document reference by collection and ID.
 */
export function docRef(collectionRef, id) {
  return doc(collectionRef, id);
}

/**
 * Get a single document by ID. Returns null if not found.
 */
export async function getDocument(collectionRef, id) {
  const docSnap = await getDoc(doc(collectionRef, id));
  if (!docSnap.exists()) return null;
  return { id: docSnap.id, ...docSnap.data() };
}

/**
 * Get all documents from a collection, optionally filtered and ordered.
 */
export async function getCollection(collectionRef, constraints = []) {
  let q = collectionRef;
  constraints.forEach((c) => {
    q = query(q, c);
  });
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
}

/**
 * Create a new document with auto-generated ID.
 */
export async function createDocument(collectionRef, data) {
  const now = serverTimestamp();
  const docRef = await writeWithRetry(() => addDoc(collectionRef, {
    ...data,
    createdAt: now,
    updatedAt: now,
  }));
  return docRef.id;
}

/**
 * Update an existing document by ID.
 */
export async function updateDocument(collectionRef, id, data) {
  await writeWithRetry(() => updateDoc(doc(collectionRef, id), {
    ...data,
    updatedAt: serverTimestamp(),
  }));
}

/**
 * Delete a document by ID.
 */
export async function deleteDocument(collectionRef, id) {
  await writeWithRetry(() => deleteDoc(doc(collectionRef, id)));
}

/**
 * Write multiple documents in a batch.
 */
export async function writeDocuments(operations) {
  const batch = writeBatch(db);
  operations.forEach((op) => {
    const ref = doc(op.collectionRef, op.id);
    if (op.type === 'set') {
      batch.set(ref, {
        ...op.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (op.type === 'update') {
      batch.update(ref, { ...op.data, updatedAt: serverTimestamp() });
    } else if (op.type === 'delete') {
      batch.delete(ref);
    }
  });
  await batch.commit();
}

/* ------------------------------------------------------------------ */
/* Product helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Get all published products, optionally filtered by category.
 */
export async function getPublishedProducts(categoryId = null) {
  const constraints = [where('published', '==', true), where('visible', '==', true), where('inStock', '==', true)];
  if (categoryId) {
    constraints.push(where('categoryId', '==', categoryId));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  return getCollection(productsRef, constraints);
}

/**
 * Get a single product by ID (published only for public access).
 */
export async function getProduct(id) {
  return getDocument(productsRef, id);
}

/**
 * Get the extra photos of one product, ordered as the owner arranged them.
 */
export async function getProductImages(productId) {
  const id = String(productId || '').trim();
  if (!id) return [];
  const photos = await getCollection(productImagesRef, [where('productId', '==', id)]);
  return photos.sort((a, b) => {
    const orderA = Number(a.order);
    const orderB = Number(b.order);
    return (Number.isFinite(orderA) ? orderA : 0) - (Number.isFinite(orderB) ? orderB : 0);
  });
}

/**
 * Get all categories.
 */
export async function getCategories() {
  return getCollection(categoriesRef, [orderBy('sortOrder', 'asc')]);
}

/* ------------------------------------------------------------------ */
/* Order helpers                                                      */
/* ------------------------------------------------------------------ */

/**
 * Create a new order.
 */
export async function createOrder(orderData) {
  return createDocument(ordersRef, orderData);
}

/**
 * Get orders for a specific user.
 */
export async function getUserOrders(userId) {
  return getCollection(ordersRef, [
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  ]);
}

/**
 * Get an order by ID (with ownership check handled by Security Rules).
 */
export async function getOrder(id) {
  return getDocument(ordersRef, id);
}

/**
 * Update order status (admin only).
 */
export async function updateOrderStatus(orderId, status, updatedBy) {
  await updateDocument(ordersRef, orderId, {
    status,
    updatedBy,
    updatedAt: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ */
/* Store settings                                                     */
/* ------------------------------------------------------------------ */

/**
 * Get store settings document.
 */
export async function getStoreSettings() {
  const settings = await getCollection(storeSettingsRef);
  return settings.length > 0 ? settings[0] : null;
}

/**
 * Update store settings.
 */
export async function updateStoreSettings(settingsId, data) {
  await updateDocument(storeSettingsRef, settingsId, data);
}