/**
 * ROLLA DESSERTS — the customer profile page.
 *
 * One page with everything the shop holds about a customer: the account, the
 * addresses, the orders, the loyalty points and the reviews. It is reached from
 * the Customers tab with a button on each row.
 *
 * Personal data (phone, address, map pin) still follows the per-admin
 * permission: an account without it sees the shape of the number, not the
 * number.
 */

import { formatCurrency, formatDate, formatNumber, t } from '../i18n-admin.js';
import { esc, icon } from '../components/ui.js';
import { googleMapsUrl } from '../../../js/store/location.js';
import { pointsEarned } from '../../../js/core/loyalty-points.js';
import { orderReference, statusId, ORDER_STATUSES } from './order-utils.js';
import { maskPersonal } from './customer-utils.js';

function statusMarkup(status) {
  const id = statusId(status);
  const match = ORDER_STATUSES.find((entry) => entry.id === id);
  return `<span class="admin-order-status admin-order-status--${esc(id)}">${esc(
    t(match?.key || 'admin.orderStatusUnknown'),
  )}</span>`;
}

function itemLine(item, lang) {
  const name = lang === 'ar' ? item?.nameAr || item?.name || '' : item?.nameEn || item?.name || '';
  const quantity = Number(item?.quantity) || 0;
  return `${formatNumber(quantity)} × ${name}`;
}

function dishLabel(dish, lang) {
  const name = dish?.name || {};
  return (lang === 'ar' ? name.ar || name.en : name.en || name.ar) || dish?.id || '';
}

function stat(label, value) {
  return `<div class="admin-customer-profile__stat">
    <span>${esc(label)}</span>
    <strong>${esc(value)}</strong>
  </div>`;
}

function orderCard(order, { personal, canSeePersonalData, lang }) {
  const customer = order?.customer || {};
  const address = String(customer.address || '').trim();
  const items = Array.isArray(order?.items) ? order.items : [];
  return `<article class="admin-customer-profile__order">
    <header>
      <strong>${esc(orderReference(order))}</strong>
      ${statusMarkup(order.status)}
      <time>${esc(formatDate(order.createdAt))}</time>
      <strong class="admin-customers__total">${esc(formatCurrency(Number(order?.total) || 0))}</strong>
    </header>
    ${
      items.length
        ? `<ul class="admin-customer-profile__items">${items
            .map((item) => `<li>${esc(itemLine(item, lang))}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      address
        ? `<p class="admin-customer-profile__address">${icon('i-pin')} ${esc(
            canSeePersonalData ? address : personal(address),
          )}</p>`
        : ''
    }
  </article>`;
}

function reviewCard(review) {
  const rating = Number(review?.rating) || 0;
  const stars = '★'.repeat(Math.max(0, Math.min(5, rating)));
  const text = String(review?.text || '').trim();
  return `<article class="admin-customer-profile__review">
    <header>
      <strong class="admin-customer-profile__stars" dir="ltr">${esc(stars)}</strong>
      <time>${esc(formatDate(review.createdAt))}</time>
    </header>
    ${text ? `<p>${esc(text)}</p>` : ''}
  </article>`;
}

/**
 * The whole page as markup. Pure: the caller passes the customer row, the
 * account document and the reviews, so the same data always renders the same.
 */
export function profileMarkup(customer, options = {}) {
  const {
    canSeePersonalData = false,
    account = null,
    reviews = null,
    reviewsAllowed = false,
    photos = null,
    favourites = null,
    lang = 'ar',
    backHref = '#/customers',
  } = options;
  const personal = (value) => maskPersonal(value, { allowed: canSeePersonalData });
  const orders = Array.isArray(customer?.orders) ? customer.orders : [];
  const addresses = Array.isArray(account?.addresses) ? account.addresses.filter((entry) => entry?.address) : [];
  const points = pointsEarned(orders);
  const locationUrl = googleMapsUrl(customer?.lastLocation);

  return `<section class="admin-customer-profile">
    <a class="admin-customer-profile__back" href="${esc(backHref)}">${icon('i-chevron')} ${esc(
      t('admin.customerProfileBack'),
    )}</a>
    <header class="admin-customer-profile__head">
      <div>
        <h2>${esc(customer?.name || customer?.username || t('admin.unknownCustomer'))}</h2>
        <p class="admin-customer-profile__handle" dir="ltr">${esc(
          customer?.username ? `@${customer.username}` : '',
        )}</p>
      </div>
      <div class="admin-customer-profile__stats">
        ${stat(t('admin.ordersCount'), formatNumber(customer?.orderCount || 0))}
        ${stat(t('admin.customerTotalSpent'), formatCurrency(Number(customer?.totalSpent) || 0))}
        ${stat(t('admin.customerPoints'), formatNumber(points))}
        ${stat(t('admin.customerLastOrder'), customer?.lastOrderAt ? formatDate(customer.lastOrderAt) : '—')}
      </div>
    </header>

    <div class="admin-customer-profile__grid">
      <section class="admin-customer-profile__section">
        <h3>${esc(t('admin.customerAccountDetails'))}</h3>
        <dl class="admin-order-detail__facts">
          <div><dt>${esc(t('admin.tableCustomer'))}</dt><dd>${esc(
            customer?.name || t('admin.unknownCustomer'),
          )}</dd></div>
          <div><dt>${esc(t('admin.customerUsername'))}</dt><dd dir="ltr">${esc(
            customer?.username ? `@${customer.username}` : '—',
          )}</dd></div>
          <div><dt>${esc(t('admin.customerEmail'))}</dt><dd dir="ltr">${esc(
            account?.email ? personal(account.email) : '—',
          )}</dd></div>
          <div><dt>${esc(t('admin.customerPhone'))}</dt><dd dir="auto">${esc(
            personal(customer?.phone) || '—',
          )}</dd></div>
          <div><dt>${esc(t('admin.customerSignup'))}</dt><dd>${esc(
            customer?.signupAt ? formatDate(customer.signupAt) : '—',
          )}</dd></div>
        </dl>
        ${
          canSeePersonalData && customer?.phone
            ? `<div class="admin-customer-detail__actions">
                <a class="admin-btn admin-btn--ghost admin-btn--sm" href="tel:${esc(
                  String(customer.phone).replace(/[^\d+]/g, ''),
                )}">${esc(t('admin.customerCall'))}</a>
                <a class="admin-btn admin-btn--ghost admin-btn--sm" href="https://wa.me/${esc(
                  String(customer.phone).replace(/\D/g, ''),
                )}" target="_blank" rel="noopener noreferrer">${esc(t('admin.customerWhatsApp'))}</a>
              </div>`
            : ''
        }
      </section>

      <section class="admin-customer-profile__section">
        <h3>${esc(t('admin.customerAddresses'))}</h3>
        ${
          addresses.length
            ? `<ul class="admin-customer-profile__addresses">${addresses
                .map((entry) => `<li>${esc(canSeePersonalData ? entry.address : personal(entry.address))}</li>`)
                .join('')}</ul>`
            : `<p class="admin-customer-profile__muted">${esc(t('admin.customerNoAddresses'))}</p>`
        }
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
    </div>

    <section class="admin-customer-profile__section">
      <h3>${esc(t('admin.customerOrdersTitle'))} <span class="admin-customer-profile__count">${esc(
        formatNumber(orders.length),
      )}</span></h3>
      ${
        orders.length
          ? `<div class="admin-customer-profile__orders">${orders
              .map((order) => orderCard(order, { personal, canSeePersonalData, lang }))
              .join('')}</div>`
          : `<p class="admin-customer-profile__muted">${esc(t('admin.customerNoOrders'))}</p>`
      }
    </section>

    <section class="admin-customer-profile__section">
      <h3>${esc(t('admin.customerReviewsTitle'))}</h3>
      ${
        !reviewsAllowed
          ? `<p class="admin-customer-profile__muted">${esc(t('admin.customerReviewsNoPermission'))}</p>`
          : reviews === null
            ? ''
            : reviews.length
              ? `<div class="admin-customer-profile__reviews">${reviews.map(reviewCard).join('')}</div>`
              : `<p class="admin-customer-profile__muted">${esc(t('admin.customerNoReviews'))}</p>`
      }
    </section>

    <section class="admin-customer-profile__section">
      <h3>${esc(t('admin.customerPhotosTitle'))}</h3>
      ${
        photos === null
          ? ''
          : photos.length
            ? `<div class="admin-customer-profile__photos">${photos
                .map(
                  (photo) => `<figure class="admin-customer-profile__photo">
                    <img src="${esc(photo.image)}" alt="${esc(photo.name || '')}" loading="lazy" />
                    <figcaption>${esc(photo.text || '')}</figcaption>
                  </figure>`,
                )
                .join('')}</div>`
            : `<p class="admin-customer-profile__muted">${esc(t('admin.customerNoPhotos'))}</p>`
      }
    </section>

    <section class="admin-customer-profile__section">
      <h3>${esc(t('admin.customerFavouritesTitle'))}</h3>
      ${
        !canSeePersonalData
          ? `<p class="admin-customer-profile__muted">${esc(t('admin.customerFavouritesHidden'))}</p>`
          : favourites === null
            ? ''
            : favourites.length
              ? `<ul class="admin-customer-profile__addresses">${favourites
                  .map((dish) => `<li>${esc(dishLabel(dish, lang))}</li>`)
                  .join('')}</ul>`
              : `<p class="admin-customer-profile__muted">${esc(t('admin.customerNoFavourites'))}</p>`
      }
    </section>
  </section>`;
}
