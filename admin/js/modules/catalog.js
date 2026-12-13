/**
 * ROLLA DESSERTS — admin modules 02 & 03 (Products, Categories).
 *
 * The products and categories screens read and edit their Firestore
 * collections. The public storefront consumes the same records.
 */

import {
  categoriesOf,
  dishById,
  dishesOf,
  featuredIdsOf,
  visibleDishesOf,
} from '../data/site-content.js';
import { formatCurrency, formatDate, formatNumber, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, openDialog, showToast } from '../components/ui.js';
import {
  categoriesRef,
  createDocument,
  deleteDocument,
  getDocument,
  getCollection,
  productsRef,
  updateDocument,
  writeDocuments,
} from '../../../js/core/firestore.js';
import {
  GALLERY_IMAGE_DIMENSION,
  GALLERY_JPEG_QUALITY,
  createProductImageDataUrl,
  productFitsFirestoreDocument,
} from './product-image.js';
import { MAX_PRODUCT_IMAGES, productGallery, resolveImageSrc } from '../../../js/core/product-gallery.js';
import { buildFeaturedProductFields, normalizeAdminProduct } from '../data/product.js';
import { writeAdminActivity } from './activity-log.js';

const PAGE_SIZE = 10;
const PAGE_SIZES = [10, 25, 50];
const SORT_OPTIONS = ['featured', 'name', 'priceAsc', 'priceDesc', 'newest'];

function categoryOrder(category) {
  const order = Number(category?.sortOrder);
  return Number.isFinite(order) ? order : 0;
}

function orderedCategories(categories) {
  return [...categories].sort(
    (a, b) => categoryOrder(a) - categoryOrder(b) || String(a.id).localeCompare(String(b.id)),
  );
}

function localeName(value) {
  if (!value || typeof value !== 'object') return '';
  return String(value[document.documentElement.lang] || value.en || value.ar || '');
}

function dishName(dish) {
  return localeName(dish?.name) || String(dish?.id || '—');
}

function dishDescription(dish) {
  return localeName(dish?.desc);
}

function categoryLabel(categories, id) {
  const category = categories.find((entry) => entry.id === id);
  return category ? localeName(category.name) || category.id : String(id || '—');
}

function isAvailable(dish) {
  return dish?.available !== false;
}

function isVisible(dish) {
  return dish?.visible !== false;
}

function syncMarker(dish, content) {
  // The owner editor writes the whole document on publish. A product only
  // exists here if it is part of that published document.
  return Boolean(dish && content && dishesOf(content).includes(dish));
}

/* -------------------------------------------------------------------------- */
/* Shared state + data                                                        */
/* -------------------------------------------------------------------------- */

function createCatalogStore(ctx) {
  const state = {
    content: null,
    categories: [],
    products: [],
    publishedAt: null,
    error: null,
    loading: true,
    loadedAt: 0,
  };

  // `render` is assigned by the module once its markup function exists, so a
  // finished read always repaints the screen instead of leaving the skeleton.
  let render = () => {};

  async function load() {
    const run = (load.requestId = (load.requestId || 0) + 1);
    state.loading = true;
    render();
    try {
      const [products, categories] = await Promise.all([
        getCollection(productsRef),
        getCollection(categoriesRef),
      ]);
      if (run !== load.requestId) return;
      state.products = products.map(normalizeAdminProduct);
      state.categories = orderedCategories(categories.map((category) => ({
        ...category,
        id: String(category.id || ''),
      })));
      state.content = {
        dishes: state.products,
        categories: state.categories,
        featuredProductIds: state.products.filter((product) => product.featured).map((product) => product.id),
      };
      state.error = null;
    } catch (error) {
      if (run !== load.requestId) return;
      state.content = null;
      state.error = error;
    } finally {
      if (run === load.requestId) {
        state.loading = false;
        state.loadedAt = Date.now();
        render();
      }
    }
  }

  return {
    state,
    load,
    onRender(fn) {
      render = fn;
    },
  };
}

function publishNote(publishedAt) {
  const label = publishedAt ? formatDate(publishedAt) : t('admin.catalog.neverPublished');
  return `${t('admin.catalog.publishedAt')} ${label}`;
}

function noticeMarkup() {
  return `
    <div class="admin-notice">
      ${icon('i-box')}
      <div class="admin-notice__body">
        <strong>${esc(t('admin.catalog.firestoreTitle'))}</strong>
        <p>${esc(t('admin.catalog.firestoreText'))}</p>
      </div>
    </div>`;
}

function loadErrorMarkup() {
  return errorState({
    title: t('admin.catalog.loadErrorTitle'),
    text: t('admin.catalog.loadErrorText'),
    actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-retry>
      ${icon('i-refresh')} ${esc(t('admin.retryLoad'))}
    </button>`,
  });
}

/* -------------------------------------------------------------------------- */
/* Module 02 · Products                                                       */
/* -------------------------------------------------------------------------- */

export function mountProducts(container, ctx = {}) {
  const store = createCatalogStore(ctx);
  const listeners = new AbortController();

  const view = {
    query: typeof ctx.getQuery === 'function' ? String(ctx.getQuery() || '') : '',
    category: 'all',
    availability: 'all',
    sort: 'featured',
    page: 1,
    pageSize: PAGE_SIZE,
    focusId: null,
  };

  const categories = () => categoriesOf(store.state.content);
  const dishes = () => dishesOf(store.state.content);

  function filtered() {
    const needle = view.query.trim().toLowerCase();
    let rows = dishes();

    if (view.category !== 'all') {
      rows = rows.filter((dish) => dish.category === view.category);
    }

    if (view.availability === 'available') rows = rows.filter(isAvailable);
    else if (view.availability === 'unavailable') rows = rows.filter((dish) => !isAvailable(dish));
    else if (view.availability === 'hidden') rows = rows.filter((dish) => !isVisible(dish));
    else if (view.availability === 'visible') rows = rows.filter(isVisible);

    if (needle) {
      rows = rows.filter((dish) => {
        const haystack = [
          dish.id,
          dish.sku,
          dishName(dish),
          localeName(dish.name),
          dishDescription(dish),
          localeName(dish.desc),
          localeName(dish.ingredients),
          categoryLabel(categories(), dish.category),
        ];
        return haystack.some((value) => String(value || '').toLowerCase().includes(needle));
      });
    }

    return sortRows(rows);
  }

  function sortRows(rows) {
    const sorted = [...rows];
    switch (view.sort) {
      case 'name':
        sorted.sort((a, b) => dishName(a).localeCompare(dishName(b), document.documentElement.lang));
        break;
      case 'priceAsc':
        sorted.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
        break;
      case 'priceDesc':
        sorted.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
        break;
      case 'featured':
        sorted.sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
        break;
      case 'newest':
        sorted.sort((a, b) => (b.featuredOrder || 0) - (a.featuredOrder || 0));
        break;
      default:
        break;
    }
    return sorted;
  }

  function pageCount(total) {
    return Math.max(1, Math.ceil(total / view.pageSize));
  }

  /* ------------------------------------------------------------- markup */

  function introMarkup() {
    const total = store.state.content ? dishes().length : null;
    return `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-box')} ${esc(t('admin.products'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.catalog.productsSub'))}</p>
          <p class="admin-page-intro__meta">${esc(publishNote(store.state.publishedAt))}</p>
        </div>
        <div class="admin-toolbar">
          ${
            total === null
              ? ''
              : `<span class="admin-section__meta">${esc(
                  `${formatNumber(total)} ${t('admin.productsUnit')}`,
                )}</span>`
          }
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-refresh>
            ${icon('i-refresh')} ${esc(t('admin.refresh'))}
          </button>
          <button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-product-add>
            ${icon('i-edit')} ${esc(t('admin.addProduct'))}
          </button>
        </div>
      </section>
`;
  }

  function filtersMarkup() {
    const options = [
      `<option value="all"${view.category === 'all' ? ' selected' : ''}>${esc(
        t('admin.catalog.allCategories'),
      )}</option>`,
      ...categories().map(
        (category) =>
          `<option value="${esc(category.id)}"${view.category === category.id ? ' selected' : ''}>${esc(
            localeName(category.name) || category.id,
          )}</option>`,
      ),
    ].join('');

    const availability = [
      ['all', 'admin.catalog.filterAll'],
      ['visible', 'admin.catalog.filterVisible'],
      ['hidden', 'admin.catalog.filterHidden'],
      ['available', 'admin.catalog.filterAvailable'],
      ['unavailable', 'admin.catalog.filterUnavailable'],
    ]
      .map(
        ([value, key]) =>
          `<option value="${value}"${view.availability === value ? ' selected' : ''}>${esc(
            t(key),
          )}</option>`,
      )
      .join('');

    const sort = [
      ['featured', 'admin.catalog.sortFeatured'],
      ['name', 'admin.catalog.sortName'],
      ['priceAsc', 'admin.catalog.sortPriceAsc'],
      ['priceDesc', 'admin.catalog.sortPriceDesc'],
      ['newest', 'admin.catalog.sortNewest'],
    ]
      .map(
        ([value, key]) =>
          `<option value="${value}"${view.sort === value ? ' selected' : ''}>${esc(t(key))}</option>`,
      )
      .join('');

    return `
      <section class="admin-toolbar admin-toolbar--catalog">
        <label class="admin-field admin-field--inline">
          <span class="admin-field__label">${esc(t('admin.catalog.categoryLabel'))}</span>
          <select class="admin-select" id="catCategory">${options}</select>
        </label>
        <label class="admin-field admin-field--inline">
          <span class="admin-field__label">${esc(t('admin.catalog.availabilityLabel'))}</span>
          <select class="admin-select" id="catAvailability">${availability}</select>
        </label>
        <label class="admin-field admin-field--inline">
          <span class="admin-field__label">${esc(t('admin.catalog.sortLabel'))}</span>
          <select class="admin-select" id="catSort">${sort}</select>
        </label>
        <label class="admin-field admin-field--inline admin-field--grow">
          <span class="admin-field__label">${esc(t('admin.catalog.pageLabel'))}</span>
          <select class="admin-select" id="catPageSize">
            ${PAGE_SIZES.map(
              (size) =>
                `<option value="${size}"${view.pageSize === size ? ' selected' : ''}>${esc(
                  `${formatNumber(size)} / ${t('admin.catalog.perPage')}`,
                )}</option>`,
            ).join('')}
          </select>
        </label>
      </section>`;
  }

  function tableMarkup(rows) {
    const total = rows.length;
    const pages = pageCount(total);
    const current = Math.min(view.page, pages);
    const start = (current - 1) * view.pageSize;
    const pageRows = rows.slice(start, start + view.pageSize);
    const featuredIds = featuredIdsOf(store.state.content);

    const body = pageRows
      .map((dish) => {
        const featured = featuredIds.includes(dish.id) || dish.featured === true;
        return `
          <tr>
            <td>
              <span class="admin-table__product">
                <span class="admin-thumb">
                  ${
                    dish.img
                      ? `<img src="${esc(resolveImageSrc(dish.img))}" alt="" loading="lazy" width="40" height="40" />`
                      : icon('i-box')
                  }
                </span>
                <span class="admin-table__product-text">
                  <strong>${esc(dishName(dish))}</strong>
                  ${dish.sku ? `<span>${esc(dish.sku)}</span>` : ''}
                  ${
                    Number(dish.imageCount) > 0
                      ? `<span>${esc(t('admin.catalog.photosCount', { count: formatNumber(Number(dish.imageCount)) }))}</span>`
                      : ''
                  }
                </span>
              </span>
            </td>
            <td><span class="admin-table__muted">${esc(categoryLabel(categories(), dish.category))}</span></td>
            <td><span class="admin-table__total">${esc(formatCurrency(dish.price))}</span></td>
            <td>
              <span class="admin-badge admin-badge--${
                isVisible(dish) ? 'completed' : 'cancelled'
              }">${esc(isVisible(dish) ? t('admin.catalog.visible') : t('admin.catalog.hidden'))}</span>
            </td>
            <td>
              <span class="admin-badge admin-badge--${
                isAvailable(dish) ? 'accepted' : 'pending'
              }">${esc(isAvailable(dish) ? t('admin.catalog.available') : t('admin.catalog.unavailable'))}</span>
            </td>
            <td>
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-available-now="${esc(dish.id)}">
                ${esc(dish.availableNow ? t('admin.catalog.removeFromAvailableNow') : t('admin.catalog.makeAvailable'))}
              </button>
            </td>
            <td>
              ${
                featured
                  ? `<span class="admin-badge admin-badge--accepted">${icon('i-star')}${esc(
                      `${t('admin.featured')} · ${dish.featuredOrder || 0}`,
                    )}</span>`
                  : '<span class="admin-table__muted">—</span>'
              }
            </td>
            <td class="admin-table__action">
              <div class="admin-table__actions">
                <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-dish-edit="${esc(dish.id)}">
                  ${icon('i-edit')} ${esc(t('admin.editProduct'))}
                </button>
                ${
                  ctx.isOwner === true
                    ? `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-dish-delete="${esc(dish.id)}">
                        ${icon('i-trash')} ${esc(t('admin.deleteProduct'))}
                      </button>`
                    : ''
                }
              </div>
            </td>
          </tr>`;
      })
      .join('');

    return `
      <div class="admin-panel">
        <div class="admin-panel__head">
          <div>
            <h2 class="admin-panel__title">${esc(t('admin.catalog.productsTitle'))}</h2>
            <p class="admin-panel__sub">${esc(
              total
                ? `${t('admin.catalog.showing')} ${formatNumber(start + 1)}–${formatNumber(
                    start + pageRows.length,
                  )} ${t('admin.catalog.of')} ${formatNumber(total)}`
                : t('admin.catalog.noProductsShort'),
            )}</p>
          </div>
          ${paginationMarkup(current, pages, total)}
        </div>
        <div class="admin-panel__body admin-panel__body--flush">
          ${
            pageRows.length
              ? `<div class="admin-table-wrap">
                  <table class="admin-table admin-table--products">
                    <caption class="visually-hidden">${esc(t('admin.catalog.productsTitle'))}</caption>
                    <thead>
                      <tr>
                        <th scope="col">${esc(t('admin.catalog.tableProduct'))}</th>
                        <th scope="col">${esc(t('admin.catalog.tableCategory'))}</th>
                        <th scope="col">${esc(t('admin.catalog.tablePrice'))}</th>
                        <th scope="col">${esc(t('admin.catalog.tableVisibility'))}</th>
                        <th scope="col">${esc(t('admin.catalog.tableAvailability'))}</th>
                        <th scope="col">${esc(t('admin.catalog.availableNow'))}</th>
                        <th scope="col">${esc(t('admin.featured'))}</th>
                        <th scope="col" class="admin-table__action">${esc(t('admin.tableAction'))}</th>
                      </tr>
                    </thead>
                    <tbody>${body}</tbody>
                  </table>
                </div>`
              : emptyState({
                  iconName: 'i-box',
                  title: t('admin.catalog.noProductsTitle'),
                  text: t('admin.catalog.noProductsText'),
                })
          }
        </div>
      </div>`;
  }

  function paginationMarkup(current, pages, total) {
    if (!total) return '';
    return `
      <div class="admin-pager">
        <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-page="prev"${
          current <= 1 ? ' disabled' : ''
        } aria-label="${esc(t('admin.catalog.previousPage'))}">
          ${icon('i-chevron')} <span>${esc(t('admin.catalog.previousPage'))}</span>
        </button>
        <span class="admin-pager__status">${esc(
          `${t('admin.catalog.page')} ${formatNumber(current)} / ${formatNumber(pages)}`,
        )}</span>
        <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-page="next"${
          current >= pages ? ' disabled' : ''
        } aria-label="${esc(t('admin.catalog.nextPage'))}">
          <span>${esc(t('admin.catalog.nextPage'))}</span> ${icon('i-chevron')}
        </button>
      </div>`;
  }

  function bodyMarkup() {
    if (store.state.loading) {
      return `
        <div class="admin-panel">
          <div class="admin-panel__body">
            <div class="admin-skeleton admin-skeleton--row"></div>
            <div class="admin-skeleton admin-skeleton--row"></div>
            <div class="admin-skeleton admin-skeleton--row"></div>
            <div class="admin-skeleton admin-skeleton--row"></div>
            <div class="admin-skeleton admin-skeleton--row"></div>
          </div>
        </div>`;
    }

    if (store.state.error) return loadErrorMarkup();
    if (!store.state.content) {
      return emptyState({
        iconName: 'i-box',
        title: t('admin.catalog.emptyTitle'),
        text: t('admin.catalog.emptyText'),
        actions: `<a class="admin-btn admin-btn--ghost admin-btn--sm" href="index.html#/products">${esc(
          t('admin.catalog.openEditor'),
        )}</a>`,
      });
    }

    const rows = filtered();
    view.page = Math.min(view.page, pageCount(rows.length));
    return `${filtersMarkup()}${tableMarkup(rows)}`;
  }

  function render() {
    const scrollTop = window.scrollY;
    container.innerHTML = `${introMarkup()}${noticeMarkup()}<div>${bodyMarkup()}</div>`;
    if (view.focusId) {
      container.querySelector(`[data-dish-id="${CSS.escape(view.focusId)}"]`)?.focus();
      view.focusId = null;
    }
    window.scrollTo({ top: scrollTop, behavior: 'auto' });
  }

  /* ------------------------------------------------------------- dialog */

  function validImagePath(value) {
    const raw = String(value || '').trim();
    if (!raw) return true;
    if (/^(?:data:|blob:|javascript:)/i.test(raw)) return false;
    if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw, window.location.origin);
        return url.origin === window.location.origin && /^\/(?:assets\/|images\/)/.test(url.pathname);
      } catch {
        return false;
      }
    }
    return /^\/?(?:assets\/|images\/)[^\s?#]+(?:[?#][^\s]*)?$/i.test(raw);
  }

  function openProductEditor(dish = null) {
    const editing = Boolean(dish);
    const nameEn = dish?.name?.en || '';
    const nameAr = dish?.name?.ar || '';
    const descEn = dish?.desc?.en || dish?.description?.en || '';
    const descAr = dish?.desc?.ar || dish?.description?.ar || '';
    const featuredBadgeEn = dish?.featuredBadge?.en || '';
    const featuredBadgeAr = dish?.featuredBadge?.ar || '';
    const storedCover = String(dish?.img || '').trim();
    const storedPath = String(dish?.imagePath || '').trim();
    const initialPath = /^data:image\//i.test(storedCover) ? storedPath : (storedCover || storedPath);
    const storedExtras = Array.isArray(dish?.images) ? dish.images : [];
    let gallery = [storedCover, ...storedExtras]
      .map((src) => String(src || '').trim())
      .filter(Boolean)
      .slice(0, MAX_PRODUCT_IMAGES)
      .map((src) => ({ src }));
    let imageTasks = 0;
    const categoryOptions = categories().map((category) =>
      `<option value="${esc(category.id)}"${String(dish?.category || '') === String(category.id) ? ' selected' : ''}>${esc(localeName(category.name) || category.id)}</option>`,
    ).join('');

    const body = `
      <form id="productEditorForm" class="admin-product-form" novalidate>
        <div class="admin-product-form__grid">
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.nameEn'))}</span>
            <input class="admin-input" name="nameEn" value="${esc(nameEn)}" required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.nameAr'))}</span>
            <input class="admin-input" name="nameAr" value="${esc(nameAr)}" dir="rtl" required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.descriptionEn'))}</span>
            <textarea class="admin-input" name="descEn" rows="3">${esc(descEn)}</textarea>
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.descriptionAr'))}</span>
            <textarea class="admin-input" name="descAr" rows="3" dir="rtl">${esc(descAr)}</textarea>
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.tablePrice'))} (${esc(t('common.egp'))})</span>
            <input class="admin-input" name="price" type="number" min="0" step="0.01" value="${esc(dish?.price ?? '')}" required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.rating'))}</span>
            <input class="admin-input" name="rating" type="number" min="0" max="5" step="0.1" value="${esc(dish?.rating ?? '')}" />
            <span class="admin-field__hint">${esc(t('admin.catalog.ratingHint'))}</span>
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.ratingCount'))}</span>
            <input class="admin-input" name="ratingCount" type="number" min="0" step="1" value="${esc(dish?.ratingCount ?? '')}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.categoryLabel'))}</span>
            <select class="admin-select" name="category" required>
              <option value="">${esc(t('admin.catalog.selectCategory'))}</option>${categoryOptions}
            </select>
          </label>
          <div class="admin-field admin-product-form__wide">
            <span class="admin-field__label">${esc(t('admin.catalog.imagesLabel'))}</span>
            <div class="admin-image-grid" data-product-gallery></div>
            <div class="admin-image-upload" data-image-drop role="group" aria-label="${esc(t('admin.catalog.imagesDrop'))}">
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-image-upload>${esc(t('admin.catalog.addImages'))}</button>
              <span>${esc(t('admin.catalog.imagesDrop'))}</span>
              <input class="admin-image-upload__input" type="file" accept="image/*" multiple data-image-file tabindex="-1" aria-hidden="true" />
            </div>
            <p class="admin-field__hint" data-image-count></p>
            <p class="admin-alert admin-alert--error" data-image-error role="alert" hidden></p>
            <label class="admin-field">
              <span class="admin-field__label">${esc(t('admin.catalog.imagePath'))}</span>
              <input class="admin-input" name="imagePath" value="${esc(initialPath)}" placeholder="assets/images/rolla/example.jpg" />
            </label>
            <span class="admin-field__hint">${esc(t('admin.catalog.imageHint'))}</span>
          </div>
        </div>
        <div class="admin-product-form__flags">
          <label class="admin-check"><input type="checkbox" name="available"${isAvailable(dish || {}) ? ' checked' : ''} /> ${esc(t('admin.catalog.available'))}</label>
          <label class="admin-check"><input type="checkbox" name="isNew"${dish?.isNew === true ? ' checked' : ''} /> ${esc(t('admin.catalog.isNew'))}</label>
          <label class="admin-check"><input type="checkbox" name="visible"${isVisible(dish || {}) ? ' checked' : ''} /> ${esc(t('admin.catalog.visible'))}</label>
          <label class="admin-check"><input type="checkbox" name="featured"${dish?.featured === true ? ' checked' : ''} /> ${esc(t('admin.featured'))}</label>
        </div>
        <div class="admin-product-form__grid">
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.featuredBadgeEn'))}</span>
            <input class="admin-input" name="featuredBadgeEn" value="${esc(featuredBadgeEn)}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.featuredBadgeAr'))}</span>
            <input class="admin-input" name="featuredBadgeAr" value="${esc(featuredBadgeAr)}" dir="rtl" />
          </label>
        </div>
        <label class="admin-field">
          <span class="admin-field__label">${esc(t('admin.catalog.availableQuantity'))}</span>
          <input class="admin-input" name="availableQuantity" type="number" min="0" step="1" value="${esc(dish?.availableQuantity ?? '')}" />
          <span class="admin-field__hint">${esc(t('admin.catalog.availableQuantityHint'))}</span>
        </label>
        <label class="admin-field"><span class="admin-field__label">${esc(t('admin.catalog.featuredOrder'))}</span><input class="admin-input" name="featuredOrder" type="number" min="0" step="1" value="${esc(dish?.featuredOrder ?? '')}" /><span class="admin-field__hint">${esc(t('admin.catalog.featuredOrderHint'))}</span></label>
        <p class="admin-alert admin-alert--error" data-product-error role="alert" hidden></p>
      </form>`;

    const close = openDialog({
      title: editing ? t('admin.editProduct') : t('admin.addProduct'),
      subtitle: dish?.sku || dish?.id || '',
      bodyHtml: body,
      footerHtml: `
        <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('admin.cancel'))}</button>
        <button class="admin-btn admin-btn--primary" type="submit" form="productEditorForm">${esc(t('admin.save'))}</button>`,
    });

    const form = container.ownerDocument.querySelector('#productEditorForm');
    const galleryWrap = form?.querySelector('[data-product-gallery]');
    const countHint = form?.querySelector('[data-image-count]');
    const imagePathInput = form?.elements.namedItem('imagePath');
    const imageInput = form?.querySelector('[data-image-file]');
    const uploadButton = form?.querySelector('[data-image-upload]');
    const dropTarget = form?.querySelector('[data-image-drop]');
    const imageError = form?.querySelector('[data-image-error]');
    const submitButton = form?.ownerDocument.querySelector('[type="submit"][form="productEditorForm"]');

    function showImageError(message) {
      if (!imageError) return;
      imageError.textContent = message;
      imageError.hidden = false;
    }

    function clearImageError() {
      if (imageError) imageError.hidden = true;
    }

    let saving = false;

    function syncSubmit() {
      if (submitButton) submitButton.disabled = saving || imageTasks > 0;
    }

    function imageTile(item, index) {
      const actions = [
        index > 0
          ? `<button class="admin-btn admin-btn--ghost admin-btn--xs" type="button" data-image-cover="${index}" title="${esc(t('admin.catalog.makeCover'))}" aria-label="${esc(t('admin.catalog.makeCover'))}">★</button>`
          : '',
        index > 0
          ? `<button class="admin-btn admin-btn--ghost admin-btn--xs" type="button" data-image-move="${index}" data-direction="-1" title="${esc(t('admin.catalog.moveImageBack'))}" aria-label="${esc(t('admin.catalog.moveImageBack'))}">←</button>`
          : '',
        index < gallery.length - 1
          ? `<button class="admin-btn admin-btn--ghost admin-btn--xs" type="button" data-image-move="${index}" data-direction="1" title="${esc(t('admin.catalog.moveImageForward'))}" aria-label="${esc(t('admin.catalog.moveImageForward'))}">→</button>`
          : '',
        `<button class="admin-btn admin-btn--ghost admin-btn--xs" type="button" data-image-delete="${index}" title="${esc(t('admin.catalog.removeImage'))}" aria-label="${esc(t('admin.catalog.removeImage'))}">✕</button>`,
      ].join('');
      return `
        <figure class="admin-image-grid__item${index === 0 ? ' is-cover' : ''}">
          <img src="${esc(resolveImageSrc(item.src))}" alt="" loading="lazy" />
          ${index === 0 ? `<figcaption class="admin-image-grid__badge">${esc(t('admin.catalog.coverBadge'))}</figcaption>` : ''}
          <div class="admin-image-grid__actions">${actions}</div>
        </figure>`;
    }

    function renderGallery() {
      if (countHint) {
        countHint.textContent = t('admin.catalog.imagesCount', {
          count: formatNumber(gallery.length),
          max: formatNumber(MAX_PRODUCT_IMAGES),
        });
      }
      if (!galleryWrap) return;
      galleryWrap.innerHTML = gallery.length
        ? gallery.map(imageTile).join('')
        : `<p class="admin-image-grid__empty">${esc(t('admin.catalog.noImage'))}</p>`;
    }

    async function addFiles(files) {
      const list = Array.from(files || []).filter((file) => /^image\//i.test(file.type));
      if (!list.length) return;
      const room = MAX_PRODUCT_IMAGES - gallery.length;
      if (room <= 0) {
        showImageError(t('admin.catalog.imagesLimit', { max: formatNumber(MAX_PRODUCT_IMAGES) }));
        return;
      }
      clearImageError();
      if (list.length > room) {
        showImageError(t('admin.catalog.imagesLimit', { max: formatNumber(MAX_PRODUCT_IMAGES) }));
      }
      imageTasks += 1;
      syncSubmit();
      try {
        for (const file of list.slice(0, room)) {
          try {
            const isCover = gallery.length === 0;
            const dataUrl = await createProductImageDataUrl(
              file,
              isCover
                ? {}
                : { maxDimension: GALLERY_IMAGE_DIMENSION, quality: GALLERY_JPEG_QUALITY },
            );
            if (gallery.length < MAX_PRODUCT_IMAGES) gallery.push({ src: dataUrl });
          } catch {
            showImageError(t('admin.catalog.validationImage'));
          }
        }
      } finally {
        imageTasks = Math.max(0, imageTasks - 1);
        renderGallery();
        syncSubmit();
      }
    }

    galleryWrap?.addEventListener('click', (event) => {
      const removeButton = event.target.closest('[data-image-delete]');
      if (removeButton) {
        gallery.splice(Number(removeButton.dataset.imageDelete), 1);
        // Deleting the last photo must also clear the typed path, otherwise the
        // cover falls back to it on save and the deleted photo comes back.
        if (!gallery.length && imagePathInput) imagePathInput.value = '';
        clearImageError();
        renderGallery();
        return;
      }
      const coverButton = event.target.closest('[data-image-cover]');
      if (coverButton) {
        const [item] = gallery.splice(Number(coverButton.dataset.imageCover), 1);
        gallery.unshift(item);
        renderGallery();
        return;
      }
      const moveButton = event.target.closest('[data-image-move]');
      if (moveButton) {
        const index = Number(moveButton.dataset.imageMove);
        const target = index + Number(moveButton.dataset.direction);
        if (target < 0 || target >= gallery.length) return;
        [gallery[index], gallery[target]] = [gallery[target], gallery[index]];
        renderGallery();
      }
    });

    uploadButton?.addEventListener('click', () => imageInput?.click());
    imageInput?.addEventListener('change', () => {
      addFiles(imageInput.files);
      imageInput.value = '';
    });
    dropTarget?.addEventListener('dragover', (event) => {
      event.preventDefault();
      dropTarget.classList.add('is-dragging');
    });
    dropTarget?.addEventListener('dragleave', (event) => {
      if (!dropTarget.contains(event.relatedTarget)) dropTarget.classList.remove('is-dragging');
    });
    dropTarget?.addEventListener('drop', (event) => {
      event.preventDefault();
      dropTarget.classList.remove('is-dragging');
      addFiles(event.dataTransfer?.files);
    });
    form?.addEventListener('paste', (event) => {
      const files = Array.from(event.clipboardData?.items || [])
        .filter((item) => item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (files.length) {
        event.preventDefault();
        addFiles(files);
      }
    });
    imagePathInput?.addEventListener('input', () => clearImageError());

    renderGallery();
    syncSubmit();

    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const errorBox = form.querySelector('[data-product-error]');
      const showSubmitError = (message) => {
        if (!errorBox) return;
        errorBox.textContent = message;
        errorBox.hidden = false;
      };
      if (saving || imageTasks > 0) {
        // Never fail silently: a blocked save used to look like a dead button.
        showSubmitError(t('admin.catalog.saveBusy'));
        return;
      }
      saving = true;
      syncSubmit();
      const releaseSubmit = () => {
        saving = false;
        syncSubmit();
      };
      const data = new FormData(form);
      const nameEn = String(data.get('nameEn') || '').trim();
      const nameAr = String(data.get('nameAr') || '').trim();
      const descEn = String(data.get('descEn') || '').trim();
      const descAr = String(data.get('descAr') || '').trim();
      const badgeEn = String(data.get('featuredBadgeEn') || '').trim();
      const badgeAr = String(data.get('featuredBadgeAr') || '').trim();
      const price = Number(data.get('price'));
      const category = String(data.get('category') || '').trim();
      const typedPath = String(data.get('imagePath') || '').trim();
      const featuredOrderValue = String(data.get('featuredOrder') || '').trim();
      const featuredOrder = featuredOrderValue === '' ? null : Number(featuredOrderValue);
      const availableQuantityValue = String(data.get('availableQuantity') || '').trim();
      const availableQuantity = availableQuantityValue === '' ? null : Number(availableQuantityValue);
      const error = form.querySelector('[data-product-error]');
      const remaining = gallery.map(({ src }) => String(src || '').trim()).filter(Boolean);
      const coverSrc = String(remaining[0] || typedPath || '').trim();
      const coverIsEmbedded = /^data:image\//i.test(coverSrc);
      const imagePath = coverIsEmbedded ? '' : coverSrc;
      const imageCount = coverSrc ? Math.max(1, remaining.length) : 0;

      if (!nameEn || !nameAr || !category || !Number.isFinite(price) || price < 0) {
        if (error) {
          error.textContent = t('admin.catalog.validationRequired');
          error.hidden = false;
        }
        releaseSubmit();
        return;
      }
      if (availableQuantity !== null
        && (!Number.isInteger(availableQuantity) || availableQuantity < 0)) {
        if (error) {
          error.textContent = t('admin.catalog.validationAvailableQuantity');
          error.hidden = false;
        }
        releaseSubmit();
        return;
      }
      if (!coverIsEmbedded && !validImagePath(imagePath)) {
        if (error) {
          error.textContent = t('admin.catalog.validationImage');
          error.hidden = false;
        }
        releaseSubmit();
        return;
      }
      if (featuredOrder !== null && (!Number.isInteger(featuredOrder) || featuredOrder < 0)) {
        if (error) {
          error.textContent = t('admin.catalog.validationFeaturedOrder');
          error.hidden = false;
        }
        releaseSubmit();
        return;
      }

      const ratingFields = (form) => {
        const value = Number(form.get('rating'));
        const count = Number(form.get('ratingCount'));
        return Number.isFinite(value) && value > 0
          ? { rating: Math.min(5, Math.round(value * 10) / 10), ratingCount: Number.isFinite(count) && count > 0 ? Math.round(count) : 0 }
          : { rating: 0, ratingCount: 0 };
      };

      const payload = {
        name: { en: nameEn, ar: nameAr },
        desc: { en: descEn, ar: descAr },
        description: { en: descEn, ar: descAr },
        price,
        category,
        categoryId: category,
        imagePath,
        imageUrl: imagePath,
        img: coverSrc,
        images: remaining.slice(1),
        imageCount,
        available: data.has('available'),
        inStock: data.has('available'),
        visible: data.has('visible'),
        published: data.has('visible'),
        ...buildFeaturedProductFields({
          featured: data.has('featured'),
          featuredOrder: featuredOrderValue,
          badgeEn,
          badgeAr,
        }),
        availableQuantity,
        isNew: data.has('isNew'),
        ...ratingFields(data),
      };

      if (!productFitsFirestoreDocument(editing ? dish : null, payload, editing ? dish.id : null)) {
        if (error) {
          error.textContent = t('admin.catalog.validationSize');
          error.hidden = false;
        }
        releaseSubmit();
        return;
      }

      try {
        const productId = editing
          ? await updateDocument(productsRef, dish.id, payload).then(() => dish.id)
          : await createDocument(productsRef, payload);
        close();
        showToast(
          `${editing ? t('admin.catalog.saved') : t('admin.catalog.created')} · ${t('admin.catalog.photosCount', { count: formatNumber(imageCount) })}`,
          'info',
        );
        try {
          await writeAdminActivity({
            user: ctx.user,
            type: editing ? 'product.edited' : 'product.created',
            targetId: productId,
            description: nameEn,
          });
        } catch (activityError) {
          showToast(`${t('admin.activityPage.writeError')}${activityError?.code ? ` (${activityError.code})` : ''}`, 'error');
        }
        await store.load();
      } catch (saveError) {
        if (error) {
          const detail = saveError?.code ? ` (${saveError.code})` : '';
          const message = saveError?.message ? `: ${saveError.message}` : '';
          error.textContent = `${t('admin.catalog.saveError')}${detail}${message}`;
          error.hidden = false;
        }
        releaseSubmit();
      }
    });
  }

  function openDish(dish) {
    const category = categoryLabel(categories(), dish.category);
    const photos = productGallery(dish);
    const gallery = photos.length
      ? `<div class="admin-thumb-grid">${photos
          .map(
            (src) =>
              `<figure class="admin-thumb-grid__item"><img src="${esc(resolveImageSrc(src))}" alt="${esc(
                dishName(dish),
              )}" loading="lazy" /></figure>`,
          )
          .join('')}</div>`
      : `<div class="admin-thumb-grid__empty">${icon('i-image')} ${esc(t('admin.catalog.noImage'))}</div>`;

    const detail = (label, value) => `
      <div class="admin-detail">
        <p class="admin-detail__label">${esc(label)}</p>
        <p class="admin-detail__value">${value}</p>
      </div>`;

    const body = `
      ${gallery}
      <div class="admin-detail-grid">
        ${detail(t('admin.catalog.tableCategory'), esc(category))}
        ${detail(t('admin.catalog.tablePrice'), esc(formatCurrency(dish.price)))}
        ${detail(
          t('admin.catalog.tableVisibility'),
          `<span class="admin-badge admin-badge--${isVisible(dish) ? 'completed' : 'cancelled'}">${esc(
            isVisible(dish) ? t('admin.catalog.visible') : t('admin.catalog.hidden'),
          )}</span>`,
        )}
        ${detail(
          t('admin.catalog.tableAvailability'),
          `<span class="admin-badge admin-badge--${isAvailable(dish) ? 'accepted' : 'pending'}">${esc(
            isAvailable(dish) ? t('admin.catalog.available') : t('admin.catalog.unavailable'),
          )}</span>`,
        )}
        ${dish.sku ? detail(t('admin.catalog.tableSku'), esc(dish.sku)) : ''}
        ${
          dish.category
            ? detail(t('admin.catalog.categoryId'), `<span class="admin-mono">${esc(dish.category)}</span>`)
            : ''
        }
      </div>
      ${
        dishDescription(dish)
          ? `<div class="admin-detail-block">
              <p class="admin-detail__label">${esc(t('admin.catalog.descriptionLabel'))}</p>
              <p class="admin-detail__value admin-detail__value--muted">${esc(dishDescription(dish))}</p>
            </div>`
          : ''
      }
      ${
        localeName(dish.ingredients)
          ? `<div class="admin-detail-block">
              <p class="admin-detail__label">${esc(t('admin.catalog.ingredientsLabel'))}</p>
              <p class="admin-detail__value admin-detail__value--muted">${esc(
                localeName(dish.ingredients),
              )}</p>
            </div>`
          : ''
      }
      <div class="admin-detail-block">
        <p class="admin-detail__label">${esc(t('admin.catalog.publishedValue'))}</p>
        <p class="admin-detail__value admin-detail__value--muted">${esc(
          syncMarker(dish, store.state.content) ? t('admin.catalog.inPublishedDocument') : t('admin.catalog.notPublished'),
        )}</p>
      </div>`;

    openDialog({
      title: dishName(dish),
      subtitle: dish.sku || dish.id,
      bodyHtml: body,
      footerHtml: `<a class="admin-btn admin-btn--ghost" href="index.html#/products">${esc(
        t('admin.catalog.editInOwnerTools'),
      )}</a>
      <button class="admin-btn admin-btn--primary" type="button" data-dialog-close>${esc(
        t('admin.closeDialog'),
      )}</button>`,
    });

  }

  async function toggleAvailableNow(id, button) {
    const dish = dishById(store.state.content, id);
    if (!dish || button.disabled) return;
    button.disabled = true;

    try {
      const availableNow = dish.availableNow !== true;
      await updateDocument(productsRef, dish.id, { availableNow });
      showToast(t(availableNow ? 'admin.catalog.availableNowEnabled' : 'admin.catalog.availableNowDisabled'));
      await store.load();
    } catch (error) {
      showToast(`${t('admin.catalog.availableNowSaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
      button.disabled = false;
    }
  }

  /* ------------------------------------------------------------- events */

  container.addEventListener(
    'change',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      if (target.id === 'catCategory') {
        view.category = target.value;
        view.page = 1;
        render();
        container.querySelector('#catCategory')?.focus();
        return;
      }
      if (target.id === 'catAvailability') {
        view.availability = target.value;
        view.page = 1;
        render();
        container.querySelector('#catAvailability')?.focus();
        return;
      }
      if (target.id === 'catSort') {
        view.sort = SORT_OPTIONS.includes(target.value) ? target.value : 'featured';
        view.page = 1;
        render();
        container.querySelector('#catSort')?.focus();
        return;
      }
      if (target.id === 'catPageSize') {
        view.pageSize = PAGE_SIZES.includes(Number(target.value)) ? Number(target.value) : PAGE_SIZE;
        view.page = 1;
        render();
        container.querySelector('#catPageSize')?.focus();
      }
    },
    { signal: listeners.signal },
  );

  container.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return;

      if (event.target.closest('[data-cat-refresh], [data-cat-retry]')) {
        store.load();
        return;
      }

      if (event.target.closest('[data-product-add]')) {
        openProductEditor();
        return;
      }

      const editButton = event.target.closest('[data-dish-edit]');
      if (editButton) {
        const dish = dishById(store.state.content, editButton.dataset.dishEdit);
        if (dish) openProductEditor(dish);
        return;
      }

      const availableNowButton = event.target.closest('[data-available-now]');
      if (availableNowButton) {
        toggleAvailableNow(availableNowButton.dataset.availableNow, availableNowButton);
        return;
      }

      const deleteButton = event.target.closest('[data-dish-delete]');
      if (deleteButton) {
        if (ctx.isOwner !== true) return;
        const dish = dishById(store.state.content, deleteButton.dataset.dishDelete);
        if (!dish) return;
        const close = openDialog({
          title: t('admin.deleteProduct'),
          subtitle: dishName(dish),
          bodyHtml: `<p>${esc(t('admin.catalog.deleteConfirmText', { name: dishName(dish) }))}</p>
            <p class="admin-alert admin-alert--error" data-product-delete-error role="alert" hidden></p>`,
          footerHtml: `
            <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('admin.cancel'))}</button>
            <button class="admin-btn admin-btn--danger" type="button" data-product-delete-confirm>${icon('i-trash')} ${esc(t('admin.catalog.deleteConfirm'))}</button>`,
        });
        const dialogDocument = container.ownerDocument;
        const confirmButton = dialogDocument.querySelector('[data-product-delete-confirm]');
        const error = dialogDocument.querySelector('[data-product-delete-error]');
        confirmButton?.addEventListener('click', async () => {
          if (ctx.isOwner !== true || confirmButton.disabled) return;
          confirmButton.disabled = true;
          if (error) error.hidden = true;
          try {
            await deleteDocument(productsRef, dish.id);
            close();
            showToast(t('admin.catalog.productDeleted'));
            try {
              await writeAdminActivity({
                user: ctx.user,
                type: 'product.deleted',
                targetId: dish.id,
                description: dishName(dish),
              });
            } catch (activityError) {
              showToast(`${t('admin.activityPage.writeError')}${activityError?.code ? ` (${activityError.code})` : ''}`, 'error');
            }
            await store.load();
          } catch (deleteError) {
            if (error) {
              error.textContent = `${t('admin.catalog.deleteError')}${deleteError?.code ? ` (${deleteError.code})` : ''}`;
              error.hidden = false;
            }
            confirmButton.disabled = false;
          }
        });
        return;
      }

      const pager = event.target.closest('[data-cat-page]');
      if (pager) {
        const pages = pageCount(filtered().length);
        if (pager.dataset.catPage === 'next') view.page = Math.min(pages, view.page + 1);
        else view.page = Math.max(1, view.page - 1);
        render();
        container.querySelector(`[data-cat-page="${pager.dataset.catPage}"]`)?.focus();
        return;
      }


      const button = event.target.closest('[data-dish-id]');
      if (button) {
        const dish = dishById(store.state.content, button.dataset.dishId);
        if (dish) openDish(dish);
      }
    },
    { signal: listeners.signal },
  );

  store.onRender(render);
  render();
  store.load();

  return {
    relabel() {
      render();
    },
    setQuery(value) {
      view.query = String(value || '');
      view.page = 1;
      render();
    },
    destroy() {
      listeners.abort();
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Module 03 · Categories                                                     */
/* -------------------------------------------------------------------------- */

export function mountCategories(container, ctx = {}) {
  const store = createCatalogStore(ctx);
  const listeners = new AbortController();
  const view = { query: '' };
  let categoryBusy = false;

  function rows() {
    const list = categoriesOf(store.state.content);
    const needle = view.query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((category) =>
      [category.id, localeName(category.name), category.name?.en, category.name?.ar, category.emoji]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }

  function counts() {
    const dishes = dishesOf(store.state.content);
    const map = new Map();
    for (const dish of dishes) {
      const key = String(dish.category || '');
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }

  function introMarkup() {
    return `
      <section class="admin-page-intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-tag')} ${esc(t('admin.categories'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.catalog.categoriesSub'))}</p>
          <p class="admin-page-intro__meta">${esc(publishNote(store.state.publishedAt))}</p>
        </div>
        <div class="admin-toolbar">
          <span class="admin-section__meta">${esc(
            store.state.content
              ? `${formatNumber(categoriesOf(store.state.content).length)} ${t('admin.catalog.categoriesUnit')}`
              : '—',
          )}</span>
          <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-refresh>
            ${icon('i-refresh')} ${esc(t('admin.refresh'))}
          </button>
          <button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-cat-add${store.state.loading || !store.state.content || categoryBusy ? ' disabled' : ''}>
            ${icon('i-edit')} ${esc(t('admin.catalog.categoryAdd'))}
          </button>
        </div>
      </section>`;
  }

  function gridMarkup() {
    const allCategories = orderedCategories(categoriesOf(store.state.content));
    const list = rows();
    const totals = counts();
    const dishes = dishesOf(store.state.content);
    const visible = visibleDishesOf(store.state.content);

    if (!list.length) {
      if (view.query) {
        return emptyState({
          iconName: 'i-search',
          title: t('admin.searchNoResults'),
          text: t('admin.catalog.noCategoriesSearch'),
        });
      }
      return emptyState({
        iconName: 'i-tag',
        title: t('admin.catalog.noCategoriesTitle'),
        text: t('admin.catalog.noCategoriesText'),
        actions: `<a class="admin-btn admin-btn--ghost admin-btn--sm" href="index.html#/categories">${esc(
          t('admin.catalog.openEditor'),
        )}</a>`,
      });
    }

    const unused = list.filter((category) => !totals.get(category.id)).length;

    const cards = list
      .map((category) => {
        const orderIndex = allCategories.findIndex((entry) => entry.id === category.id);
        const total = totals.get(category.id) || 0;
        const shown = dishes.filter(
          (dish) => dish.category === category.id && dish.visible !== false,
        ).length;
        const available = dishes.filter(
          (dish) => dish.category === category.id && dish.available !== false,
        ).length;
        const ratio = dishes.length ? Math.round((total / dishes.length) * 100) : 0;

        return `
          <article class="admin-cat${category.visible === false ? ' admin-cat--hidden' : ''}">
            <div class="admin-cat__head">
              <span class="admin-cat__emoji" aria-hidden="true">${esc(category.emoji || '🍰')}</span>
              <div class="admin-cat__titles">
                <h3 class="admin-cat__name">${esc(localeName(category.name) || category.id)}</h3>
                <p class="admin-cat__id"><span class="admin-mono">${esc(category.id)}</span></p>
              </div>
              ${category.visible === false ? `<span class="admin-badge admin-badge--cancelled">${esc(t('admin.catalog.categoryHidden'))}</span>` : ''}
            </div>
            ${
              localeName(category.tagline)
                ? `<p class="admin-cat__tagline">${esc(localeName(category.tagline))}</p>`
                : ''
            }
            <div class="admin-cat__stats">
              <span><strong>${esc(formatNumber(total))}</strong> ${esc(t('admin.catalog.productsUnit'))}</span>
              <span><strong>${esc(formatNumber(shown))}</strong> ${esc(t('admin.catalog.visibleUnit'))}</span>
              <span><strong>${esc(formatNumber(available))}</strong> ${esc(t('admin.catalog.availableUnit'))}</span>
            </div>
            <div class="admin-status-row">
              <span class="admin-status-row__label">${esc(t('admin.catalog.catalogueShare'))}</span>
              <span class="admin-status-row__track" role="presentation">
                <span class="admin-status-row__fill" style="width: ${ratio}%"></span>
              </span>
              <span class="admin-status-row__value">${esc(`${formatNumber(ratio)}%`)}</span>
            </div>
            <div class="admin-cat__actions">
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-edit="${esc(category.id)}"${categoryBusy ? ' disabled' : ''}>${esc(t('admin.catalog.categoryEdit'))}</button>
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-move="up" data-category-id="${esc(category.id)}"${orderIndex <= 0 || categoryBusy ? ' disabled' : ''}>${esc(t('admin.catalog.categoryMoveUp'))}</button>
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-move="down" data-category-id="${esc(category.id)}"${orderIndex < 0 || orderIndex >= allCategories.length - 1 || categoryBusy ? ' disabled' : ''}>${esc(t('admin.catalog.categoryMoveDown'))}</button>
              <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-cat-visibility="${esc(category.id)}"${categoryBusy ? ' disabled' : ''}>${esc(category.visible === false ? t('admin.catalog.categoryShow') : t('admin.catalog.categoryHide'))}</button>
            </div>
            ${
              total === 0
                ? `<p class="admin-cat__warn">${icon('i-alert')} ${esc(t('admin.catalog.categoryEmpty'))}</p>`
                : ''
            }
          </article>`;
      })
      .join('');

    return `
      <div class="admin-cat-grid">${cards}</div>
      ${
        unused > 0
          ? `<p class="admin-cat__summary">${esc(
              t('admin.catalog.categoriesSummary', {
                used: formatNumber(list.length - unused),
                unused: formatNumber(unused),
              }),
            )}</p>`
          : `<p class="admin-cat__summary">${esc(
              t('admin.catalog.categoriesAllUsed', { count: formatNumber(list.length) }),
            )}</p>`
      }
      <p class="admin-cat__summary admin-cat__summary--muted">${esc(
        t('admin.catalog.categoryIdNote', {
          count: formatNumber(dishes.length),
          visible: formatNumber(visible.length),
        }),
      )}</p>`;
  }

  function bodyMarkup() {
    if (store.state.loading) {
      return `
        <div class="admin-cat-grid">
          <div class="admin-cat"><div class="admin-skeleton admin-skeleton--label"></div><div class="admin-skeleton admin-skeleton--value"></div></div>
          <div class="admin-cat"><div class="admin-skeleton admin-skeleton--label"></div><div class="admin-skeleton admin-skeleton--value"></div></div>
          <div class="admin-cat"><div class="admin-skeleton admin-skeleton--label"></div><div class="admin-skeleton admin-skeleton--value"></div></div>
        </div>`;
    }

    if (store.state.error) return loadErrorMarkup();
    if (!store.state.content) {
      return emptyState({
        iconName: 'i-tag',
        title: t('admin.catalog.emptyTitle'),
        text: t('admin.catalog.emptyText'),
        actions: `<a class="admin-btn admin-btn--ghost admin-btn--sm" href="index.html#/categories">${esc(
          t('admin.catalog.openEditor'),
        )}</a>`,
      });
    }

    return gridMarkup();
  }

  function render() {
    container.innerHTML = `${introMarkup()}${noticeMarkup()}<div>${bodyMarkup()}</div>`;
  }

  function categoryIdFor(name) {
    const base = String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'category';
    const used = new Set(categoriesOf(store.state.content).map((category) => category.id));
    let id = base;
    let suffix = 2;
    while (used.has(id)) id = `${base}-${suffix++}`;
    return id;
  }

  function nextCategorySortOrder() {
    return orderedCategories(categoriesOf(store.state.content)).reduce((highest, category, index) => {
      const order = Number(category.sortOrder);
      return Math.max(highest, Number.isFinite(order) ? order : index);
    }, -1) + 1;
  }

  function openCategoryEditor(category = null) {
    const editing = Boolean(category);
    const proposedId = category?.id || categoryIdFor('category');
    const body = `
      <form id="categoryEditorForm" class="admin-product-form" novalidate>
        <div class="admin-product-form__grid">
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.categoryId'))}</span>
            <input class="admin-input" name="id" value="${esc(proposedId)}" ${editing ? 'readonly' : ''} required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.categoryEmoji'))}</span>
            <input class="admin-input" name="emoji" value="${esc(category?.emoji || '')}" maxlength="8" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.nameEn'))}</span>
            <input class="admin-input" name="nameEn" value="${esc(category?.name?.en || '')}" required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.nameAr'))}</span>
            <input class="admin-input" name="nameAr" value="${esc(category?.name?.ar || '')}" dir="rtl" required />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.categoryTaglineEn'))}</span>
            <input class="admin-input" name="taglineEn" value="${esc(category?.tagline?.en || '')}" />
          </label>
          <label class="admin-field">
            <span class="admin-field__label">${esc(t('admin.catalog.categoryTaglineAr'))}</span>
            <input class="admin-input" name="taglineAr" value="${esc(category?.tagline?.ar || '')}" dir="rtl" />
          </label>
        </div>
        <p class="admin-alert admin-alert--error" data-category-error role="alert" hidden></p>
      </form>`;
    const close = openDialog({
      title: editing ? t('admin.catalog.categoryEdit') : t('admin.catalog.categoryAdd'),
      subtitle: category?.id || '',
      bodyHtml: body,
      footerHtml: `
        <button class="admin-btn admin-btn--ghost" type="button" data-dialog-close>${esc(t('admin.cancel'))}</button>
        <button class="admin-btn admin-btn--primary" type="submit" form="categoryEditorForm">${esc(t('admin.save'))}</button>`,
    });
    const form = container.ownerDocument.querySelector('#categoryEditorForm');
    if (!editing) {
      const idInput = form?.elements.namedItem('id');
      const nameInput = form?.elements.namedItem('nameEn');
      let idWasEdited = false;
      idInput?.addEventListener('input', () => {
        idWasEdited = true;
      });
      nameInput?.addEventListener('input', () => {
        if (!idWasEdited && idInput) idInput.value = categoryIdFor(nameInput.value);
      });
    }
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const error = form.querySelector('[data-category-error]');
      const data = new FormData(form);
      const id = String(data.get('id') || '').trim();
      const nameEn = String(data.get('nameEn') || '').trim();
      const nameAr = String(data.get('nameAr') || '').trim();
      const submit = form.ownerDocument.querySelector('[type="submit"][form="categoryEditorForm"]');

      if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(id) || !nameEn || !nameAr) {
        error.textContent = t('admin.catalog.categoryValidation');
        error.hidden = false;
        return;
      }

      categoryBusy = true;
      render();
      if (submit) submit.disabled = true;
      try {
        if (!editing && await getDocument(categoriesRef, id)) {
          error.textContent = t('admin.catalog.categoryIdExists');
          error.hidden = false;
          categoryBusy = false;
          render();
          return;
        }
        const categoryData = {
          name: { en: nameEn, ar: nameAr },
          emoji: String(data.get('emoji') || '').trim(),
          tagline: {
            en: String(data.get('taglineEn') || '').trim(),
            ar: String(data.get('taglineAr') || '').trim(),
          },
          sortOrder: editing
            ? Number.isFinite(Number(category.sortOrder))
              ? Number(category.sortOrder)
              : orderedCategories(categoriesOf(store.state.content)).findIndex((entry) => entry.id === category.id)
            : nextCategorySortOrder(),
          visible: category?.visible !== false,
        };
        if (editing) {
          await updateDocument(categoriesRef, category.id, categoryData);
        } else {
          await writeDocuments([{ type: 'set', collectionRef: categoriesRef, id, data: categoryData }]);
        }
        close();
        showToast(t(editing ? 'admin.catalog.categorySaved' : 'admin.catalog.categoryCreated'));
        await store.load();
      } catch (errorValue) {
        error.textContent = `${t('admin.catalog.categorySaveError')}${errorValue?.code ? ` (${errorValue.code})` : ''}`;
        error.hidden = false;
      } finally {
        categoryBusy = false;
        if (submit) submit.disabled = false;
        render();
      }
    });
  }

  async function moveCategory(categoryId, direction) {
    if (categoryBusy) return;
    const list = orderedCategories(categoriesOf(store.state.content));
    const index = list.findIndex((category) => category.id === categoryId);
    const destination = index + (direction === 'up' ? -1 : 1);
    if (index < 0 || destination < 0 || destination >= list.length) return;
    [list[index], list[destination]] = [list[destination], list[index]];
    categoryBusy = true;
    render();
    try {
      await writeDocuments(list.map((category, sortOrder) => ({
        type: 'update',
        collectionRef: categoriesRef,
        id: category.id,
        data: { sortOrder },
      })));
      showToast(t('admin.catalog.categoryReordered'));
      await store.load();
    } catch (error) {
      showToast(`${t('admin.catalog.categorySaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      categoryBusy = false;
      render();
    }
  }

  async function toggleCategoryVisibility(categoryId) {
    if (categoryBusy) return;
    const category = categoriesOf(store.state.content).find((entry) => entry.id === categoryId);
    if (!category) return;
    categoryBusy = true;
    render();
    try {
      await updateDocument(categoriesRef, category.id, { visible: category.visible === false });
      showToast(t(category.visible === false ? 'admin.catalog.categoryShown' : 'admin.catalog.categoryHiddenToast'));
      await store.load();
    } catch (error) {
      showToast(`${t('admin.catalog.categorySaveError')}${error?.code ? ` (${error.code})` : ''}`, 'error');
    } finally {
      categoryBusy = false;
      render();
    }
  }

  container.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('[data-cat-refresh], [data-cat-retry]')) {
        store.load();
        return;
      }
      if (event.target.closest('[data-cat-add]')) {
        openCategoryEditor();
        return;
      }
      const edit = event.target.closest('[data-cat-edit]');
      if (edit) {
        const category = categoriesOf(store.state.content).find((entry) => entry.id === edit.dataset.catEdit);
        if (category) openCategoryEditor(category);
        return;
      }
      const move = event.target.closest('[data-cat-move]');
      if (move) {
        moveCategory(move.dataset.categoryId, move.dataset.catMove);
        return;
      }
      const visibility = event.target.closest('[data-cat-visibility]');
      if (visibility) toggleCategoryVisibility(visibility.dataset.catVisibility);
    },
    { signal: listeners.signal },
  );

  store.onRender(render);
  render();
  store.load();

  return {
    relabel() {
      render();
    },
    setQuery(value) {
      view.query = String(value || '');
      render();
    },
    destroy() {
      listeners.abort();
    },
  };
}