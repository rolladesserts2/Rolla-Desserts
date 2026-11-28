import { getCart, getCartTotal } from '../core/cart.js';
import { orderEligibility } from '../store/settings-utils.js';
import { storeSettingsReady } from './site-settings.js';
import { getLang, t } from '../store/i18n.js';

export function initCheckoutPage() {
  const checkoutItems = document.getElementById('checkoutItems');
  const checkoutTotal = document.getElementById('checkoutTotal');
  const form = document.getElementById('checkoutForm');
  const placeOrderButton = document.getElementById('placeOrderBtn');
  const policyNotice = document.getElementById('storeOrderNotice');
  let settings = null;
  let settingsReady = false;
  if (placeOrderButton) placeOrderButton.disabled = true;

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
    renderOrderPolicy();
  }

  function renderOrderPolicy() {
    if (!settingsReady || !policyNotice || !placeOrderButton) return;
    const policy = orderEligibility(settings, getCartTotal());
    const closed = policy.reason === 'closed';
    const belowMinimum = policy.reason === 'minimum';
    const areasNote = settings.delivery.areasNote[getLang()];
    policyNotice.hidden = !closed && !belowMinimum && !areasNote;
    policyNotice.textContent = closed
      ? t('cart.storeClosed')
      : belowMinimum
        ? t('cart.minimumOrder', {
            amount: `${policy.minimumOrder} ${getLang() === 'ar' ? 'ج.م' : 'EGP'}`,
          })
        : areasNote;
    placeOrderButton.disabled = closed || belowMinimum;
  }

  form?.addEventListener('submit', (event) => {
    if (!settingsReady || !orderEligibility(settings, getCartTotal()).allowed) {
      event.preventDefault();
      renderOrderPolicy();
    }
  });
  document.addEventListener('localechange', renderOrderPolicy);

  renderCheckoutSummary();
  storeSettingsReady.then((loadedSettings) => {
    settings = loadedSettings;
    settingsReady = true;
    renderOrderPolicy();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCheckoutPage);
} else {
  initCheckoutPage();
}
