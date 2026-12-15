/**
 * ROLLA DESSERTS — a WhatsApp order typed in by the shop.
 *
 * Ahmed takes orders over the phone and on WhatsApp. This screen writes the
 * same order document the storefront writes, with channel 'whatsapp', so it
 * appears in the orders list, counts in the overview, takes a short number from
 * the same counter, and can be marked delivered like any other order.
 *
 * Prices always come from the catalogue. A discount he gives goes in the
 * order's discountTotal, never into a fudged line price.
 */

import {
  addDoc,
  doc,
  runTransaction,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { getCollection, ordersRef, productsRef } from '../../../js/core/firestore.js';
import {
  buildWhatsAppOrderPayload,
  entryTotals,
  normalizeEntryLines,
} from '../../../js/core/whatsapp-order-entry.js';
import { formatCurrency, getLocale, t } from '../i18n-admin.js';
import { errorState, esc, icon, showToast } from '../components/ui.js';
import { identityOf } from '../auth-guard.js';
import { writeAdminActivity } from './activity-log.js';
import { newOrderReference } from './order-utils.js';

const counterRef = doc(db, 'counters', 'orders');

function priceOf(product) {
  const price = Number(product?.price);
  return Number.isFinite(price) && price > 0 ? price : 0;
}

function nameOf(product) {
  const name = product?.name;
  if (name && typeof name === 'object') {
    return { en: String(name.en || ''), ar: String(name.ar || '') };
  }
  return { en: String(product?.nameEn || name || ''), ar: String(product?.nameAr || name || '') };
}

/** The next short number, from the same counter the storefront uses. */
async function takeNextOrderNumber() {
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(counterRef);
    const current = snapshot.exists() ? Number(snapshot.data().value) || 0 : 0;
    const next = Math.floor(current) + 1;
    transaction.set(counterRef, { value: next }, { merge: true });
    return next;
  });
}

export function mountOrderEntry(root, { user, profile } = {}) {
  let products = [];
  let loading = true;
  let loadError = null;
  let saving = false;
  let destroyed = false;

  const state = {
    customer: { fullName: '', phone: '', address: '', landmark: '', notes: '' },
    lines: [],
    discount: 0,
  };

  const productById = () => new Map(products.map((product) => [String(product.id), product]));

  function lineRows() {
    const byId = productById();
    return state.lines
      .map((line, index) => {
        const product = byId.get(String(line.productId));
        if (!product) return '';
        const price = priceOf(product);
        return `
          <tr>
            <td>${esc(nameOf(product)[getLocale()] || nameOf(product).en)}</td>
            <td>${esc(String(line.quantity))}</td>
            <td>${esc(formatCurrency(price))}</td>
            <td>${esc(formatCurrency(price * line.quantity))}</td>
            <td><button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-entry-remove="${index}">${esc(t('admin.orderEntry.removeLine'))}</button></td>
          </tr>`;
      })
      .join('');
  }

  function totals() {
    const byId = productById();
    const payloadLines = state.lines
      .map((line) => {
        const product = byId.get(String(line.productId));
        if (!product) return null;
        return { productId: line.productId, price: priceOf(product), quantity: line.quantity, name: nameOf(product) };
      })
      .filter(Boolean);
    return entryTotals(normalizeEntryLines(payloadLines), state.discount);
  }

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      root.innerHTML = errorState({
        title: t('admin.orderEntry.loadErrorTitle'),
        text: t('admin.orderEntry.loadErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-entry-refresh>${esc(t('admin.retryLoad'))}</button>`,
      });
      return;
    }

    const options = products
      .map((product) => {
        const name = nameOf(product);
        return `<option value="${esc(String(product.id))}">${esc(name[getLocale()] || name.en)} — ${esc(formatCurrency(priceOf(product)))}</option>`;
      })
      .join('');
    const money = totals();

    root.innerHTML = `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-receipt')} ${esc(t('admin.navOrderEntry'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.orderEntry.intro'))}</p>
        </div>
      </section>
      <section class="admin-section">
        <form data-entry-form>
          <div class="admin-form-grid">
            <label class="admin-field">
              <span>${esc(t('admin.orderEntry.name'))}</span>
              <input class="admin-input" name="fullName" value="${esc(state.customer.fullName)}" autocomplete="off" />
            </label>
            <label class="admin-field">
              <span>${esc(t('admin.orderEntry.phone'))} *</span>
              <input class="admin-input" name="phone" value="${esc(state.customer.phone)}" inputmode="tel" autocomplete="off" required />
            </label>
            <label class="admin-field">
              <span>${esc(t('admin.orderEntry.address'))}</span>
              <input class="admin-input" name="address" value="${esc(state.customer.address)}" autocomplete="off" />
            </label>
            <label class="admin-field">
              <span>${esc(t('admin.orderEntry.landmark'))}</span>
              <input class="admin-input" name="landmark" value="${esc(state.customer.landmark)}" autocomplete="off" />
            </label>
            <label class="admin-field admin-field--wide">
              <span>${esc(t('admin.orderEntry.notes'))}</span>
              <input class="admin-input" name="notes" value="${esc(state.customer.notes)}" autocomplete="off" />
            </label>
          </div>

          <h3 class="admin-section__title">${esc(t('admin.orderEntry.items'))}</h3>
          <div class="admin-inline-form">
            <select class="admin-input" data-entry-product>${options}</select>
            <input class="admin-input admin-input--qty" type="number" min="1" max="99" step="1" value="1" data-entry-qty />
            <button class="admin-btn admin-btn--ghost" type="button" data-entry-add>${esc(t('admin.orderEntry.addLine'))}</button>
          </div>
          ${
            state.lines.length
              ? `<table class="admin-table">
                   <thead><tr>
                     <th>${esc(t('admin.orderEntry.product'))}</th>
                     <th>${esc(t('admin.orderEntry.quantity'))}</th>
                     <th>${esc(t('admin.orderEntry.price'))}</th>
                     <th>${esc(t('admin.orderEntry.lineTotal'))}</th>
                     <th></th>
                   </tr></thead>
                   <tbody>${lineRows()}</tbody>
                 </table>`
              : `<p class="admin-empty-inline">${esc(t('admin.orderEntry.noLines'))}</p>`
          }

          <div class="admin-form-grid">
            <label class="admin-field">
              <span>${esc(t('admin.orderEntry.discount'))}</span>
              <input class="admin-input" type="number" min="0" step="1" value="${esc(String(state.discount || 0))}" data-entry-discount />
            </label>
          </div>

          <dl class="admin-totals">
            <div><dt>${esc(t('admin.orderEntry.subtotal'))}</dt><dd>${esc(formatCurrency(money.subtotal))}</dd></div>
            <div><dt>${esc(t('admin.orderEntry.discount'))}</dt><dd>${esc(formatCurrency(money.discountTotal))}</dd></div>
            <div><dt>${esc(t('admin.orderEntry.total'))}</dt><dd><strong>${esc(formatCurrency(money.total))}</strong></dd></div>
          </dl>

          <button class="admin-btn admin-btn--primary" type="submit" data-entry-save ${saving ? 'disabled' : ''}>
            ${esc(saving ? t('admin.orderEntry.saving') : t('admin.orderEntry.save'))}
          </button>
        </form>
      </section>`;
  }

  function readCustomerFields() {
    const form = root.querySelector('[data-entry-form]');
    if (!form) return;
    ['fullName', 'phone', 'address', 'landmark', 'notes'].forEach((field) => {
      const input = form.querySelector(`[name="${field}"]`);
      if (input) state.customer[field] = input.value;
    });
  }

  async function save() {
    if (saving) return;
    readCustomerFields();
    const byId = productById();
    const payloadLines = state.lines
      .map((line) => {
        const product = byId.get(String(line.productId));
        if (!product) return null;
        return { productId: line.productId, price: priceOf(product), quantity: line.quantity, name: nameOf(product) };
      })
      .filter(Boolean);
    const reference = newOrderReference();
    const built = buildWhatsAppOrderPayload({
      reference,
      customer: state.customer,
      lines: payloadLines,
      discountTotal: state.discount,
      locale: getLocale(),
    });
    if (built.error === 'items') {
      showToast(t('admin.orderEntry.needItems'), 'error');
      return;
    }
    if (built.error === 'phone') {
      showToast(t('admin.orderEntry.needPhone'), 'error');
      return;
    }

    saving = true;
    render();
    try {
      let orderNumber = null;
      try {
        orderNumber = await takeNextOrderNumber();
      } catch {
        /* the number is bookkeeping; the order still has to be saved */
      }
      const data = { ...built.data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
      if (orderNumber) data.orderNumber = orderNumber;
      const saved = await addDoc(ordersRef, data);
      try {
        await writeAdminActivity({
          user,
          type: 'order.create',
          targetId: saved.id,
          description: `WhatsApp order ${reference}`,
        });
      } catch {
        /* the order is in; the log entry is not worth failing the save over */
      }
      showToast(`${t('admin.orderEntry.saved')} ${orderNumber ? `#${orderNumber}` : reference}`);
      state.customer = { fullName: '', phone: '', address: '', landmark: '', notes: '' };
      state.lines = [];
      state.discount = 0;
    } catch (error) {
      showToast(`${t('admin.orderEntry.saveError')} ${error?.code || ''}`.trim(), 'error');
    } finally {
      saving = false;
      render();
    }
  }

  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-entry-refresh]')) {
      window.location.reload();
      return;
    }
    const remove = event.target.closest('[data-entry-remove]');
    if (remove) {
      state.lines.splice(Number(remove.getAttribute('data-entry-remove')), 1);
      render();
      return;
    }
    if (event.target.closest('[data-entry-add]')) {
      readCustomerFields();
      const select = root.querySelector('[data-entry-product]');
      const qtyInput = root.querySelector('[data-entry-qty]');
      const productId = select ? select.value : '';
      const quantity = Math.max(1, Math.min(99, Math.floor(Number(qtyInput?.value) || 1)));
      if (!productId) return;
      const existing = state.lines.find((line) => String(line.productId) === String(productId));
      if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
      else state.lines.push({ productId, quantity });
      render();
    }
  });

  root.addEventListener('input', (event) => {
    const discount = event.target.closest('[data-entry-discount]');
    if (!discount) return;
    readCustomerFields();
    state.discount = Math.max(0, Number(discount.value) || 0);
    render();
  });

  root.addEventListener('submit', (event) => {
    if (!event.target.closest('[data-entry-form]')) return;
    event.preventDefault();
    save();
  });

  render();

  getCollection(productsRef)
    .then((rows) => {
      if (destroyed) return;
      products = (Array.isArray(rows) ? rows : [])
        .filter((product) => product && product.visible !== false && priceOf(product) > 0)
        .sort((a, b) => {
          const left = nameOf(a)[getLocale()] || nameOf(a).en;
          const right = nameOf(b)[getLocale()] || nameOf(b).en;
          return String(left).localeCompare(String(right), getLocale());
        });
      loading = false;
      render();
    })
    .catch((error) => {
      if (destroyed) return;
      loadError = error;
      loading = false;
      render();
    });

  return {
    destroy() {
      destroyed = true;
      root.innerHTML = '';
    },
    canLeave: () => !saving,
  };
}
