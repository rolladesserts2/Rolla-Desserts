import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../../../js/store/firebase.js';
import { googleMapsUrl } from '../../../js/store/location.js';
import { formatCurrency, formatDate, formatNumber, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, openDialog, showToast } from '../components/ui.js';
import { orderReference, statusId, ORDER_STATUSES } from './order-utils.js';
import { hasPermission } from './admins-utils.js';
import { profileMarkup } from './customer-profile.js';
import {
  buildCustomerRows,
  customerOrderTotal,
  customerSummary,
  egyptPhoneNumber,
  filterCustomers,
  maskPersonal,
  sortCustomers,
} from './customer-utils.js';

function statusMarkup(status) {
  const id = statusId(status);
  const match = ORDER_STATUSES.find((entry) => entry.id === id);
  return `<span class="admin-order-status admin-order-status--${esc(id)}">${esc(
    t(match?.key || 'admin.orderStatusUnknown'),
  )}</span>`;
}

async function copyPhone(value) {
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
    showToast(t('admin.customerPhoneCopied'));
  } catch {
    showToast(t('admin.customerPhoneCopyFailed'), 'error');
  }
}

export function mountCustomers(container, ctx = {}) {
  let orders = [];
  let accounts = [];
  let customers = [];
  let ordersLoaded = false;
  let accountsLoaded = false;
  let selectedView = 'all';
  let loading = true;
  let listenerError = null;
  let selectedFilter = 'all';
  let selectedSort = 'last-order';
  let search = typeof ctx.getQuery === 'function' ? String(ctx.getQuery() || '') : '';
  let unsubscribe = null;
  let unsubscribeAccounts = null;
  let detailClose = null;
  let detailOverlay = null;
  let selectedCustomerKey = null;
  /* The phone and the address are personal data: an admin needs the permission
     for them, the owner always has it. */
  const canSeePersonalData = hasPermission(ctx.access, 'personal-data');
  const personal = (value) => maskPersonal(value, { allowed: canSeePersonalData });
  let profileReviews = null;
  let profileReviewsKey = '';
  let profilePhotos = null;
  let profileFavourites = null;
  let profileExtrasKey = '';
  let destroyed = false;

  function rebuild() {
    customers = buildCustomerRows(accounts, orders);
    loading = !(ordersLoaded && accountsLoaded);
    render();
  }

  /* Two listeners, one page: the accounts are the customers, the orders are what
     they bought. Neither is derived from the other. */
  function startListener() {
    unsubscribe?.();
    unsubscribeAccounts?.();
    loading = true;
    listenerError = null;
    ordersLoaded = false;
    accountsLoaded = false;
    render();
    unsubscribe = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        if (destroyed) return;
        orders = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        ordersLoaded = true;
        listenerError = null;
        rebuild();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        listenerError = error;
        render();
      },
    );
    unsubscribeAccounts = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        if (destroyed) return;
        accounts = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        accountsLoaded = true;
        listenerError = null;
        rebuild();
      },
      (error) => {
        if (destroyed) return;
        loading = false;
        listenerError = error;
        render();
      },
    );
  }

  function tabsMarkup() {
    const views = [
      ['all', 'admin.customersViewAll'],
      ['ordering', 'admin.customersViewOrdering'],
    ];
    return `
      <div class="admin-customers__tabs" role="tablist">
        ${views
          .map(
            ([value, key]) => `<button class="admin-tab${selectedView === value ? ' is-active' : ''}"
              type="button" role="tab" aria-selected="${selectedView === value ? 'true' : 'false'}"
              data-customer-view="${value}">${esc(t(key))}</button>`,
          )
          .join('')}
      </div>`;
  }

  function introMarkup() {
    const summary = customerSummary(customers);
    const value = (amount) => (loading || listenerError ? '—' : formatNumber(amount));
    const average = loading || listenerError ? '—' : formatCurrency(summary.averageOrderValue);
    return `
      <section class="admin-page-intro admin-customers__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-users')} ${esc(t('admin.customers'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.customersIntro'))}</p>
          <p class="admin-page-intro__meta">${esc(t('admin.customersLiveNote'))}</p>
        </div>
        <div class="admin-customers__summary" aria-label="${esc(t('admin.customerSummary'))}">
          <article class="admin-customers__metric">
            <span>${esc(t('admin.customerTotal'))}</span>
            <strong>${esc(value(summary.totalCustomers))}</strong>
          </article>
          <article class="admin-customers__metric">
            <span>${esc(t('admin.customerReturning'))}</span>
            <strong>${esc(value(summary.returningCustomers))}</strong>
          </article>
          <article class="admin-customers__metric">
            <span>${esc(t('admin.customerAverageOrderValue'))}</span>
            <strong>${esc(average)}</strong>
          </article>
        </div>
      </section>`;
  }

  function toolbarMarkup(visibleCount) {
    const filters = [
      ['all', 'admin.customerFilterAll'],
      ['new-week', 'admin.customerFilterNewWeek'],
      ['returning', 'admin.customerFilterReturning'],
    ];
    const sorts = [
      ['last-order', 'admin.customerSortLastOrder'],
      ['total-spent', 'admin.customerSortTotalSpent'],
      ['order-count', 'admin.customerSortOrderCount'],
    ];
    return `
      <section class="admin-customers__toolbar">
        <label class="admin-field admin-field--inline">
          <span class="admin-field__label">${esc(t('admin.customerFilterLabel'))}</span>
          <select class="admin-select" data-customer-filter>
            ${filters
              .map(
                ([value, key]) =>
                  `<option value="${value}"${selectedFilter === value ? ' selected' : ''}>${esc(
                    t(key),
                  )}</option>`,
              )
              .join('')}
          </select>
        </label>
        <label class="admin-field admin-field--inline">
          <span class="admin-field__label">${esc(t('admin.customerSortLabel'))}</span>
          <select class="admin-select" data-customer-sort>
            ${sorts
              .map(
                ([value, key]) =>
                  `<option value="${value}"${selectedSort === value ? ' selected' : ''}>${esc(
                    t(key),
                  )}</option>`,
              )
              .join('')}
          </select>
        </label>
        <span class="admin-customers__count">${esc(formatNumber(visibleCount))} ${esc(
          t('admin.customersUnit'),
        )}</span>
      </section>`;
  }

  function loadingMarkup() {
    return `
      <div class="admin-customers__loading" role="status" aria-live="polite">
        <span class="admin-spinner" aria-hidden="true"></span>
        <span>${esc(t('admin.customersLoading'))}</span>
      </div>`;
  }

  function errorMarkup() {
    const code = listenerError?.code ? ` (${esc(listenerError.code)})` : '';
    return errorState({
      title: t('admin.customersErrorTitle'),
      text: `${t('admin.customersErrorText')}${code}`,
      actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-customers-retry>${icon(
        'i-refresh',
      )} ${esc(t('admin.retryLoad'))}</button>`,
    });
  }

  function customerCard(customer) {
    const username = customer.username ? `@${customer.username}` : '';
    /* Without a saved name the card title is the bare username; the @ line
       underneath already carries the handle, so repeating it reads wrong. */
    const name = customer.name || customer.username || t('admin.unknownCustomer');
    const ordered = customer.hasOrdered
      ? `${formatNumber(customer.orderCount)} ${t('admin.ordersCount')}`
      : t('admin.customerNeverOrdered');
    return `
      <div class="admin-customer-row">
      <button class="admin-customer-card" type="button" data-customer-details="${esc(customer.key)}">
        <span class="admin-customer-card__identity">
          <strong>${esc(name)}</strong>
          ${username ? `<span class="admin-customers__username" dir="ltr">${esc(username)}</span>` : ''}
          ${customer.phone ? `<span dir="auto">${esc(personal(customer.phone))}</span>` : ''}
          <span class="admin-customers__signup">${
            customer.signupAt ? `${esc(t('admin.customerSignup'))} ${esc(formatDate(customer.signupAt))} · ` : ''
          }${esc(ordered)}</span>
        </span>
        <span class="admin-customer-card__orders">
          <strong>${esc(formatNumber(customer.orderCount))}</strong>
          <span>${esc(t('admin.ordersCount'))}</span>
        </span>
        <span class="admin-customer-card__spent">${esc(formatCurrency(customer.totalSpent))}</span>
        <span class="admin-customer-card__last">
          <span>${esc(formatDate(customer.lastOrderAt))}</span>
          ${customer.hasLocation ? `<span class="admin-customers__pin" role="img" aria-label="${esc(
            t('admin.orderHasLocation'),
          )}" title="${esc(t('admin.orderHasLocation'))}">${icon('i-pin')}</span>` : ''}
        </span>
      </button>
      <a class="admin-btn admin-btn--ghost admin-btn--sm admin-customer-row__profile" href="#/customers/${encodeURIComponent(
        customer.key,
      )}">${icon('i-eye')} ${esc(t('admin.customerProfileOpen'))}</a>
      </div>`;
  }

  function listMarkup(visibleCustomers) {
    if (loading) return loadingMarkup();
    if (listenerError) return errorMarkup();
    if (!customers.length) {
      return emptyState({
        iconName: 'i-users',
        title: t('admin.customersEmptyTitle'),
        text: t('admin.customersEmptyText'),
      });
    }
    if (!visibleCustomers.length) {
      return emptyState({
        iconName: 'i-search',
        title: t('admin.customersNoMatches'),
        text: '',
      });
    }
    return `
      <div class="admin-customers__list" role="list">
        <div class="admin-customers__list-head" aria-hidden="true">
          <span>${esc(t('admin.tableCustomer'))}</span>
          <span>${esc(t('admin.ordersCount'))}</span>
          <span>${esc(t('admin.tableTotal'))}</span>
          <span>${esc(t('admin.customerLastOrder'))}</span>
        </div>
        ${visibleCustomers.map(customerCard).join('')}
      </div>`;
  }

  function detailBody(customer) {
    const phone = canSeePersonalData ? egyptPhoneNumber(customer.phone) : '';
    const whatsappDigits = phone.replace(/\D/g, '');
    const locationUrl = googleMapsUrl(customer.lastLocation);
    return `
      <div class="admin-customer-detail" data-customer-detail-body>
        <section class="admin-customer-detail__section">
          <h3>${esc(t('admin.customerContact'))}</h3>
          <dl class="admin-order-detail__facts">
            <div><dt>${esc(t('admin.tableCustomer'))}</dt><dd>${esc(
              customer.name || t('admin.unknownCustomer'),
            )}</dd></div>
            <div>
              <dt>${esc(t('admin.customerUsername'))}</dt>
              <dd dir="ltr">${esc(customer.username ? `@${customer.username}` : '—')}</dd>
            </div>
            <div>
              <dt>${esc(t('admin.customerSignup'))}</dt>
              <dd>${esc(formatDate(customer.signupAt))}</dd>
            </div>
            <div>
              <dt>${esc(t('admin.customerPhone'))}</dt>
              <dd class="admin-customer-detail__phone" dir="auto">
                ${esc(personal(customer.phone) || '—')}
                ${
                  customer.phone && canSeePersonalData
                    ? `<button class="admin-customer-detail__copy" type="button" data-copy-phone="${esc(
                        customer.phone,
                      )}">${esc(t('admin.customerCopyPhone'))}</button>`
                    : ''
                }
              </dd>
            </div>
          </dl>
          ${
            phone
              ? `<div class="admin-customer-detail__actions">
                  <a class="admin-btn admin-btn--ghost admin-btn--sm" href="tel:${esc(phone)}">${esc(
                    t('admin.customerCall'),
                  )}</a>
                  <a class="admin-btn admin-btn--ghost admin-btn--sm" href="https://wa.me/${esc(
                    whatsappDigits,
                  )}" target="_blank" rel="noopener noreferrer">${esc(t('admin.customerWhatsApp'))}</a>
                </div>`
              : ''
          }
        </section>
        <section class="admin-customer-detail__section">
          <h3>${esc(t('admin.customerLastDelivery'))}</h3>
          <p class="admin-customer-detail__address">${esc(
            customer.lastDeliveryAddress || t('admin.customerAddressUnavailable'),
          )}</p>
          ${
            locationUrl
              ? `<a class="admin-customer-detail__map" href="${esc(
                  locationUrl,
                )}" target="_blank" rel="noopener noreferrer">${icon('i-pin')} ${esc(
                  t('admin.orderOpenMaps'),
                )}</a>`
              : ''
          }
        </section>
        <section class="admin-customer-detail__section">
          <h3>${esc(t('admin.customerOrderHistory'))}</h3>
          <div class="admin-customer-detail__orders">
            ${customer.orders
              .map(
                (order) => `<article class="admin-customer-detail__order">
                  <div class="admin-customer-detail__order-main">
                    <strong>${esc(orderReference(order))}</strong>
                    ${statusMarkup(order.status)}
                    <time>${esc(formatDate(order.createdAt))}</time>
                  </div>
                  <strong class="admin-customers__total">${esc(
                    formatCurrency(customerOrderTotal(order)),
                  )}</strong>
                </article>`,
              )
              .join('')}
          </div>
        </section>
      </div>`;
  }

  function renderDrawer() {
    if (!detailOverlay || !selectedCustomerKey) return;
    const customer = customers.find((entry) => entry.key === selectedCustomerKey);
    if (!customer) {
      detailClose?.();
      return;
    }
    const body = detailOverlay.querySelector('[data-customer-detail-body]');
    if (body) body.outerHTML = detailBody(customer);
    const title = detailOverlay.querySelector('.admin-modal__title');
    const subtitle = detailOverlay.querySelector('.admin-modal__sub');
    if (title) title.textContent = customer.name || t('admin.unknownCustomer');
    if (subtitle) subtitle.textContent = personal(customer.phone) || t('admin.customerDetails');
    detailOverlay.querySelector('[data-dialog-close]')?.setAttribute('aria-label', t('admin.closeDialog'));
  }

  function openDetails(customerKey) {
    const customer = customers.find((entry) => entry.key === customerKey);
    if (!customer) return;
    detailClose?.();
    selectedCustomerKey = customer.key;
    detailClose = openDialog({
      title: customer.name || t('admin.unknownCustomer'),
      subtitle: customer.phone || t('admin.customerDetails'),
      className: 'admin-modal--drawer admin-modal--customer',
      bodyHtml: detailBody(customer),
      onClose: () => {
        detailClose = null;
        detailOverlay = null;
        selectedCustomerKey = null;
      },
    });
    detailOverlay = document.querySelector('.admin-modal--customer');
    detailOverlay?.addEventListener('click', (event) => {
      const copyButton = event.target.closest('[data-copy-phone]');
      if (copyButton) copyPhone(copyButton.dataset.copyPhone);
    });
  }

  /* The full profile page lives on the same tab, addressed by the customer key
     in the hash, so a refresh lands back on the same customer. */
  function renderProfile(key) {
    const customer = customers.find((entry) => entry.key === key);
    if (!customer) {
      container.innerHTML = `${emptyState({
        iconName: 'i-users',
        title: t('admin.customerProfileMissing'),
        text: '',
      })}<p class="admin-customer-profile__back-wrap"><a class="admin-btn admin-btn--ghost" href="#/customers">${esc(
        t('admin.customerProfileBack'),
      )}</a></p>`;
      return;
    }
    const account = accounts.find((entry) => entry.id === customer.accountId) || null;
    container.innerHTML = profileMarkup(customer, {
      canSeePersonalData,
      account,
      reviews: profileReviewsKey === key ? profileReviews : null,
      reviewsAllowed: Boolean(ctx.canModerate),
      photos: profileExtrasKey === key ? profilePhotos : null,
      favourites: profileExtrasKey === key ? profileFavourites : null,
      backHref: '#/customers',
    });
    loadProfileReviews(customer);
    loadProfileExtras(customer);
  }

  /* Reviews are read only for the account that wrote them, and only when this
     admin is allowed to read reviews at all. */
  async function loadProfileReviews(customer) {
    if (!ctx.canModerate || !customer?.accountId) return;
    if (profileReviewsKey === customer.key) return;
    profileReviewsKey = customer.key;
    profileReviews = null;
    try {
      const snapshot = await getDocs(
        query(collection(db, 'reviews'), where('userId', '==', customer.accountId)),
      );
      profileReviews = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    } catch (error) {
      console.error('Customer reviews could not be read', error);
      profileReviews = [];
    }
    if (destroyed) return;
    if (String(ctx.customerKey || '') !== customer.key) return;
    renderProfile(customer.key);
  }

  /* The photos the customer sent and the dishes they saved. Photos are public
     once approved; favourites follow the personal-data permission. */
  async function loadProfileExtras(customer) {
    if (!customer?.accountId) return;
    if (profileExtrasKey === customer.key) return;
    const uid = customer.accountId;
    profileExtrasKey = customer.key;
    profilePhotos = null;
    profileFavourites = null;
    const [photos, favourites] = await Promise.all([
      getDocs(
        query(
          collection(db, 'customerPhotos'),
          where('userId', '==', uid),
          where('status', '==', 'approved'),
        ),
      )
        .then((snapshot) => snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })))
        .catch((error) => {
          console.error('Customer photos could not be read', error);
          return [];
        }),
      canSeePersonalData
        ? getDocs(query(collection(db, 'favourites'), where('uid', '==', uid)))
            .then(async (snapshot) => {
              const dishes = await Promise.all(
                snapshot.docs.map(async (entry) => {
                  const productId = String(entry.data()?.productId || '');
                  if (!productId) return null;
                  try {
                    const product = await getDoc(doc(db, 'products', productId));
                    return product.exists()
                      ? { id: productId, name: product.data()?.name || {} }
                      : { id: productId, name: {} };
                  } catch {
                    return { id: productId, name: {} };
                  }
                }),
              );
              return dishes.filter(Boolean);
            })
            .catch((error) => {
              console.error('Customer favourites could not be read', error);
              return [];
            })
        : Promise.resolve(null),
    ]);
    if (destroyed) return;
    if (String(ctx.customerKey || '') !== customer.key) return;
    profilePhotos = photos;
    profileFavourites = favourites;
    renderProfile(customer.key);
  }

  function render() {
    if (destroyed) return;
    if (String(ctx.customerKey || '')) {
      renderProfile(String(ctx.customerKey));
      return;
    }
    const visibleCustomers = sortCustomers(
      filterCustomers(customers, { search, filter: selectedFilter, view: selectedView }),
      selectedSort,
    );
    container.innerHTML = `${introMarkup()}
      ${tabsMarkup()}
      ${toolbarMarkup(visibleCustomers.length)}
      <section class="admin-section admin-customers__section">${listMarkup(visibleCustomers)}</section>`;
    renderDrawer();
  }

  container.addEventListener('click', (event) => {
    const view = event.target.closest('[data-customer-view]');
    if (view) {
      selectedView = view.getAttribute('data-customer-view') === 'ordering' ? 'ordering' : 'all';
      render();
      return;
    }
    const details = event.target.closest('[data-customer-details]');
    if (details) {
      openDetails(details.dataset.customerDetails);
      return;
    }
    if (event.target.closest('[data-customers-retry]')) startListener();
  });

  container.addEventListener('change', (event) => {
    if (event.target.matches('[data-customer-filter]')) selectedFilter = event.target.value;
    if (event.target.matches('[data-customer-sort]')) selectedSort = event.target.value;
    render();
  });

  startListener();

  return {
    destroy() {
      destroyed = true;
      unsubscribe?.();
      unsubscribeAccounts?.();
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
