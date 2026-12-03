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
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from './firebase.js';
import { currentUser } from './auth.js';
import { locationFields } from './location.js';
import { calculateCartPricing } from '../core/offers.js';

const STORAGE_KEY = 'rolla.cart';
const LEGACY_COUNT_KEY = 'rolla.cart.count';

const listeners = new Set();
let activeOffers = [];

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
  return calculateCartPricing(cart.items, activeOffers);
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
export async function submitOrder(details) {
  if (!cart.items.length) {
    const error = new Error('empty-cart');
    error.code = 'empty-cart';
    throw error;
  }

  const user = currentUser();
  const reference = orderReference();
  const lang = details.lang === 'ar' ? 'ar' : 'en';
  const pricing = cartPricing();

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
      ...locationFields(details.location),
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
    channel: 'website',
    locale: lang,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, 'orders'), payload);
  return { id: ref.id, reference };
}

export function buildWhatsAppMessage(details, lang = 'en') {
  const lines = cartLines(lang);
  const currency = lang === 'ar' ? 'ج.م' : 'EGP';
  const parts = [
    lang === 'ar' ? 'مرحبًا رولا ديزرتس، أريد أن أطلب:' : 'Hello ROLLA DESSERTS, I would like to order:',
    '',
    ...lines.map((line) => `• ${line.name} × ${line.quantity} — ${line.lineTotal} ${currency}`),
    '',
    `${lang === 'ar' ? 'الإجمالي' : 'Total'}: ${cartTotal()} ${currency}`,
    '',
    `${lang === 'ar' ? 'الاسم' : 'Name'}: ${details.fullName || '—'}`,
    `${lang === 'ar' ? 'الهاتف' : 'Phone'}: ${details.phone || '—'}`,
    `${lang === 'ar' ? 'العنوان' : 'Address'}: ${details.address || '—'}`,
  ];
  if (details.landmark) {
    parts.push(`${lang === 'ar' ? 'علامة مميزة' : 'Landmark'}: ${details.landmark}`);
  }
  if (details.notes) {
    parts.push(`${lang === 'ar' ? 'ملاحظات' : 'Notes'}: ${details.notes}`);
  }
  return parts.join('\n');
}