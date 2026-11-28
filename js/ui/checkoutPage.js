import { getCart, getCartTotal } from '../core/cart.js';

export function initCheckoutPage() {
  const checkoutItems = document.getElementById('checkoutItems');
  const checkoutTotal = document.getElementById('checkoutTotal');

  function renderCheckoutSummary() {
    const cart = getCart();
    if (cart.items.length === 0) {
      window.location.href = 'cart.html';
      return;
    }

    checkoutItems.innerHTML = cart.items.map((item) => `
      <div class="checkout-item">
        <span class="checkout-item__name">${item.name}</span>
        <span class="checkout-item__qty">×${item.quantity}</span>
        <span class="checkout-item__price">${Number(item.price * item.quantity).toFixed(0)} ج.م.</span>
      </div>
    `).join('');

    checkoutTotal.innerHTML = `${getCartTotal().toFixed(0)} <span class="currency">ج.م.</span>`;
  }

  renderCheckoutSummary();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCheckoutPage);
} else {
  initCheckoutPage();
}
