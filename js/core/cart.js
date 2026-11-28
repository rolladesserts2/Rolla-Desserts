/**
 * ROLLA DESSERTS — Shopping cart module.
 *
 * Manages cart state in localStorage with event dispatching for UI sync.
 * Cart structure: { items: [{ productId, quantity, name, price, image }], currency: 'EGP' }
 */

const STORAGE_KEY = 'rolla.cart';

let cart = { items: [], currency: 'EGP' };
const listeners = [];

/**
 * Load cart from localStorage.
 */
function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      cart = JSON.parse(raw);
    }
  } catch {
    cart = { items: [], currency: 'EGP' };
  }
}

/**
 * Save cart to localStorage.
 */
function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Storage unavailable — cart is session-only
  }
}

/**
 * Notify all listeners of cart change.
 */
function notify() {
  listeners.forEach((cb) => cb({ ...cart }));
}

/**
 * Subscribe to cart changes.
 * @param {function} callback - Called with cart state on every change.
 * @returns {function} Unsubscribe function.
 */
export function subscribeToCart(callback) {
  listeners.push(callback);
  callback({ ...cart }); // Initial call
  return () => {
    const idx = listeners.indexOf(callback);
    if (idx >= 0) listeners.splice(idx, 1);
  };
}

/**
 * Get current cart state (read-only copy).
 */
export function getCart() {
  return { ...cart };
}

/**
 * Add a product to the cart.
 * @param {object} product - { id, name, price, image }
 * @param {number} quantity
 */
export function addToCart(product, quantity = 1) {
  const existing = cart.items.find((i) => i.productId === product.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.items.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      image: product.image || null,
      quantity,
    });
  }
  saveCart();
  notify();
}

/**
 * Remove a product from the cart.
 * @param {string} productId
 */
export function removeFromCart(productId) {
  cart.items = cart.items.filter((i) => i.productId !== productId);
  saveCart();
  notify();
}

/**
 * Update quantity of a cart item.
 * @param {string} productId
 * @param {number} quantity
 */
export function updateCartQuantity(productId, quantity) {
  if (quantity <= 0) {
    removeFromCart(productId);
    return;
  }
  const item = cart.items.find((i) => i.productId === productId);
  if (item) {
    item.quantity = quantity;
    saveCart();
    notify();
  }
}

/**
 * Clear the cart.
 */
export function clearCart() {
  cart = { items: [], currency: 'EGP' };
  saveCart();
  notify();
}

/**
 * Get cart total.
 */
export function getCartTotal() {
  return cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

/**
 * Get item count.
 */
export function getCartItemCount() {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

/**
 * Initialize cart from storage.
 */
export function initCart() {
  loadCart();
}

// Initialize on load
initCart();