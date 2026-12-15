import { formatOrderDate } from '../../../js/core/order-date.js';
import {
  Timestamp,
  arrayUnion,
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getLocale,
  t,
  toMillis,
} from '../i18n-admin.js';
import { identityOf } from '../auth-guard.js';
import { rankBestsellers, sameBestsellers } from '../../../js/core/bestsellers.js';
import { writeAdminActivity } from './activity-log.js';
import { emptyState, errorState, esc, icon, openDialog, showToast } from '../components/ui.js';
import { googleMapsUrl, normalizeLocation } from '../../../js/store/location.js';
import {
  filterOrders,
  newOrdersCount,
  orderReference,
  ORDER_STATUSES,
  statusId,
} from './order-utils.js';
import { hasPermission } from './admins-utils.js';
import { maskPersonal } from './customer-utils.js';

function customerOf(order) {
  const customer = order?.customer && typeof order.customer === 'object' ? order.customer : {};
  return {
    name: String(customer.fullName || '').trim(),
    phone: String(customer.phone || '').trim(),
    address: String(customer.address || '').trim(),
    landmark: String(customer.landmark || '').trim(),
    notes: String(customer.notes || '').trim(),
    location: normalizeLocation(customer.location),
  };
}

function orderTotal(order) {
  const total = Number(order?.total);
  if (Number.isFinite(total)) return total;
  const subtotal = Number(order?.subtotal);
  if (Number.isFinite(subtotal)) return subtotal;
  return (Array.isArray(order?.items) ? order.items : []).reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );
}

async function copyCoordinates(value) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const input = document.createElement('textarea');
      input.value = value;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      try {
        document.body.append(input);
        input.select();
        if (!document.execCommand('copy')) throw new Error('clipboard-unavailable');
      } finally {
        input.remove();
      }
    }
    showToast(t('admin.orderCoordinatesCopied'));
  } catch {
    showToast(t('admin.orderCoordinatesCopyFailed'), 'error');
  }
}

function statusLabel(status) {
  const match = ORDER_STATUSES.find((entry) => entry.id === statusId(status));
  return match ? t(match.key) : t('admin.orderStatusUnknown');
}

function statusPill(status) {
  const id = statusId(status);
  return `<span class="admin-order-status admin-order-status--${esc(id)}">${esc(statusLabel(status))}</span>`;
}

function statusSelect(order, scope) {
  const activeStatus = statusId(order.status);
  const current = ORDER_STATUSES.find((entry) => entry.id === activeStatus);
  const unknownOption =
    current || !order.status
      ? ''
      : `<option value="" selected disabled>${esc(t('admin.orderStatusUnknown'))}</option>`;
  return `
    <label class="visually-hidden" for="order-status-${scope}-${esc(order.id)}">
      ${esc(t('admin.orderChangeStatus', { reference: orderReference(order) }))}
    </label>
    <select
      class="admin-select admin-orders__status"
      id="order-status-${scope}-${esc(order.id)}"
      data-order-status
      data-order-id="${esc(order.id)}"
      aria-label="${esc(t('admin.orderChangeStatus', { reference: orderReference(order) }))}"
    >
      ${unknownOption}
      ${ORDER_STATUSES.map(
        (entry) =>
          `<option value="${entry.value}"${entry.id === activeStatus ? ' selected' : ''}>${esc(
            t(entry.key),
          )}</option>`,
      ).join('')}
    </select>`;
}

function itemName(item) {
  const preferred = getLocale() === 'ar' ? item?.nameAr : item?.nameEn;
  return String(preferred || item?.name || item?.nameEn || item?.nameAr || item?.productId || '—');
}

function locationMarkup(location) {
  const url = googleMapsUrl(location);
  if (!url) return '';
  const coordinates = `${location.lat},${location.lng}`;
  return `
    <div class="admin-order-location">
      ${icon('i-pin')}
      <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t('admin.orderOpenMaps'))}</a>
      <code dir="ltr">${esc(coordinates)}</code>
      <button class="admin-order-location__copy" type="button" data-copy-coordinates="${esc(
        coordinates,
      )}">${esc(t('admin.orderCopyCoordinates'))}</button>
    </div>`;
}

function orderDayText(order) {
  const value = String(order?.requestedDate || '');
  if (!value) return t('admin.orderDayNone');
  return formatOrderDate(value, 'ar') + ' · ' + value;
}

export function mountOrders(container, ctx = {}) {
  let orders = [];
  let loading = true;
  let listenerError = null;
  let selectedStatus = 'all';
  let selectedDate = 'all';
  let search = typeof ctx.getQuery === 'function' ? String(ctx.getQuery() || '') : '';
  /* Phone, address and the map pin are personal data: the account needs the
     permission, the owner always has it. */
  const canSeePersonalData = hasPermission(ctx.access, 'personal-data');
  const personal = (value) => maskPersonal(value, { allowed: canSeePersonalData });
  let unsubscribe = null;
  let detailClose = null;
  let detailOverlay = null;
  let selectedOrderId = null;
  let destroyed = false;
  const changingOrders = new Set();
  let bestsellersChecked = false;
  const user = ctx.user || null;
  const actorId = user?.uid || '';
  const actorName =
    String(ctx.profile?.fullName || user?.displayName || '').trim() || identityOf(user);

  /** Keeps the published bestsellers summary in step with the real orders. */
  async function syncBestsellers(list) {
    if (bestsellersChecked) return;
    bestsellersChecked = true;
    try {
      const settingsRef = doc(db, 'storeSettings', 'site');
      const snapshot = await getDoc(settingsRef);
      const stored = snapshot.exists() ? snapshot.data()?.bestsellers : null;
      const next = rankBestsellers(list);
      if (sameBestsellers(stored, next)) return;
      await setDoc(settingsRef, { bestsellers: next, bestsellersUpdatedAt: serverTimestamp() }, { merge: true });
    } catch (error) {
      console.warn('Bestsellers could not be summarised', error);
    }
  }

  function updateNewCount() {
    ctx.onNewCount?.(listenerError ? 0 : newOrdersCount(orders));
  }

  function startListener() {
    unsubscribe?.();
    loading = true;
    listenerError = null;
    render();
    const ordersQuery = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        if (destroyed) return;
        orders = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        loading = false;
        listenerError = null;
        updateNewCount();
        render();
        syncBestsellers(orders);
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        listenerError = error;
        updateNewCount();
        render();
      },
    );
  }

  function statusOptions() {
    return `<option value="all"${selectedStatus === 'all' ? ' selected' : ''}>${esc(
      t('admin.ordersStatusAll'),
    )}</option>${ORDER_STATUSES.map(
      (entry) =>
        `<option value="${entry.id}"${entry.id === selectedStatus ? ' selected' : ''}>${esc(
          t(entry.key),
        )}</option>`,
    ).join('')}`;
  }

  function dateOptions() {
    return [
      ['all', 'admin.ordersDateAll'],
      ['today', 'admin.ordersDateToday'],
      ['7', 'admin.ordersDateLast7'],
    ]
      .map(
        ([value, key]) =>
          `<option value="${value}"${selectedDate === value ? ' selected' : ''}>${esc(t(key))}</option>`,
      )
      .join('');
  }

  function introMarkup(visibleCount) {
    return `
      <section class="admin-page-intro admin-orders__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-receipt')} ${esc(t('admin.orders'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.ordersIntro'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.ordersLiveNote'))}</p>
        </div>
        <div class="admin-orders__toolbar">
          <label class="admin-field admin-field--inline">
            <span class="admin-field__label">${esc(t('admin.ordersStatusFilter'))}</span>
            <select class="admin-select" data-orders-filter="status">${statusOptions()}</select>
          </label>
          <label class="admin-field admin-field--inline">
            <span class="admin-field__label">${esc(t('admin.ordersDateFilter'))}</span>
            <select class="admin-select" data-orders-filter="date">${dateOptions()}</select>
          </label>
          <span class="admin-orders__count">${esc(formatNumber(visibleCount))} ${esc(
            t('admin.ordersCount'),
          )}</span>
        </div>
      </section>`;
  }

  function loadingMarkup() {
    return `
      <div class="admin-orders__loading" role="status" aria-live="polite">
        <span class="admin-spinner" aria-hidden="true"></span>
        <span>${esc(t('admin.ordersLoading'))}</span>
      </div>`;
  }

  function listenerErrorMarkup() {
    const code = listenerError?.code ? ` (${esc(listenerError.code)})` : '';
    return errorState({
      title: t('admin.ordersErrorTitle'),
      text: `${t('admin.ordersErrorText')}${code}`,
      actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-orders-retry>${icon(
        'i-refresh',
      )} ${esc(t('admin.retryLoad'))}</button>`,
    });
  }

  function orderRows(visibleOrders) {
    return visibleOrders
      .map((order) => {
        const customer = customerOf(order);
        const payment =
          order.paymentMethod === 'confirm-with-team'
            ? t('admin.paymentCod')
            : String(order.paymentMethod || '—');
        return `
          <tr>
            <td>
              <span class="admin-table__ref">${esc(orderReference(order))}</span>
              <span class="admin-order-channel admin-order-channel--${esc(order.channel || 'website')}">${esc(
                order.channel === 'whatsapp' ? t('admin.channelWhatsapp') : t('admin.channelWebsite'),
              )}</span>
              ${
                customer.location
                  ? `<span class="admin-orders__location-pin" role="img" aria-label="${esc(
                      t('admin.orderHasLocation'),
                    )}" title="${esc(t('admin.orderHasLocation'))}">${icon('i-pin')}</span>`
                  : ''
              }
            </td>
            <td>
              <span class="admin-table__customer">
                <strong>${esc(customer.name || t('admin.unknownCustomer'))}</strong>
                ${customer.phone ? `<span dir="auto">${esc(personal(customer.phone))}</span>` : ''}
              </span>
            </td>
            <td><span class="admin-orders__total">${esc(formatCurrency(orderTotal(order)))}</span></td>
            <td><span class="admin-orders__payment">${esc(payment)}</span></td>
            <td>${statusSelect(order, 'list')}</td>
            <td><time class="admin-orders__time">${esc(formatDate(order.createdAt))}</time></td>
            <td class="admin-table__action">
              <button
                class="admin-btn admin-btn--ghost admin-btn--sm"
                type="button"
                data-order-details="${esc(order.id)}"
              >${esc(t('admin.viewDetails'))}</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  function listMarkup(visibleOrders) {
    if (loading) return loadingMarkup();
    if (listenerError) return listenerErrorMarkup();
    if (!orders.length) {
      return emptyState({
        iconName: 'i-inbox',
        title: t('admin.ordersEmptyTitle'),
        text: t('admin.ordersEmptyText'),
      });
    }
    if (!visibleOrders.length) {
      return emptyState({
        iconName: 'i-search',
        title: t('admin.ordersNoMatches'),
        text: '',
      });
    }

    return `
      <div class="admin-table-wrap admin-orders__table-wrap">
        <table class="admin-table admin-orders__table">
          <caption class="visually-hidden">${esc(t('admin.orders'))}</caption>
          <thead>
            <tr>
              <th scope="col">${esc(t('admin.tableReference'))}</th>
              <th scope="col">${esc(t('admin.tableCustomer'))}</th>
              <th scope="col">${esc(t('admin.tableTotal'))}</th>
              <th scope="col">${esc(t('admin.orderPayment'))}</th>
              <th scope="col">${esc(t('admin.tableStatus'))}</th>
              <th scope="col">${esc(t('admin.tableDate'))}</th>
              <th scope="col" class="admin-table__action">${esc(t('admin.tableAction'))}</th>
            </tr>
          </thead>
          <tbody>${orderRows(visibleOrders)}</tbody>
        </table>
      </div>`;
  }

  function render() {
    if (destroyed) return;
    const visibleOrders = filterOrders(orders, {
      status: selectedStatus,
      date: selectedDate,
      search,
    });
    container.innerHTML = `${introMarkup(visibleOrders.length)}
      <section class="admin-section admin-orders__section">
        ${listMarkup(visibleOrders)}
      </section>`;
    renderDrawer();
  }

  function detailItems(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    if (!items.length) {
      return `<p class="admin-order-detail__muted">${esc(t('admin.ordersItemsMissing'))}</p>`;
    }
    return `
      <div class="admin-order-detail__items-wrap">
        <table class="admin-order-detail__items">
          <thead>
            <tr>
              <th scope="col">${esc(t('admin.orderItemsTitle'))}</th>
              <th scope="col">${esc(t('admin.priceShort'))}</th>
              <th scope="col">${esc(t('admin.quantityShort'))}</th>
              <th scope="col">${esc(t('admin.tableTotal'))}</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map((item) => {
                const quantity = Number(item.quantity) || 0;
                const price = Number(item.price) || 0;
                const lineTotal = Number.isFinite(Number(item.lineTotal))
                  ? Number(item.lineTotal)
                  : price * quantity;
                return `<tr>
                  <td>${esc(itemName(item))}</td>
                  <td>${esc(formatCurrency(price))}</td>
                  <td>${esc(formatNumber(quantity))}</td>
                  <td>${esc(formatCurrency(lineTotal))}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`;
  }

  function historyMarkup(order) {
    const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
    history.sort((a, b) => toMillis(a.changedAt) - toMillis(b.changedAt));
    const rows = [
      `<li class="admin-order-history__item">
        <span class="admin-order-history__dot" aria-hidden="true"></span>
        <span class="admin-order-history__body">
          <strong>${esc(t('admin.orderPlaced'))}</strong>
          <time>${esc(formatDate(order.createdAt))}</time>
        </span>
      </li>`,
      ...history.map(
        (entry) => `<li class="admin-order-history__item">
          <span class="admin-order-history__dot" aria-hidden="true"></span>
          <span class="admin-order-history__body">
            <strong>${esc(statusLabel(entry.status))}</strong>
            <span>${esc(t('admin.orderChangedBy', { name: entry.changedByName || entry.changedBy || '—' }))}</span>
            <time>${esc(formatDate(entry.changedAt))}</time>
          </span>
        </li>`,
      ),
    ];
    return `<ol class="admin-order-history">${rows.join('')}</ol>`;
  }

  function detailBody(order) {
    const customer = customerOf(order);
    const payment =
      order.paymentMethod === 'confirm-with-team'
        ? t('admin.paymentCod')
        : String(order.paymentMethod || '—');
    const subtotal = Number.isFinite(Number(order.subtotal))
      ? Number(order.subtotal)
      : orderTotal(order);
    const deliveryFee = Number(order.deliveryFee);
    return `
      <div class="admin-order-detail" data-order-detail-body>
        <header class="admin-order-detail__receipt-head">
          <span class="admin-order-detail__brand">ROLLA <span>DESSERTS</span></span>
          <span class="admin-order-detail__reference">${esc(orderReference(order))}</span>
          <time>${esc(formatDate(order.createdAt))}</time>
        </header>

        <section class="admin-order-detail__section">
          <div class="admin-order-detail__status-row">
            <div>
              <span class="admin-order-detail__label">${esc(t('admin.tableStatus'))}</span>
              ${statusPill(order.status)}
            </div>
            ${statusSelect(order, 'detail')}
          </div>
        </section>

        <section class="admin-order-detail__section">
          <h3>${esc(t('admin.orderCustomerTitle'))}</h3>
          <dl class="admin-order-detail__facts">
            <div><dt>${esc(t('admin.tableCustomer'))}</dt><dd>${esc(customer.name || '—')}</dd></div>
            <div><dt>${esc(t('admin.customerPhone'))}</dt><dd dir="auto">${esc(personal(customer.phone) || '—')}</dd></div>
            <div><dt>${esc(t('admin.customerAddress'))}</dt><dd>${esc(
              customer.address ? personal(customer.address) : '—',
            )}${canSeePersonalData ? '' : ` <span class="admin-personal-hidden">${esc(
              t('admin.personalDataHidden'),
            )}</span>`}</dd></div>
            <div><dt>${esc(t('admin.orderDay'))}</dt><dd>${esc(orderDayText(order))}</dd></div>
            <div><dt>${esc(t('admin.orderLandmark'))}</dt><dd>${esc(customer.landmark || '—')}</dd></div>
            <div><dt>${esc(t('admin.orderPayment'))}</dt><dd>${esc(payment)}</dd></div>
            <div><dt>${esc(t('admin.orderNotes'))}</dt><dd>${esc(customer.notes || '—')}</dd></div>
          </dl>
        </section>

        ${
          customer.location
            ? `<section class="admin-order-detail__section">
                <h3>${esc(t('admin.orderLocation'))}</h3>
                ${locationMarkup(customer.location)}
              </section>`
            : ''
        }

        <section class="admin-order-detail__section">
          <h3>${esc(t('admin.orderItemsTitle'))}</h3>
          ${detailItems(order)}
          <dl class="admin-order-detail__totals">
            <div><dt>${esc(t('admin.orderSubtotal'))}</dt><dd>${esc(formatCurrency(subtotal))}</dd></div>
            ${
              Number.isFinite(deliveryFee)
                ? `<div><dt>${esc(t('admin.orderDelivery'))}</dt><dd>${esc(formatCurrency(deliveryFee))}</dd></div>`
                : ''
            }
            <div class="admin-order-detail__grand-total">
              <dt>${esc(t('admin.tableTotal'))}</dt><dd>${esc(formatCurrency(orderTotal(order)))}</dd>
            </div>
          </dl>
        </section>

        <section class="admin-order-detail__section">
          <h3>${esc(t('admin.orderHistory'))}</h3>
          ${historyMarkup(order)}
        </section>
      </div>`;
  }

  function renderDrawer() {
    if (!detailOverlay || !selectedOrderId) return;
    const order = orders.find((entry) => entry.id === selectedOrderId);
    if (!order) {
      detailClose?.();
      return;
    }
    const focusedId =
      detailOverlay.contains(document.activeElement) && document.activeElement instanceof HTMLElement
        ? document.activeElement.id
        : '';
    const body = detailOverlay.querySelector('[data-order-detail-body]');
    if (body) body.outerHTML = detailBody(order);
    if (focusedId) document.getElementById(focusedId)?.focus({ preventScroll: true });
    const title = detailOverlay.querySelector('.admin-modal__title');
    const subtitle = detailOverlay.querySelector('.admin-modal__sub');
    const closeButton = detailOverlay.querySelector('[data-dialog-close]');
    const printButton = detailOverlay.querySelector('[data-order-print]');
    if (title) title.textContent = t('admin.orderDetailsTitle');
    if (subtitle) subtitle.textContent = orderReference(order);
    if (closeButton) closeButton.setAttribute('aria-label', t('admin.closeDialog'));
    if (printButton) {
      printButton.innerHTML = `${icon('i-receipt')} ${esc(t('admin.orderPrint'))}`;
    }
  }

  function openDetails(orderId) {
    const order = orders.find((entry) => entry.id === orderId);
    if (!order) return;
    detailClose?.();
    selectedOrderId = order.id;
    detailClose = openDialog({
      title: t('admin.orderDetailsTitle'),
      subtitle: orderReference(order),
      className: 'admin-modal--drawer',
      bodyHtml: detailBody(order),
      footerHtml: `<button class="admin-btn admin-btn--ghost" type="button" data-order-print>${icon(
        'i-receipt',
      )} ${esc(t('admin.orderPrint'))}</button>`,
      onClose: () => {
        detailClose = null;
        detailOverlay = null;
        selectedOrderId = null;
      },
    });
    detailOverlay = document.querySelector('.admin-modal--drawer');
    detailOverlay?.addEventListener('click', (event) => {
      if (event.target.closest('[data-order-print]')) window.print();
      const copyButton = event.target.closest('[data-copy-coordinates]');
      if (copyButton) copyCoordinates(copyButton.dataset.copyCoordinates);
    });
    detailOverlay?.addEventListener('change', handleStatusChange);
  }

  async function changeStatus(orderId, nextStatus, select) {
    const order = orders.find((entry) => entry.id === orderId);
    const target = ORDER_STATUSES.find((entry) => entry.value === nextStatus);
    if (!order || !target || statusId(order.status) === target.id || changingOrders.has(orderId)) {
      render();
      return;
    }
    if (target.id === 'cancelled' && !window.confirm(t('admin.orderCancelConfirm', {
      reference: orderReference(order),
    }))) {
      render();
      return;
    }
    if (!actorId) {
      render();
      showToast(t('admin.ordersUpdateError'), 'error');
      return;
    }

    changingOrders.add(orderId);
    if (select) select.disabled = true;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: target.value,
        updatedBy: actorId,
        updatedAt: serverTimestamp(),
        statusHistory: arrayUnion({
          status: target.value,
          changedBy: actorId,
          changedByName: actorName,
          changedAt: Timestamp.now(),
        }),
      });
      showToast(t('admin.ordersUpdateSuccess'));
      try {
        await writeAdminActivity({
          user,
          type: 'order.statusChanged',
          targetId: orderId,
          description: `${orderReference(order)} — ${target.value}`,
        });
      } catch (activityError) {
        showToast(`${t('admin.activityPage.writeError')}${activityError?.code ? ` (${activityError.code})` : ''}`, 'error');
      }
    } catch (error) {
      const code = error?.code ? ` (${error.code})` : '';
      showToast(`${t('admin.ordersUpdateError')}${code}`, 'error');
    } finally {
      changingOrders.delete(orderId);
      render();
    }
  }

  function handleStatusChange(event) {
    const select = event.target.closest('[data-order-status]');
    if (!select) {
      const filter = event.target.closest('[data-orders-filter]');
      if (!filter) return;
      if (filter.dataset.ordersFilter === 'status') selectedStatus = filter.value;
      if (filter.dataset.ordersFilter === 'date') selectedDate = filter.value;
      render();
      return;
    }
    changeStatus(select.dataset.orderId, select.value, select);
  }

  container.addEventListener('click', (event) => {
    const details = event.target.closest('[data-order-details]');
    if (details) {
      openDetails(details.dataset.orderDetails);
      return;
    }
    if (event.target.closest('[data-orders-retry]')) startListener();
  });

  container.addEventListener('change', handleStatusChange);

  startListener();

  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
      detailClose?.();
    },
    setQuery(value) {
      search = String(value || '');
      render();
    },
    relabel() {
      render();
    },
  };
}
