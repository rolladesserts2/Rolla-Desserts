/**
 * ROLLA DESSERTS — protected owner dashboard.
 *
 * Access is decided by Firebase Auth plus the trusted owner check in
 * store/auth.js (custom claim or adminUsers document). Nothing here trusts a
 * browser-supplied role.
 *
 * Products and website content are edited as a draft in
 * storeSettings/siteDraft and only become public after Publish writes
 * storeSettings/site.
 */

import { initI18n, t, getLang } from '../store/i18n.js';
import {
  watchAuth,
  isOwner,
  signOutUser,
  getAllOrders,
  updateOrderStatus,
  formatOrderDate,
  orderTotal,
} from '../store/auth.js';
import {
  loadDraftContent,
  loadPublishedContent,
  saveDraft,
  publishContent,
  normalizeContent,
} from '../store/content.js';

initI18n();

const lang = getLang();

const accessLoading = document.getElementById('accessLoading');
const accessDenied = document.getElementById('accessDenied');
const accessError = document.getElementById('accessError');
const dashboard = document.getElementById('dashboard');
const signOutBtn = document.getElementById('signOutBtn');

const statTotal = document.getElementById('statTotal');
const statPending = document.getElementById('statPending');
const statConfirmed = document.getElementById('statConfirmed');
const statCompleted = document.getElementById('statCompleted');
const recentOrders = document.getElementById('recentOrders');

const productRows = document.getElementById('productRows');
const editorProductRows = document.getElementById('editorProductRows');
const productForm = document.getElementById('productForm');
const productFormTitle = document.getElementById('productFormTitle');
const productError = document.getElementById('productError');
const productPreview = document.getElementById('productPreview');
const toggleVisible = document.getElementById('toggleVisible');
const toggleAvailable = document.getElementById('toggleAvailable');
const productDelete = document.getElementById('productDelete');
const addProductBtn = document.getElementById('addProductBtn');
const addProductBtn2 = document.getElementById('addProductBtn2');
const productCancel = document.getElementById('productCancel');

const orderRows = document.getElementById('orderRows');
const ordersEmpty = document.getElementById('ordersEmpty');
const ordersError = document.getElementById('ordersError');

const categoryList = document.getElementById('categoryList');
const addCategoryBtn = document.getElementById('addCategoryBtn');

// Featured products
const featuredList = document.getElementById('featuredList');
const featuredDishSelect = document.getElementById('featuredDishSelect');
const addFeaturedBtn = document.getElementById('addFeaturedBtn');
const featuredError = document.getElementById('featuredError');

const saveDraftBtn = document.getElementById('saveDraftBtn');
const publishBtn = document.getElementById('publishBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const editorError = document.getElementById('editorError');
const editorMsg = document.getElementById('editorMsg');
const editorNote = document.getElementById('editorNote');

const STATUS_OPTIONS = [
  ['pending', 'owner.pending'],
  ['confirmed', 'owner.confirmed'],
  ['preparing', 'account.statusPreparing'],
  ['outfordelivery', 'account.statusOutForDelivery'],
  ['completed', 'owner.completed'],
  ['cancelled', 'account.statusCancelled'],
];

let ownerUser = null;
let content = null;
let orders = [];
let editingId = null;
let flags = { visible: true, available: true };

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function defaults() {
  const data = window.ROLLA_DATA || { categories: [], dishes: [], heroSlides: [], ui: { en: {}, ar: {} } };
  return {
    categories: clone(data.categories || []),
    dishes: clone(data.dishes || []),
    heroSlides: clone(data.heroSlides || []),
    ui: clone(data.ui || { en: {}, ar: {} }),
  };
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPath(object, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), object);
}

function setPath(object, path, value) {
  const keys = path.split('.');
  let target = object;
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (!target[keys[i]] || typeof target[keys[i]] !== 'object') target[keys[i]] = {};
    target = target[keys[i]];
  }
  target[keys[keys.length - 1]] = value;
}

function categoryName(id) {
  const category = content.categories.find((entry) => entry.id === id);
  if (!category) return id;
  return category.name?.[lang] || category.name?.en || id;
}

function statusLabel(status) {
  const match = STATUS_OPTIONS.find(([value]) => value === String(status || '').toLowerCase());
  return match ? t(match[1]) : String(status || '—');
}

/* --------------------------------------------------------------------------
   Tabs
   -------------------------------------------------------------------------- */

document.querySelectorAll('.owner-tab[data-panel]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.owner-tab[data-panel]').forEach((entry) => {
      entry.classList.toggle('is-active', entry === tab);
    });
    document.querySelectorAll('.owner-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === tab.dataset.panel);
    });
    if (tab.dataset.panel === 'orders') renderOrders();
  });
});

document.querySelectorAll('.owner-tab[data-editor]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.owner-tab[data-editor]').forEach((entry) => {
      entry.classList.toggle('is-active', entry === tab);
    });
    document.querySelectorAll('.editor-section').forEach((section) => {
      section.classList.toggle('is-active', section.dataset.editor === tab.dataset.editor);
    });
    if (tab.dataset.editor === 'menu') renderCategories();
    if (tab.dataset.editor === 'featured') renderFeatured();
  });
});

/* --------------------------------------------------------------------------
   Products
   -------------------------------------------------------------------------- */

function renderProducts() {
  const rows = content.dishes
    .map((dish) => {
      const name = dish.name?.[lang] || dish.name?.en || dish.id;
      return `<tr data-id="${escapeHtml(dish.id)}">
        <td>${escapeHtml(name)}</td>
        <td>${escapeHtml(categoryName(dish.category))}</td>
        <td class="num">${escapeHtml(String(dish.price))}</td>
        <td><button type="button" class="toggle-chip ${dish.visible !== false ? 'is-on' : 'is-off'}" data-toggle="visible">${dish.visible !== false ? '✓' : '✕'}</button></td>
        <td><button type="button" class="toggle-chip ${dish.available !== false ? 'is-on' : 'is-off'}" data-toggle="available">${dish.available !== false ? '✓' : '✕'}</button></td>
        <td><button type="button" class="mini-btn" data-edit-dish>${escapeHtml(t('owner.editProduct'))}</button></td>
      </tr>`;
    })
    .join('');

  productRows.innerHTML = rows;
  if (editorProductRows) {
    editorProductRows.innerHTML = content.dishes
      .map((dish) => {
        const name = dish.name?.[lang] || dish.name?.en || dish.id;
        return `<tr data-id="${escapeHtml(dish.id)}">
          <td>${escapeHtml(name)}</td>
          <td>${escapeHtml(categoryName(dish.category))}</td>
          <td class="num">${escapeHtml(String(dish.price))}</td>
          <td>${dish.visible !== false ? '✓' : '✕'}</td>
          <td><button type="button" class="mini-btn" data-edit-dish>${escapeHtml(t('owner.editProduct'))}</button></td>
        </tr>`;
      })
      .join('');
  }
}

function fillCategorySelect(select) {
  select.innerHTML = content.categories
    .map(
      (category) =>
        `<option value="${escapeHtml(category.id)}">${escapeHtml(
          category.name?.[lang] || category.name?.en || category.id,
        )}</option>`,
    )
    .join('');
}

function openProductForm(dish) {
  editingId = dish ? dish.id : null;
  productForm.hidden = false;
  productError.classList.remove('is-visible');
  productFormTitle.textContent = dish ? t('owner.editProduct') : t('owner.addProduct');

  const form = productForm;
  form.elements.nameEn.value = dish?.name?.en || '';
  form.elements.nameAr.value = dish?.name?.ar || '';
  form.elements.price.value = dish?.price ?? '';
  form.elements.descEn.value = dish?.desc?.en || '';
  form.elements.descAr.value = dish?.desc?.ar || '';
  form.elements.ingEn.value = dish?.ingredients?.en || '';
  form.elements.ingAr.value = dish?.ingredients?.ar || '';
  form.elements.img.value = dish?.img || '';
  form.elements.img2.value = dish?.img2 || '';

  fillCategorySelect(form.elements.category);
  if (dish?.category) form.elements.category.value = dish.category;

  flags = { visible: dish ? dish.visible !== false : true, available: dish ? dish.available !== false : true };
  paintFlags();
  paintPreview();
  productDelete.classList.toggle('hidden', !dish);

  productForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function paintFlags() {
  toggleVisible.classList.toggle('is-on', flags.visible);
  toggleVisible.classList.toggle('is-off', !flags.visible);
  toggleAvailable.classList.toggle('is-on', flags.available);
  toggleAvailable.classList.toggle('is-off', !flags.available);
}

function paintPreview() {
  const url = productForm.elements.img.value.trim();
  if (!url) {
    productPreview.hidden = true;
    productPreview.removeAttribute('src');
    return;
  }
  productPreview.src = url;
  productPreview.hidden = false;
}

function closeProductForm() {
  productForm.hidden = true;
  editingId = null;
  productForm.reset();
  productPreview.hidden = true;
}

function saveProduct(event) {
  event.preventDefault();
  productError.classList.remove('is-visible');

  const form = productForm;
  const nameEn = form.elements.nameEn.value.trim();
  const nameAr = form.elements.nameAr.value.trim();
  const price = Number(form.elements.price.value);

  if (!nameEn || !nameAr || !Number.isFinite(price) || price < 0) {
    productError.textContent = t('common.required', lang);
    productError.classList.add('is-visible');
    return;
  }

  const payload = {
    id: editingId || `dish-${Date.now()}`,
    category: form.elements.category.value,
    price,
    img: form.elements.img.value.trim() || 'assets/images/rolla/og-rolla.jpg',
    img2: form.elements.img2.value.trim() || form.elements.img.value.trim() || 'assets/images/rolla/og-rolla.jpg',
    name: { en: nameEn, ar: nameAr },
    desc: {
      en: form.elements.descEn.value.trim() || nameEn,
      ar: form.elements.descAr.value.trim() || nameAr,
    },
    ingredients: {
      en: form.elements.ingEn.value.trim(),
      ar: form.elements.ingAr.value.trim(),
    },
    visible: flags.visible,
    available: flags.available,
  };

  if (editingId) {
    const index = content.dishes.findIndex((dish) => dish.id === editingId);
    if (index >= 0) content.dishes[index] = { ...content.dishes[index], ...payload };
  } else {
    content.dishes.push(payload);
  }

  renderProducts();
  closeProductForm();
  markDirty();
}

function deleteEditingDish() {
  if (!editingId) return;
  content.dishes = content.dishes.filter((dish) => dish.id !== editingId);
  renderProducts();
  closeProductForm();
  markDirty();
}

[productRows, editorProductRows].forEach((body) => {
  if (!body) return;
  body.addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const dish = content.dishes.find((entry) => entry.id === row.dataset.id);
    if (!dish) return;

    const toggle = event.target.closest('[data-toggle]');
    if (toggle) {
      if (toggle.dataset.toggle === 'visible') dish.visible = dish.visible === false;
      else dish.available = dish.available === false;
      renderProducts();
      markDirty();
      return;
    }

    if (event.target.closest('[data-edit-dish]')) {
      openProductForm(dish);
    }
  });
});

addProductBtn.addEventListener('click', () => openProductForm(null));
if (addProductBtn2) addProductBtn2.addEventListener('click', () => openProductForm(null));
productCancel.addEventListener('click', closeProductForm);
productDelete.addEventListener('click', deleteEditingDish);
productForm.addEventListener('submit', saveProduct);
toggleVisible.addEventListener('click', () => {
  flags.visible = !flags.visible;
  paintFlags();
});
toggleAvailable.addEventListener('click', () => {
  flags.available = !flags.available;
  paintFlags();
});
productForm.elements.img.addEventListener('input', paintPreview);

/* --------------------------------------------------------------------------
   Categories
   -------------------------------------------------------------------------- */

function renderCategories() {
  if (!categoryList) return;
  categoryList.innerHTML = content.categories
    .map(
      (category, index) => `
      <div class="editor-cat" data-index="${index}">
        <span aria-hidden="true">${escapeHtml(category.emoji || '🍰')}</span>
        <span class="editor-cat__name">${escapeHtml(category.name?.[lang] || category.name?.en || category.id)}</span>
        <span class="editor-cat__tag">${escapeHtml(category.id)}</span>
        <span class="editor-cat__actions">
          <button type="button" class="mini-btn" data-cat="rename">${escapeHtml(t('owner.editProduct'))}</button>
          <button type="button" class="mini-btn mini-btn--danger" data-cat="delete">${escapeHtml(t('owner.deleteCategory'))}</button>
        </span>
      </div>`,
    )
    .join('');
}

function addCategory() {
  const id = `cat-${Date.now()}`;
  content.categories.push({
    id,
    emoji: '🍰',
    name: { en: 'New Category', ar: 'فئة جديدة' },
    tagline: { en: '', ar: '' },
  });
  renderCategories();
  renderProducts();
  markDirty();
}

if (addCategoryBtn) addCategoryBtn.addEventListener('click', addCategory);

if (categoryList) {
  categoryList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cat]');
    if (!button) return;
    const row = button.closest('[data-index]');
    const index = Number(row.dataset.index);
    const category = content.categories[index];
    if (!category) return;

    if (button.dataset.cat === 'delete') {
      const inUse = content.dishes.some((dish) => dish.category === category.id);
      if (inUse) {
        editorError.textContent = t('owner.categoryInUse', lang);
        editorError.classList.add('is-visible');
        return;
      }
      editorError.classList.remove('is-visible');
      content.categories.splice(index, 1);
      renderCategories();
      renderProducts();
      markDirty();
      return;
    }

    if (button.dataset.cat === 'rename') {
      const en = window.prompt('Name (English)', category.name?.en || '');
      if (en === null) return;
      const ar = window.prompt('Name (Arabic)', category.name?.ar || '') || en;
      category.name = { en: en || category.name?.en || category.id, ar };
      renderCategories();
      renderProducts();
      markDirty();
    }
  });
}

/* --------------------------------------------------------------------------
   Featured Products
   -------------------------------------------------------------------------- */

function renderFeatured() {
  if (!featuredList) return;
  const featuredIds = content.featuredProductIds || [];
  const dishes = content.dishes || [];
  
  featuredList.innerHTML = featuredIds
    .map((id, index) => {
      const dish = dishes.find((d) => d.id === id);
      const name = dish ? (dish.name?.[lang] || dish.name?.en || dish.id) : `[${id}]`;
      return `
        <li class="featured-item" data-index="${index}" data-id="${escapeHtml(id)}">
          <span class="featured-item__handle" aria-hidden="true">☰</span>
          <span class="featured-item__name">${escapeHtml(name)}</span>
          <span class="featured-item__tag">${escapeHtml(id)}</span>
          <button type="button" class="mini-btn mini-btn--danger" data-featured="remove" aria-label="${escapeHtml(t('owner.removeFeatured', lang))}">${escapeHtml(t('owner.remove'))}</button>
        </li>`;
    })
    .join('');

  // Populate select with dishes not already featured
  if (featuredDishSelect) {
    const availableDishes = dishes.filter((d) => !featuredIds.includes(d.id));
    featuredDishSelect.innerHTML = `
      <option value="">${escapeHtml(t('owner.selectDish', lang))}</option>
      ${availableDishes
        .map(
          (dish) =>
            `<option value="${escapeHtml(dish.id)}">${escapeHtml(dish.name?.[lang] || dish.name?.en || dish.id)}</option>`
        )
        .join('')}
    `;
  }
}

function addFeatured() {
  if (!featuredDishSelect) return;
  const dishId = featuredDishSelect.value;
  if (!dishId) return;

  if (!content.featuredProductIds) content.featuredProductIds = [];
  if (!content.featuredProductIds.includes(dishId)) {
    content.featuredProductIds.push(dishId);
    renderFeatured();
    markDirty();
  }
  featuredDishSelect.value = '';
}

function removeFeatured(index) {
  if (!content.featuredProductIds) return;
  content.featuredProductIds.splice(index, 1);
  renderFeatured();
  markDirty();
}

function moveFeatured(fromIndex, toIndex) {
  if (!content.featuredProductIds) return;
  const [item] = content.featuredProductIds.splice(fromIndex, 1);
  content.featuredProductIds.splice(toIndex, 0, item);
  renderFeatured();
  markDirty();
}

if (addFeaturedBtn) {
  addFeaturedBtn.addEventListener('click', addFeatured);
}

if (featuredList) {
  featuredList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-featured="remove"]');
    if (button) {
      const item = button.closest('[data-index]');
      if (item) removeFeatured(Number(item.dataset.index));
      return;
    }
  });

  // Drag and drop for reordering
  let dragIndex = null;
  featuredList.addEventListener('dragstart', (event) => {
    const item = event.target.closest('[data-index]');
    if (item) {
      dragIndex = Number(item.dataset.index);
      item.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
    }
  });

  featuredList.addEventListener('dragend', (event) => {
    const item = event.target.closest('[data-index]');
    if (item) item.classList.remove('dragging');
    dragIndex = null;
  });

  featuredList.addEventListener('dragover', (event) => {
    event.preventDefault();
    const item = event.target.closest('[data-index]');
    if (item && dragIndex !== null) {
      const targetIndex = Number(item.dataset.index);
      if (targetIndex !== dragIndex) {
        moveFeatured(dragIndex, targetIndex);
        dragIndex = targetIndex;
      }
    }
  });
}

/* --------------------------------------------------------------------------
   Orders
   -------------------------------------------------------------------------- */

function renderOverview() {
  statTotal.textContent = String(orders.length);
  statPending.textContent = String(orders.filter((o) => o.status === 'pending').length);
  statConfirmed.textContent = String(orders.filter((o) => o.status === 'confirmed').length);
  statCompleted.textContent = String(orders.filter((o) => o.status === 'completed').length);

  if (!orders.length) {
    recentOrders.textContent = t('owner.noOrdersText', lang);
    recentOrders.classList.add('owner-empty');
    return;
  }

  const rows = orders
    .slice(0, 6)
    .map(
      (order) => `
      <div class="order-card">
        <div class="order-card__head">
          <span class="order-card__ref">${escapeHtml(order.reference || order.id)}</span>
          <span class="badge">${escapeHtml(statusLabel(order.status))}</span>
        </div>
        <div class="order-card__date">${escapeHtml(formatOrderDate(order.createdAt, lang))}</div>
        <div class="order-card__foot">
          <span class="order-card__total">${orderTotal(order)} EGP</span>
          <span class="store-hint">${escapeHtml(order.customer?.fullName || '—')}</span>
        </div>
      </div>`,
    )
    .join('');

  recentOrders.classList.remove('owner-empty');
  recentOrders.innerHTML = `<div class="order-list">${rows}</div>`;
}

function renderOrders() {
  ordersError.classList.remove('is-visible');
  if (!orders.length) {
    orderRows.innerHTML = '';
    ordersEmpty.hidden = false;
    return;
  }
  ordersEmpty.hidden = true;

  orderRows.innerHTML = orders
    .map((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      const itemText = items
        .map((item) => {
          const name = item.name?.[lang] || item.name?.en || item.nameEn || item.productId;
          return `${escapeHtml(name)} × ${item.quantity}`;
        })
        .join('<br />');

      const options = STATUS_OPTIONS.map(
        ([value, key]) =>
          `<option value="${value}" ${order.status === value ? 'selected' : ''}>${escapeHtml(
            t(key, lang),
          )}</option>`,
      ).join('');

      return `<tr data-id="${escapeHtml(order.id)}">
        <td class="num">${escapeHtml(order.reference || order.id)}</td>
        <td>${escapeHtml(order.customer?.fullName || '—')}</td>
        <td class="num">${escapeHtml(order.customer?.phone || '—')}</td>
        <td>${escapeHtml(order.customer?.address || '—')}${
          order.customer?.landmark ? `<br /><span class="store-hint">${escapeHtml(order.customer.landmark)}</span>` : ''
        }</td>
        <td>${itemText || '—'}</td>
        <td class="num">${orderTotal(order)} EGP</td>
        <td>
          <select class="input" data-status-select style="min-width:9rem;padding:0.4rem 0.5rem;font-size:0.72rem">${options}</select>
        </td>
      </tr>`;
    })
    .join('');
}

orderRows.addEventListener('change', async (event) => {
  const select = event.target.closest('[data-status-select]');
  if (!select || !ownerUser) return;
  const row = select.closest('tr[data-id]');
  try {
    await updateOrderStatus(row.dataset.id, select.value, ownerUser.uid);
    const order = orders.find((entry) => entry.id === row.dataset.id);
    if (order) order.status = select.value;
    renderOverview();
  } catch {
    ordersError.textContent = t('owner.statusError', lang);
    ordersError.classList.add('is-visible');
  }
});

/* --------------------------------------------------------------------------
   Draft / publish
   -------------------------------------------------------------------------- */

let dirty = false;

function markDirty() {
  dirty = true;
  editorMsg.classList.remove('is-visible');
  editorNote.textContent = t('owner.draftNotice', lang);
}

function bindEditorInputs() {
  document.querySelectorAll('[data-edit]').forEach((input) => {
    input.value = getPath(content, input.dataset.edit) ?? '';
    input.addEventListener('input', () => {
      setPath(content, input.dataset.edit, input.value);
      markDirty();
    });
  });
  renderCategories();
}

function showEditorMessage(text) {
  editorMsg.textContent = text;
  editorMsg.classList.add('is-visible');
  editorError.classList.remove('is-visible');
}

function showEditorFailure(text) {
  editorError.textContent = text;
  editorError.classList.add('is-visible');
  editorMsg.classList.remove('is-visible');
}

saveDraftBtn.addEventListener('click', async () => {
  if (!ownerUser) return;
  const original = saveDraftBtn.textContent;
  saveDraftBtn.disabled = true;
  saveDraftBtn.textContent = t('common.saving', lang);
  try {
    await saveDraft(content, ownerUser);
    dirty = false;
    showEditorMessage(t('owner.draftSaved', lang));
  } catch {
    showEditorFailure(t('owner.saveError', lang));
  } finally {
    saveDraftBtn.disabled = false;
    saveDraftBtn.textContent = original;
  }
});

publishBtn.addEventListener('click', async () => {
  if (!ownerUser) return;
  const original = publishBtn.textContent;
  publishBtn.disabled = true;
  publishBtn.textContent = t('common.saving', lang);
  try {
    await publishContent(content, ownerUser);
    dirty = false;
    showEditorMessage(t('owner.published', lang));
    editorNote.textContent = t('owner.publishedNotice', lang);
  } catch {
    showEditorFailure(t('owner.publishError', lang));
  } finally {
    publishBtn.disabled = false;
    publishBtn.textContent = original;
  }
});

cancelEditBtn.addEventListener('click', async () => {
  if (dirty && !window.confirm(t('owner.discard', lang))) return;
  await loadContent();
  showEditorMessage(t('owner.noDraft', lang));
});

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

async function loadContent() {
  const draft = await loadDraftContent();
  const published = await loadPublishedContent();
  const base = defaults();

  if (draft && draft.content) {
    content = normalizeContent(draft.content, base);
    editorNote.textContent = t('owner.draftNotice', lang);
  } else if (published) {
    content = normalizeContent(published, base);
    editorNote.textContent = t('owner.publishedNotice', lang);
  } else {
    content = base;
    editorNote.textContent = t('owner.noDraft', lang);
  }

  dirty = false;
  renderProducts();
  renderCategories();
  renderFeatured();
  bindEditorInputs();
}

async function loadOrders() {
  try {
    orders = await getAllOrders();
  } catch {
    orders = [];
    ordersError.textContent = t('owner.loadError', lang);
    ordersError.classList.add('is-visible');
  }
  renderOverview();
  renderOrders();
}

function showAccess(section) {
  accessLoading.hidden = true;
  accessDenied.hidden = section !== 'denied';
  accessError.hidden = section !== 'error';
  dashboard.hidden = section !== 'ok';
}

watchAuth(async (user) => {
  if (!user) {
    window.location.href = 'sign-in.html?next=owner.html';
    return;
  }

  let owner = false;
  try {
    owner = await isOwner(user);
  } catch {
    showAccess('error');
    return;
  }

  if (!owner) {
    showAccess('denied');
    return;
  }

  ownerUser = user;
  showAccess('ok');
  await loadContent();
  await loadOrders();
});

if (signOutBtn) {
  signOutBtn.addEventListener('click', async () => {
    try {
      await signOutUser();
      window.location.href = 'index.html';
    } catch {
      /* ignore */
    }
  });
}