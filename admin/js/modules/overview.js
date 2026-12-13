/**
 * ROLLA DESSERTS — Module 01 · Overview.
 *
 * Reads real Firestore data only. There is no sample or placeholder data in
 * this module: if a collection cannot be read, its figures show "—" and a
 * warning explains which source failed.
 */

import { getAllOrders, orderTotal } from '../../../js/store/auth.js';
import {
  getCollection,
  getDocument,
  messagesRef,
  storeSettingsRef,
  usersRef,
} from '../../../js/core/firestore.js';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatTime,
  statusMeta,
  t,
  toMillis,
} from '../i18n-admin.js';
import {
  emptyState,
  errorState,
  esc,
  icon,
  openDialog,
  statusBadge,
} from '../components/ui.js';

const RECENT_LIMIT = 8;
const RANGE_OPTIONS = [
  { value: 'all', key: 'admin.rangeAll' },
  { value: '7', key: 'admin.range7' },
  { value: '30', key: 'admin.range30' },
  { value: 'month', key: 'admin.rangeMonth' },
];
const STATUS_ORDER = ['pending', 'review', 'accepted', 'completed', 'cancelled'];

function isUnreadMessage(message) {
  if (!message || typeof message !== 'object') return false;
  if (message.read === false || message.isRead === false || message.unread === true) return true;
  const status = String(message.status || '').toLowerCase();
  return status === 'unread' || status === 'new';
}

function countStatuses(orders) {
  const counts = {
    pending: 0,
    review: 0,
    accepted: 0,
    completed: 0,
    cancelled: 0,
    unknown: 0,
  };
  for (const order of orders) {
    counts[statusMeta(order.status).tone] += 1;
  }
  return counts;
}

function referenceOf(order) {
  return order.reference || `#${String(order.id || '').slice(0, 8).toUpperCase()}`;
}

function customerOf(order) {
  const customer = order && order.customer && typeof order.customer === 'object' ? order.customer : {};
  return {
    name: String(customer.fullName || '').trim(),
    phone: String(customer.phone || '').trim(),
    address: String(customer.address || '').trim(),
    landmark: String(customer.landmark || '').trim(),
    notes: String(customer.notes || '').trim(),
  };
}

export function mountOverview(container, ctx = {}) {
  let data = null;
  let loading = true;
  let range = 'all';
  let query = typeof ctx.getQuery === 'function' ? String(ctx.getQuery() || '') : '';
  let destroyed = false;
  let requestId = 0;
  const listeners = new AbortController();

  /* ------------------------------------------------------------- data */

  function inRange(order) {
    if (range === 'all') return true;
    const millis = toMillis(order.createdAt);
    if (!millis) return false;
    const now = Date.now();
    if (range === '7') return millis >= now - 7 * 24 * 60 * 60 * 1000;
    if (range === '30') return millis >= now - 30 * 24 * 60 * 60 * 1000;
    if (range === 'month') {
      const start = new Date();
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      return millis >= start.getTime();
    }
    return true;
  }

  function matchesQuery(order) {
    if (!query) return true;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    const customer = customerOf(order);
    const haystack = [
      referenceOf(order),
      order.id,
      customer.name,
      customer.phone,
      t(statusMeta(order.status).key),
    ];
    return haystack.some((value) => String(value || '').toLowerCase().includes(needle));
  }

  function sortedDesc(orders) {
    return [...orders].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }

  async function load() {
    const run = (requestId += 1);
    loading = true;
    render();

    const results = await Promise.allSettled([
      getAllOrders(),
      getDocument(storeSettingsRef, 'site'),
      getCollection(usersRef),
      getCollection(messagesRef),
    ]);

    if (destroyed || run !== requestId) return;

    const errors = [];
    const pick = (result, labelKey) => {
      if (result.status === 'fulfilled') {
        return Array.isArray(result.value) ? result.value : [];
      }
      errors.push(labelKey);
      return null;
    };

    // The live catalogue is published inside storeSettings/site.content,
    // not in the legacy `products` collection.
    const siteFailed = results[1].status === 'rejected';
    if (siteFailed) errors.push('admin.storeContent');
    const site = siteFailed ? null : results[1].value;
    const dishes =
      site && site.content && Array.isArray(site.content.dishes) ? site.content.dishes : null;

    data = {
      orders: pick(results[0], 'admin.orders'),
      products: dishes,
      siteError: siteFailed,
      users: pick(results[2], 'admin.customers'),
      messages: pick(results[3], 'admin.messages'),
      errors,
      loadedAt: Date.now(),
    };
    loading = false;
    render();

    if (data.messages) {
      const unread = data.messages.filter(isUnreadMessage).length;
      ctx.onUnread?.(unread);
    }
  }

  /* ---------------------------------------------------------- fragments */

  function rangeOptionsMarkup() {
    return RANGE_OPTIONS.map(
      (option) =>
        `<option value="${option.value}"${option.value === range ? ' selected' : ''}>${esc(
          t(option.key),
        )}</option>`,
    ).join('');
  }

  function statCard({ labelKey, value, tone = '', money = false, hint = '' }) {
    const display =
      value === null || value === undefined
        ? '—'
        : money
          ? formatCurrency(value)
          : formatNumber(value);
    return `
      <article class="admin-stat${tone ? ` admin-stat--${tone}` : ''}">
        <p class="admin-stat__label">${esc(t(labelKey))}</p>
        <p class="admin-stat__value${money ? ' admin-stat__value--money' : ''}">${esc(display)}</p>
        ${hint ? `<p class="admin-stat__hint">${esc(hint)}</p>` : ''}
      </article>`;
  }

  function skeletonCard() {
    return `
      <div class="admin-stat">
        <div class="admin-skeleton admin-skeleton--label"></div>
        <div class="admin-skeleton admin-skeleton--value"></div>
      </div>`;
  }

  function noticeMarkup() {
    if (!data || !data.errors.length) return '';
    return `
      <div class="admin-notice" role="status">
        ${icon('i-alert')}
        <div class="admin-notice__body">
          <strong>${esc(t('admin.loadErrorTitle'))}</strong>
          <p>${esc(t('admin.loadErrorText'))}</p>
          <ul>${data.errors.map((key) => `<li>${esc(t(key))}</li>`).join('')}</ul>
          <div class="admin-state__actions">
            <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-ov-retry>
              ${icon('i-refresh')} ${esc(t('admin.retryLoad'))}
            </button>
          </div>
        </div>
      </div>`;
  }

  function introMarkup() {
    const updated =
      data && !loading
        ? ` · ${esc(t('admin.lastUpdated'))} ${esc(formatTime(data.loadedAt))}`
        : '';
    return `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-grid')} ${esc(t('admin.overview'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.overviewSub'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.liveDataNote'))}${updated}</p>
        </div>
        <div class="admin-toolbar">
          <label class="admin-toolbar__label" for="ovRange">${esc(t('admin.rangeLabel'))}</label>
          <select class="admin-select" id="ovRange">${rangeOptionsMarkup()}</select>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-ov-refresh>
            ${icon('i-refresh')} ${esc(t('admin.refresh'))}
          </button>
        </div>
      </section>`;
  }

  function skeletonMarkup() {
    return `
      <section class="admin-section">
        <div class="admin-section__head">
          <h2 class="admin-section__title">${esc(t('admin.kpiOrders'))}</h2>
        </div>
        <div class="admin-stat-grid">${skeletonCard().repeat(6)}</div>
      </section>
      <section class="admin-section">
        <div class="admin-section__head">
          <h2 class="admin-section__title">${esc(t('admin.kpiStore'))}</h2>
        </div>
        <div class="admin-stat-grid">${skeletonCard().repeat(4)}</div>
      </section>
      <div class="admin-grid admin-grid--split">
        <div class="admin-panel">
          <div class="admin-panel__head">
            <div>
              <h2 class="admin-panel__title">${esc(t('admin.orderStatusTitle'))}</h2>
              <p class="admin-panel__sub">${esc(t('admin.orderStatusSub'))}</p>
            </div>
          </div>
          <div class="admin-panel__body">
            ${'<div class="admin-skeleton admin-skeleton--row"></div>'.repeat(5)}
          </div>
        </div>
        <div class="admin-panel">
          <div class="admin-panel__head">
            <div>
              <h2 class="admin-panel__title">${esc(t('admin.recentOrdersTitle'))}</h2>
              <p class="admin-panel__sub">${esc(t('admin.recentOrdersSub'))}</p>
            </div>
          </div>
          <div class="admin-panel__body admin-panel__body--flush">
            ${'<div class="admin-skeleton admin-skeleton--row"></div>'.repeat(6)}
          </div>
        </div>
      </div>`;
  }

  function statusPanelMarkup(rangeOrders) {
    if (!data || data.orders === null) {
      return errorState({
        title: t('admin.loadErrorTitle'),
        text: t('admin.loadErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-ov-retry>${icon(
          'i-refresh',
        )} ${esc(t('admin.retryLoad'))}</button>`,
      });
    }

    if (!rangeOrders.length) {
      return emptyState({
        iconName: 'i-inbox',
        title: t('admin.emptyOrdersTitle'),
        text: t('admin.emptyOrdersText'),
      });
    }

    const counts = countStatuses(rangeOrders);
    const tones = counts.unknown > 0 ? [...STATUS_ORDER, 'unknown'] : STATUS_ORDER;
    const total = rangeOrders.length;

    return `
      <div class="admin-status-list">
        ${tones
          .map((tone) => {
            const count = counts[tone];
            const percent = total ? Math.round((count / total) * 100) : 0;
            return `
              <div class="admin-status-row">
                <span class="admin-status-row__label">
                  <span class="admin-status-row__dot admin-status-row__dot--${tone}"></span>
                  ${esc(t(statusMeta(tone).key))}
                </span>
                <span class="admin-status-row__track" role="presentation">
                  <span class="admin-status-row__fill" style="width: ${percent}%"></span>
                </span>
                <span class="admin-status-row__value">${esc(formatNumber(count))}</span>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function ordersTableMarkup(rangeOrders) {
    if (!data || data.orders === null) {
      return errorState({
        title: t('admin.loadErrorTitle'),
        text: t('admin.loadErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-ov-retry>${icon(
          'i-refresh',
        )} ${esc(t('admin.retryLoad'))}</button>`,
      });
    }

    if (!data.orders.length) {
      return emptyState({
        iconName: 'i-inbox',
        title: t('admin.emptyOrdersTitle'),
        text: t('admin.emptyOrdersText'),
      });
    }

    const visible = rangeOrders.filter(matchesQuery);
    if (!visible.length) {
      return emptyState({
        iconName: 'i-search',
        title: query ? t('admin.searchNoResults') : t('admin.emptyRangeTitle'),
        text: query ? '' : t('admin.emptyRangeText'),
        actions: query
          ? `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-ov-clear-search>${esc(
              t('admin.clearSearch'),
            )}</button>`
          : '',
      });
    }

    const rows = sortedDesc(visible)
      .slice(0, RECENT_LIMIT)
      .map((order) => {
        const customer = customerOf(order);
        const name = customer.name || t('admin.unknownCustomer');
        return `
          <tr>
            <td><span class="admin-table__ref">${esc(referenceOf(order))}</span></td>
            <td>
              <span class="admin-table__customer">
                <strong>${esc(name)}</strong>
                ${customer.phone ? `<span>${esc(customer.phone)}</span>` : ''}
              </span>
            </td>
            <td><span class="admin-table__date">${esc(formatDate(order.createdAt))}</span></td>
            <td><span class="admin-table__total">${esc(formatCurrency(orderTotal(order)))}</span></td>
            <td>${statusBadge(order.status)}</td>
            <td class="admin-table__action">
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-order-id="${esc(
                order.id,
              )}">${esc(t('admin.viewDetails'))}</button>
            </td>
          </tr>`;
      })
      .join('');

    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <caption class="visually-hidden">${esc(t('admin.recentOrdersTitle'))}</caption>
          <thead>
            <tr>
              <th scope="col">${esc(t('admin.tableReference'))}</th>
              <th scope="col">${esc(t('admin.tableCustomer'))}</th>
              <th scope="col">${esc(t('admin.tableDate'))}</th>
              <th scope="col">${esc(t('admin.tableTotal'))}</th>
              <th scope="col">${esc(t('admin.tableStatus'))}</th>
              <th scope="col" class="admin-table__action">${esc(t('admin.tableAction'))}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function bodyMarkup() {
    if (loading || !data) return skeletonMarkup();

    const orders = data.orders;
    const rangeOrders = orders ? sortedDesc(orders.filter(inRange)) : [];
    const counts = orders ? countStatuses(rangeOrders) : null;

    const revenue = orders
      ? rangeOrders
          .filter((order) => {
            const tone = statusMeta(order.status).tone;
            return tone === 'accepted' || tone === 'completed';
          })
          .reduce((sum, order) => sum + Number(orderTotal(order) || 0), 0)
      : null;

    const totalMessages = data.messages ? data.messages.length : null;
    const unread = data.messages
      ? data.messages.filter(isUnreadMessage).length
      : null;

    return `
      <section class="admin-section">
        <div class="admin-section__head">
          <h2 class="admin-section__title">${esc(t('admin.kpiOrders'))}</h2>
          <span class="admin-section__meta">${
            counts ? `${esc(formatNumber(rangeOrders.length))} ${esc(t('admin.ordersUnit'))}` : '—'
          }</span>
        </div>
        <div class="admin-stat-grid admin-stat-grid--orders">
          ${statCard({
            labelKey: 'admin.totalOrders',
            value: counts ? rangeOrders.length : null,
            hint: counts && rangeOrders.length === 0 ? t('admin.noOrdersYet') : '',
          })}
          ${statCard({
            labelKey: 'admin.newOrders',
            value: counts ? counts.pending : null,
            tone: 'warning',
          })}
          ${statCard({
            labelKey: 'admin.underReview',
            value: counts ? counts.review : null,
            tone: 'info',
          })}
          ${statCard({
            labelKey: 'admin.acceptedOrders',
            value: counts ? counts.accepted : null,
            tone: 'gold',
          })}
          ${statCard({
            labelKey: 'admin.completedOrders',
            value: counts ? counts.completed : null,
            tone: 'success',
          })}
          ${statCard({
            labelKey: 'admin.cancelledOrders',
            value: counts ? counts.cancelled : null,
            tone: 'red',
          })}
        </div>
      </section>

      <section class="admin-section">
        <div class="admin-section__head">
          <h2 class="admin-section__title">${esc(t('admin.kpiStore'))}</h2>
        </div>
        <div class="admin-stat-grid">
          ${statCard({
            labelKey: 'admin.confirmedRevenue',
            value: revenue,
            money: true,
            tone: 'gold',
            hint: t('admin.confirmedRevenueHint'),
          })}
          ${statCard({
            labelKey: 'admin.totalProducts',
            value: data.products ? data.products.length : null,
            hint: data.products
              ? `${formatNumber(data.products.length)} ${t('admin.productsUnit')}`
              : data.siteError
                ? ''
                : t('admin.noPublishedContent'),
          })}
          ${statCard({
            labelKey: 'admin.totalCustomers',
            value: data.users ? data.users.length : null,
            hint: data.users
              ? `${formatNumber(data.users.length)} ${t('admin.customersUnit')}`
              : '',
          })}
          ${statCard({
            labelKey: 'admin.unreadMessages',
            value: unread,
            tone: unread > 0 ? 'info' : '',
            hint: totalMessages === null
              ? ''
              : `${formatNumber(totalMessages)} ${t('admin.messagesUnit')}`,
          })}
        </div>
      </section>

      <div class="admin-grid admin-grid--split">
        <div class="admin-panel">
          <div class="admin-panel__head">
            <div>
              <h2 class="admin-panel__title">${esc(t('admin.orderStatusTitle'))}</h2>
              <p class="admin-panel__sub">${esc(t('admin.orderStatusSub'))}</p>
            </div>
          </div>
          <div class="admin-panel__body">${statusPanelMarkup(rangeOrders)}</div>
        </div>

        <div class="admin-panel">
          <div class="admin-panel__head">
            <div>
              <h2 class="admin-panel__title">${esc(t('admin.recentOrdersTitle'))}</h2>
              <p class="admin-panel__sub">${esc(t('admin.recentOrdersSub'))}</p>
            </div>
            <span class="admin-section__meta">${
              orders
                ? `${esc(formatNumber(rangeOrders.length))} ${esc(t('admin.ordersUnit'))}`
                : '—'
            }</span>
          </div>
          <div class="admin-panel__body admin-panel__body--flush">
            ${ordersTableMarkup(rangeOrders)}
          </div>
        </div>
      </div>`;
  }

  function render() {
    if (destroyed) return;
    container.innerHTML = `${introMarkup()}${noticeMarkup()}<div>${bodyMarkup()}</div>`;
  }

  /* -------------------------------------------------------- order dialog */

  function itemName(item) {
    const locale = document.documentElement.lang;
    const preferred = locale === 'ar' ? item.nameAr : item.nameEn;
    return String(preferred || item.name || item.nameEn || item.nameAr || '—');
  }

  function openOrder(order) {
    const customer = customerOf(order);
    const items = Array.isArray(order.items) ? order.items : [];
    const subtotal = Number.isFinite(order.subtotal)
      ? order.subtotal
      : items.reduce(
          (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
          0,
        );
    const delivery = Number.isFinite(order.deliveryFee) ? order.deliveryFee : null;
    const total = orderTotal(order);
    const payment =
      !order.paymentMethod || order.paymentMethod === 'confirm-with-team'
        ? t('admin.paymentCod')
        : String(order.paymentMethod);

    const itemRows = items.length
      ? items
          .map((item) => {
            const quantity = Number(item.quantity || 0);
            const price = Number(item.price || 0);
            const lineTotal = Number.isFinite(item.lineTotal)
              ? item.lineTotal
              : price * quantity;
            return `
              <tr>
                <td>${esc(itemName(item))}</td>
                <td>${esc(formatNumber(quantity))}</td>
                <td>${esc(formatCurrency(price))}</td>
                <td>${esc(formatCurrency(lineTotal))}</td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="4">${esc(t('admin.noData'))}</td></tr>`;

    const address = [customer.address, customer.landmark].filter(Boolean).join(' — ');

    const body = `
      <div class="admin-detail-grid">
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.tableCustomer'))}</p>
          <p class="admin-detail__value">${esc(customer.name || t('admin.unknownCustomer'))}</p>
        </div>
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.customerPhone'))}</p>
          <p class="admin-detail__value admin-detail__value--phone">${esc(customer.phone || '—')}</p>
        </div>
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.tableDate'))}</p>
          <p class="admin-detail__value">${esc(formatDate(order.createdAt))}</p>
        </div>
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.tableStatus'))}</p>
          <p class="admin-detail__value">${statusBadge(order.status)}</p>
        </div>
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.customerAddress'))}</p>
          <p class="admin-detail__value admin-detail__value--muted">${esc(address || '—')}</p>
        </div>
        <div class="admin-detail">
          <p class="admin-detail__label">${esc(t('admin.orderPayment'))}</p>
          <p class="admin-detail__value admin-detail__value--muted">${esc(payment)}</p>
        </div>
        ${
          customer.notes
            ? `<div class="admin-detail" style="grid-column: 1 / -1">
                <p class="admin-detail__label">${esc(t('admin.orderNotes'))}</p>
                <p class="admin-detail__value admin-detail__value--muted">${esc(customer.notes)}</p>
              </div>`
            : ''
        }
      </div>

      <h3 class="admin-panel__title" style="margin-bottom: .5rem">${esc(t('admin.orderItemsTitle'))}</h3>
      <table class="admin-items">
        <thead>
          <tr>
            <th scope="col">${esc(t('admin.orderItemsTitle'))}</th>
            <th scope="col">${esc(t('admin.quantityShort'))}</th>
            <th scope="col">${esc(t('admin.priceShort'))}</th>
            <th scope="col">${esc(t('admin.tableTotal'))}</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <div class="admin-totals">
        <div class="admin-totals__row">
          <span>${esc(t('admin.orderSubtotal'))}</span>
          <span>${esc(formatCurrency(subtotal))}</span>
        </div>
        ${
          delivery === null
            ? ''
            : `<div class="admin-totals__row">
                <span>${esc(t('admin.orderDelivery'))}</span>
                <span>${esc(formatCurrency(delivery))}</span>
              </div>`
        }
        <div class="admin-totals__row admin-totals__row--grand">
          <span>${esc(t('admin.tableTotal'))}</span>
          <span>${esc(formatCurrency(total))}</span>
        </div>
      </div>`;

    openDialog({
      title: t('admin.orderDetailsTitle'),
      subtitle: referenceOf(order),
      bodyHtml: body,
      footerHtml: `<button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(
        t('admin.closeDialog'),
      )}</button>`,
    });
  }

  /* ------------------------------------------------------------- events */

  container.addEventListener(
    'change',
    (event) => {
      if (!(event.target instanceof Element) || event.target.id !== 'ovRange') return;
      range = event.target.value;
      render();
      container.querySelector('#ovRange')?.focus();
    },
    { signal: listeners.signal },
  );

  container.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return;

      if (event.target.closest('[data-ov-refresh]') || event.target.closest('[data-ov-retry]')) {
        load();
        return;
      }

      if (event.target.closest('[data-ov-clear-search]')) {
        query = '';
        ctx.onClearSearch?.();
        render();
        return;
      }

      const detailButton = event.target.closest('[data-order-id]');
      if (detailButton && data && data.orders) {
        const order = data.orders.find((entry) => entry.id === detailButton.dataset.orderId);
        if (order) openOrder(order);
      }
    },
    { signal: listeners.signal },
  );

  /* --------------------------------------------------------------- init */

  render();
  load();

  return {
    relabel() {
      if (!destroyed) render();
    },
    setQuery(value) {
      query = String(value || '');
      if (!destroyed) render();
    },
    destroy() {
      destroyed = true;
      requestId += 1;
      listeners.abort();
    },
  };
}
