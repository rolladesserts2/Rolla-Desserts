/**
 * ROLLA DESSERTS — "build your box" page.
 *
 * The customer picks a budget and how many people the box is for. The page
 * builds a box from the live catalog, lets them swap any piece in one tap, and
 * drops the finished box into the same cart and order flow as everything else.
 */

import { addToCart } from '../store/cart.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { resolveImageSrc } from '../core/product-gallery.js';
import { buildBox, boxCartItems, swapBoxItem } from '../core/build-your-box.js';

const lang = (document.documentElement.lang || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en';
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const ui = {
  en: {
    budget: 'Budget',
    people: 'For how many people?',
    boxTitle: 'Your box',
    swap: 'Swap',
    total: 'Box total',
    remaining: 'Left in your budget',
    add: 'Add the box to the cart',
    empty: 'That budget is too small for anything on the menu. The cheapest item is {price}.',
    loading: 'Loading the menu…',
    each: 'each',
    pieces: 'pieces',
    piece: 'piece',
    perPerson: 'per person',
  },
  ar: {
    budget: 'الميزانية',
    people: 'لعدد كام شخص؟',
    boxTitle: 'البوكس بتاعك',
    swap: 'بدّل',
    total: 'إجمالي البوكس',
    remaining: 'فاضل من الميزانية',
    add: 'أضف البوكس للسلة',
    empty: 'الميزانية دي قليلة على أي صنف. أرخص صنف بـ {price}.',
    loading: 'بنحضر الأصناف…',
    each: 'للقطعة',
    pieces: 'قطعة',
    piece: 'قطعة',
    perPerson: 'للشخص',
  },
};

const text = ui[lang];
const budgetInput = document.getElementById('boxBudget');
const budgetChips = document.getElementById('boxChips');
const peopleValue = document.getElementById('boxPeople');
const peopleMinus = document.getElementById('boxPeopleMinus');
const peoplePlus = document.getElementById('boxPeoplePlus');
const listEl = document.getElementById('boxList');
const totalEl = document.getElementById('boxTotal');
const remainingEl = document.getElementById('boxRemaining');
const addBtn = document.getElementById('boxAdd');
const noteEl = document.getElementById('boxNote');
const countEl = document.getElementById('boxCount');

let products = [];
let loaded = false;
let box = null;
const state = { budget: 250, people: 2 };

function money(value) {
  return `${Number(value) || 0} ${currency}`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nameOf(product) {
  return product?.name?.[lang] || product?.name?.en || String(product?.id || '');
}

function rebuild() {
  box = buildBox({ budget: state.budget, people: state.people, products });
  render();
}

function render() {
  if (!listEl) return;

  if (!loaded) {
    listEl.innerHTML = `<p class="store-hint">${escapeHtml(text.loading)}</p>`;
    return;
  }

  if (!box || box.empty) {
    listEl.innerHTML = `<p class="box-empty" role="status">${escapeHtml(
      text.empty.replace('{price}', money(box?.cheapest || 0)),
    )}</p>`;
    if (addBtn) addBtn.disabled = true;
    if (totalEl) totalEl.textContent = money(0);
    if (remainingEl) remainingEl.textContent = money(state.budget);
    if (countEl) countEl.textContent = '';
    if (noteEl) noteEl.textContent = '';
    return;
  }

  const byId = new Map(products.map((product) => [String(product.id), product]));
  listEl.innerHTML = box.items
    .map((item, index) => {
      const product = byId.get(String(item.id));
      if (!product) return '';
      const image = product.img || product.image;
      return `
        <div class="box-item" data-id="${escapeHtml(item.id)}">
          ${
            image
              ? `<img class="box-item__img" src="${escapeHtml(resolveImageSrc(image))}" alt="" loading="lazy" />`
              : '<span class="box-item__img" aria-hidden="true">🍰</span>'
          }
          <div class="box-item__body">
            <span class="box-item__name">${escapeHtml(nameOf(product))}</span>
            <span class="box-item__meta">${escapeHtml(money(product.price))} ${escapeHtml(text.each)} · ${escapeHtml(
              String(item.quantity),
            )} ${escapeHtml(item.quantity === 1 ? text.piece : text.pieces)}</span>
          </div>
          <span class="box-item__price">${escapeHtml(money(Number(product.price) * item.quantity))}</span>
          <button type="button" class="mini-btn box-item__swap" data-swap="${index}">${escapeHtml(text.swap)}</button>
        </div>`;
    })
    .join('');

  if (totalEl) totalEl.textContent = money(box.total);
  if (remainingEl) remainingEl.textContent = money(box.remaining);
  if (countEl) countEl.textContent = `${box.pieces} ${box.pieces === 1 ? text.piece : text.pieces}`;
  if (addBtn) addBtn.disabled = false;
  if (noteEl) {
    const perPerson = box.pieces / state.people;
    noteEl.textContent = `${money(Math.round(box.total / state.people))} ${text.perPerson} · ${perPerson.toFixed(
      perPerson % 1 === 0 ? 0 : 1,
    )} ${text.pieces} ${text.perPerson}`;
  }
}

function setBudget(value) {
  const next = Math.max(0, Math.round(Number(value) || 0));
  state.budget = next;
  if (budgetInput && Number(budgetInput.value) !== next) budgetInput.value = String(next);
  budgetChips?.querySelectorAll('[data-budget]').forEach((chip) => {
    chip.classList.toggle('is-active', Number(chip.dataset.budget) === next);
  });
  rebuild();
}

function setPeople(value) {
  state.people = Math.max(1, Math.min(20, Math.round(Number(value) || 1)));
  if (peopleValue) peopleValue.textContent = String(state.people);
  rebuild();
}

budgetChips?.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-budget]');
  if (!chip) return;
  setBudget(chip.dataset.budget);
});

budgetInput?.addEventListener('input', () => setBudget(budgetInput.value));
peopleMinus?.addEventListener('click', () => setPeople(state.people - 1));
peoplePlus?.addEventListener('click', () => setPeople(state.people + 1));

listEl?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-swap]');
  if (!button) return;
  const index = Number(button.dataset.swap);
  const swapped = swapBoxItem(box, index, products);
  if (swapped !== box) {
    box = swapped;
    render();
  }
});

addBtn?.addEventListener('click', () => {
  if (!box || box.empty) return;
  const items = boxCartItems(box, products);
  if (!items.length) return;
  items.forEach(({ product, quantity }) => addToCart(product, quantity));
  window.location.href = 'cart.html';
});

subscribePublicCatalog(
  (catalog) => {
    products = Array.isArray(catalog.dishes) ? catalog.dishes : [];
    loaded = true;
    rebuild();
  },
  () => {
    loaded = true;
    listEl.innerHTML = `<p class="store-hint" role="status">${
      lang === 'ar' ? 'تعذّر تحميل قائمة المنتجات.' : 'The product catalogue could not be loaded.'
    }</p>`;
  },
);

if (budgetInput) budgetInput.value = String(state.budget);
if (peopleValue) peopleValue.textContent = String(state.people);
setBudget(state.budget);
