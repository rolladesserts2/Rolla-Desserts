/**
 * ROLLA DESSERTS — cart and order submission.
 *
 * The cart itself is local to the browser (there is no server-side cart in this
 * project). Orders are real Firestore documents created only after the customer
 * confirms, and success is shown only after Firestore resolves.
 *
 * Cart item shape:
 *   { id, name: {en, ar}, price, image, quantity }
 */

import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';
import { currentUser, getUserProfile } from './auth.js';
import { locationFields } from './location.js';
import { savedAddressLocation } from '../core/order-location.js';
import { calculateCartPricing } from '../core/offers.js';
import { COUPON_LIMITS, couponDiscountAmount, findCoupon, isCouponActive, normalizeCode } from '../core/coupons.js';
import { buildOrderMessage } from '../core/whatsapp-order.js';
import { isTransientWriteError, writeWithRetry } from '../core/retry-write.js';

const STORAGE_KEY = 'rolla.cart';
const LEGACY_COUNT_KEY = 'rolla.cart.count';

const listeners = new Set();
let activeOffers = [];
let availableCoupons = { coupons: [], salt: '', iterations: COUPON_LIMITS.iterations };
let appliedCoupon = null;

function emptyCart() {
  return { items: [], currency: 'EGP' };
}

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return emptyCart();
    return {
      items: parsed.items
        .filter((item) => item && item.id && Number(item.price) >= 0)
        .map((item) => ({
          id: String(item.id),
          name: {
            en: String(item.name?.en || item.name || item.id),
            ar: String(item.name?.ar || item.name || item.id),
          },
          price: Number(item.price) || 0,
          image: item.image ? String(item.image) : null,
          category: String(item.category || ''),
          quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)),
        })),
      currency: 'EGP',
    };
  } catch {
    return emptyCart();
  }
}

let cart = readStorage();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    localStorage.setItem(LEGACY_COUNT_KEY, String(itemCount()));
  } catch {
    /* storage unavailable — cart stays in memory for this page view */
  }
}

function emit() {
  const snapshot = getCart();
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      /* a broken listener must not break the cart */
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('rolla:cart-updated'));
  }
}

export function subscribeToCart(callback) {
  listeners.add(callback);
  callback(getCart());
  return () => listeners.delete(callback);
}

export function getCart() {
  return {
    items: cart.items.map((item) => ({ ...item, name: { ...item.name } })),
    currency: cart.currency,
  };
}

export function itemCount() {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function cartSubtotal() {
  return cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function cartPricing() {
  const pricing = calculateCartPricing(cart.items, activeOffers);
  if (!appliedCoupon) return pricing;

  const couponDiscount = couponDiscountAmount(pricing.total, appliedCoupon);
  if (couponDiscount <= 0) return pricing;

  return {
    ...pricing,
    coupon: appliedCoupon,
    couponDiscount,
    discountTotal: Math.round((pricing.discountTotal + couponDiscount) * 100) / 100,
    total: Math.max(0, Math.round((pricing.total - couponDiscount) * 100) / 100),
  };
}

export function cartDiscount() {
  return cartPricing().discountTotal;
}

export function cartTotal() {
  return cartPricing().total;
}

export function setCartOffers(offers) {
  activeOffers = Array.isArray(offers) ? offers : [];
  emit();
}

/** What the dashboard publishes: the coupons, the salt and the rounds. */
export function setCartCoupons(store) {
  const next = store && typeof store === 'object' ? store : {};
  availableCoupons = {
    coupons: Array.isArray(next.coupons) ? next.coupons : [],
    salt: String(next.salt || ''),
    iterations: Number(next.iterations) || COUPON_LIMITS.iterations,
  };
  if (appliedCoupon && !availableCoupons.coupons.some((coupon) => coupon.hash === appliedCoupon.hash)) {
    appliedCoupon = null;
  }
  emit();
}

/** Whether any published coupon is live right now: the cart box shows only then. */
export function hasActiveCoupons(now = new Date()) {
  return availableCoupons.coupons.some((coupon) => isCouponActive(coupon, now));
}

/** The code the customer typed, kept only in memory to show in the box. */
export function appliedCouponCode() {
  return appliedCoupon ? appliedCoupon.code : '';
}

export async function applyCoupon(code) {
  const check = await findCoupon(availableCoupons, code);
  if (!check.coupon) {
    appliedCoupon = null;
    emit();
    return { ok: false, reason: check.reason };
  }
  appliedCoupon = { ...check.coupon, code: normalizeCode(code) };
  emit();
  return { ok: true, coupon: appliedCoupon, reason: '' };
}

export function clearCoupon() {
  appliedCoupon = null;
  emit();
}

export function isCouponCode(value) {
  return normalizeCode(value).length > 0;
}

export function setCartCatalog(products) {
  const categoriesById = new Map(
    (products || []).map((product) => [String(product.id), String(product.category || '')]),
  );
  let changed = false;
  for (const item of cart.items) {
    const category = categoriesById.get(item.id);
    if (category && category !== item.category) {
      item.category = category;
      changed = true;
    }
  }
  if (changed) {
    persist();
    emit();
  }
}

export function addToCart(product, quantity = 1) {
  const amount = Math.max(1, Math.min(99, Number(quantity) || 1));
  const existing = cart.items.find((item) => item.id === String(product.id));
  if (existing) {
    existing.quantity = Math.min(99, existing.quantity + amount);
    existing.category = String(product.category || product.categoryId || existing.category || '');
    existing.price = Number(product.price) || existing.price;
  } else {
    cart.items.push({
      id: String(product.id),
      name: {
        en: String(product.name?.en || product.name || product.id),
        ar: String(product.name?.ar || product.name || product.id),
      },
      price: Number(product.price) || 0,
      image: product.image || product.img || null,
      category: String(product.category || product.categoryId || ''),
      quantity: amount,
    });
  }
  persist();
  emit();
}

export function updateQuantity(id, quantity) {
  const item = cart.items.find((entry) => entry.id === String(id));
  if (!item) return;
  const next = Number(quantity);
  if (!Number.isFinite(next) || next <= 0) {
    removeFromCart(id);
    return;
  }
  item.quantity = Math.min(99, Math.floor(next));
  persist();
  emit();
}

export function removeFromCart(id) {
  const before = cart.items.length;
  cart.items = cart.items.filter((entry) => entry.id !== String(id));
  if (cart.items.length !== before) {
    persist();
    emit();
  }
}

export function clearCart() {
  cart = emptyCart();
  persist();
  emit();
}

export function cartLines(lang = 'en') {
  return cartPricing().lines.map((item) => ({
    id: item.id,
    name: item.name[lang] || item.name.en,
    nameEn: item.name.en,
    nameAr: item.name.ar,
    price: item.price,
    originalPrice: item.originalPrice,
    discountTotal: item.discountTotal,
    offer: item.appliedOffer,
    quantity: item.quantity,
    image: item.image,
    lineTotal: item.lineTotal,
  }));
}

function orderReference() {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14);
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `RD-${stamp}-${random}`;
}

/**
 * Create a real order document. Throws if Firestore rejects the write; callers
 * must only show success after this resolves.
 */
/**
 * The next short order number. A transaction reads and increments the counter, so
 * two orders placed at the same instant get different numbers: the second retries
 * and reads the value the first one wrote.
 */
async function takeNextOrderNumber() {
  const counterRef = doc(db, 'counters', 'orders');
  return writeWithRetry(() => runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(counterRef);
    const current = snapshot.exists() ? Number(snapshot.data().value) || 0 : 0;
    const next = Math.floor(current) + 1;
    transaction.set(counterRef, { value: next }, { merge: true });
    return next;
  }));
}

export async function submitOrder(details) {
  if (!cart.items.length) {
    const error = new Error('empty-cart');
    error.code = 'empty-cart';
    throw error;
  }

  const user = currentUser();
  if (!user) {
    // No guest orders: the customer must be recorded in the dashboard.
    const error = new Error('auth-required');
    error.code = 'auth-required';
    throw error;
  }
  const reference = orderReference();
  const lang = details.lang === 'ar' ? 'ar' : 'en';
  const pricing = cartPricing();

  /* A typed address still carries the account's saved fix when there is one. */
  let orderLocation = details.location || null;
  if (!orderLocation) {
    try {
      const profile = await getUserProfile(user.uid);
      orderLocation = savedAddressLocation(profile?.addresses, details.address);
    } catch {
      orderLocation = null;
    }
  }

  const payload = {
    reference,
    status: 'pending',
    userId: user ? user.uid : null,
    customer: {
      fullName: String(details.fullName || '').trim(),
      phone: String(details.phone || '').trim(),
      address: String(details.address || '').trim(),
      landmark: String(details.landmark || '').trim(),
      notes: String(details.notes || '').trim(),
      ...locationFields(orderLocation),
    },
    items: cartLines(lang).map((line) => ({
      productId: line.id,
      name: line.name,
      nameEn: line.nameEn,
      nameAr: line.nameAr,
      price: line.price,
      originalPrice: line.originalPrice,
      discountTotal: line.discountTotal,
      offerId: line.offer?.id || null,
      quantity: line.quantity,
      lineTotal: line.lineTotal,
    })),
    subtotal: pricing.subtotal,
    discountTotal: pricing.discountTotal,
    total: pricing.total,
    currency: 'EGP',
    paymentMethod: 'confirm-with-team',
    channel: details.channel === 'whatsapp' ? 'whatsapp' : 'website',
    requestedDate: String(details.requestedDate || '').trim(),
    locale: lang,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  /* The number is bookkeeping: if the counter ever refuses, the order still has
     to go through rather than block the shop. */
  let orderNumber = null;
  try {
    orderNumber = await takeNextOrderNumber();
    payload.orderNumber = orderNumber;
  } catch (error) {
    console.warn('order number unavailable', error);
  }

  const ordersRef = collection(db, 'orders');
  let ref;
  try {
    ref = await addDoc(ordersRef, payload);
  } catch (error) {
    if (!isTransientWriteError(error)) throw error;
    /* The write may have landed before the acknowledgement failed, so look for
       this exact reference before sending the order a second time. A duplicate
       order would be worse than an error message. */
    let alreadyThere = null;
    try {
      const existing = await getDocs(
        query(ordersRef, where('reference', '==', reference), limit(1)),
      );
      alreadyThere = existing.docs[0] || null;
    } catch {
      /* the read-back is a courtesy; the retry below still has to happen */
    }
    if (alreadyThere) {
      ref = alreadyThere;
    } else {
      await new Promise((resolve) => setTimeout(resolve, 900));
      ref = await addDoc(ordersRef, payload);
    }
  }
  return { id: ref.id, reference, orderNumber };
}

export function buildWhatsAppMessage(details, lang = 'en') {
  const lines = cartLines(lang);
  const pricing = cartPricing();
  return buildOrderMessage(
    {
      reference: details.reference || '',
      requestedDate: details.requestedDate || '',
      customer: details,
      items: lines.map((line) => ({
        name: line.name,
        price: line.price,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      })),
      subtotal: pricing.subtotal,
      discountTotal: pricing.discountTotal,
      total: pricing.total,
      currency: lang === 'ar' ? 'ج.م' : 'EGP',
    },
    lang,
  );
}
