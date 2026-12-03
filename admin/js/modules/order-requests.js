import {
  Timestamp,
  arrayUnion,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { googleMapsUrl, normalizeLocation } from '../../../js/store/location.js';
import { formatCurrency, formatDate, formatNumber, getLocale, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { identityOf } from '../auth-guard.js';
import { writeAdminActivity } from './activity-log.js';
import { orderReference } from './order-utils.js';
import { pendingOrders } from './admins-utils.js';

function customerOf(order) {
  return order?.customer && typeof order.customer === 'object' ? order.customer : {};
}

function itemName(item) {
  const localeName = item?.name && typeof item.name === 'object' ? item.name[getLocale()] : item?.name;
  return String(localeName || item?.nameEn || item?.nameAr || item?.productId || '—');
}

function whatsappNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `2${digits}`;
  else if (digits.startsWith('1') && digits.length === 10) digits = `20${digits}`;
  return digits;
}

function discountAmount(order) {
  return Number(order?.discountAmount ?? order?.discount ?? 0) || 0;
}

export function mountOrderRequests(root, { user, profile, onPendingCount } = {}) {
  let orders = [];
  let loading = true;
  let loadError = null;
  let unsubscribe = null;
  let destroyed = false;
  const working = new Set();
  const actorId = user?.uid || '';
  const actorName = String(profile?.fullName || user?.displayName || '').trim() || identityOf(user);

  function render() {
    if (loading) {
      root.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (loadError) {
      const code = loadError.code ? ` (${esc(loadError.code)})` : '';
      root.innerHTML = errorState({
        title: t('admin.orderRequestsPage.loadErrorTitle'),
        text: `${t('admin.orderRequestsPage.loadErrorText')}${code}`,
        actions: `<button class="admin-btn admin-btn--ghost" type="button" data-request-refresh>${esc(t('admin.retryLoad'))}</button>`,
      });
      return;
    }

    const pending = pendingOrders(orders);
    onPendingCount?.(pending.length);
    root.innerHTML = `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-clipboard')} ${esc(t('admin.navOrderRequests'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.orderRequestsPage.intro'))}</p>
        </div>
        <button class="admin-btn admin-btn--ghost" type="button" data-request-refresh>${icon('i-refresh')} ${esc(t('admin.orderRequestsPage.refresh'))}</button>
      </section>
      <section class="admin-section">
        ${
          pending.length
            ? `<div class="admin-order-requests">${pending.map(requestCard).join('')}</div>`
            : emptyState({
                iconName: 'i-clipboard',
                title: t('admin.orderRequestsPage.emptyTitle'),
                text: t('admin.orderRequestsPage.emptyText'),
              })
        }
      </section>`;
  }

  function requestCard(order) {
    const customer = customerOf(order);
    const location = normalizeLocation(customer.location);
    const mapUrl = googleMapsUrl(location);
    const phone = String(customer.phone || '').trim();
    const wa = whatsappNumber(phone);
    const busy = working.has(order.id);
    const items = Array.isArray(order.items) ? order.items : [];
    const discount = discountAmount(order);
    return `
      <article class="admin-order-request admin-card">
        <header class="admin-order-request__head">
          <div>
            <h2 class="admin-order-request__ref">${esc(orderReference(order))}</h2>
            <time class="admin-order-request__time">${esc(formatDate(order.createdAt))}</time>
          </div>
          <span class="admin-order-status admin-order-status--new">${esc(t('admin.orderRequestsPage.pending'))}</span>
        </header>
        <dl class="admin-order-request__facts">
          <div><dt>${esc(t('admin.orderRequestsPage.customer'))}</dt><dd dir="auto">${esc(customer.fullName || t('admin.unknownCustomer'))}</dd></div>
          <div>
            <dt>${esc(t('admin.orderRequestsPage.phone'))}</dt>
            <dd dir="ltr">${esc(phone || '—')}
              ${phone ? `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-copy-phone="${esc(phone)}">${esc(t('admin.orderRequestsPage.copyPhone'))}</button>` : ''}
              ${wa ? `<a class="admin-btn admin-btn--ghost admin-btn--sm" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">${esc(t('admin.orderRequestsPage.whatsapp'))}</a>` : ''}
            </dd>
          </div>
          <div class="admin-order-request__address"><dt>${esc(t('admin.orderRequestsPage.address'))}</dt><dd dir="auto">${esc([customer.address, customer.landmark].filter(Boolean).join(' · ') || '—')}${mapUrl ? ` <a href="${esc(mapUrl)}" target="_blank" rel="noopener noreferrer">${icon('i-pin')} ${esc(t('admin.orderOpenMaps'))}</a>` : ''}</dd></div>
        </dl>
        <div class="admin-order-request__items">
          <strong>${esc(t('admin.orderRequestsPage.items'))}</strong>
          <ul>${items.map((item) => `<li dir="auto">${esc(itemName(item))} <bdi>× ${esc(formatNumber(item.quantity || 0))}</bdi></li>`).join('')}</ul>
        </div>
        <dl class="admin-order-request__totals">
          <div><dt>${esc(t('admin.orderRequestsPage.subtotal'))}</dt><dd>${esc(formatCurrency(order.subtotal || 0))}</dd></div>
          <div><dt>${esc(t('admin.orderRequestsPage.discount'))}</dt><dd>${esc(formatCurrency(discount))}</dd></div>
          <div class="admin-order-request__total"><dt>${esc(t('admin.orderRequestsPage.total'))}</dt><dd>${esc(formatCurrency(order.total ?? Number(order.subtotal || 0) - discount))}</dd></div>
        </dl>
        <footer class="admin-order-request__actions">
          <button class="admin-btn admin-btn--primary" type="button" data-request-action="confirm" data-request-id="${esc(order.id)}"${busy ? ' disabled' : ''}>${esc(t('admin.orderRequestsPage.confirm'))}</button>
          <button class="admin-btn admin-btn--danger" type="button" data-request-action="cancel" data-request-id="${esc(order.id)}"${busy ? ' disabled' : ''}>${esc(t('admin.orderRequestsPage.cancel'))}</button>
        </footer>
      </article>`;
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    loadError = null;
    render();
    unsubscribe = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        orders = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        loading = false;
        loadError = null;
        onPendingCount?.(pendingOrders(orders).length);
        render();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        loadError = error;
        onPendingCount?.(0);
        render();
      },
    );
  }

  async function changeStatus(orderId, status) {
    const order = orders.find((entry) => entry.id === orderId);
    if (!order || working.has(orderId) || !actorId) return;
    if (status === 'cancelled' && !window.confirm(t('admin.orderRequestsPage.cancelConfirm', {
      reference: orderReference(order),
    }))) return;
    working.add(orderId);
    render();
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedBy: actorId,
        updatedAt: serverTimestamp(),
        statusHistory: arrayUnion({
          status,
          changedBy: actorId,
          changedByName: actorName,
          changedAt: Timestamp.now(),
        }),
      });
      showToast(t(status === 'confirmed' ? 'admin.orderRequestsPage.confirmed' : 'admin.orderRequestsPage.cancelled'));
      try {
        await writeAdminActivity({
          user,
          type: 'order.statusChanged',
          targetId: orderId,
          description: `${orderReference(order)} — ${status}`,
        });
      } catch (error) {
        showToast(`${t('admin.activityPage.writeError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      }
    } catch (error) {
      showToast(`${t('admin.orderRequestsPage.updateError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      working.delete(orderId);
      render();
    }
  }

  async function copyPhone(phone) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(phone);
      else {
        const input = document.createElement('textarea');
        input.value = phone;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        try {
          if (!document.execCommand('copy')) throw new Error('clipboard-unavailable');
        } finally {
          input.remove();
        }
      }
      showToast(t('admin.orderRequestsPage.phoneCopied'));
    } catch {
      showToast(t('admin.orderRequestsPage.phoneCopyError'), 'error');
    }
  }

  root.addEventListener('click', (event) => {
    const refresh = event.target.closest('[data-request-refresh]');
    if (refresh) {
      startListener();
      return;
    }
    const copy = event.target.closest('[data-copy-phone]');
    if (copy) {
      copyPhone(copy.dataset.copyPhone);
      return;
    }
    const action = event.target.closest('[data-request-action]');
    if (action) changeStatus(action.dataset.requestId, action.dataset.requestAction === 'confirm' ? 'confirmed' : 'cancelled');
  });

  startListener();
  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
    },
  };
}
