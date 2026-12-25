/**
 * ROLLA DESSERTS — "build your box" page.
 *
 * The customer picks a budget and how many people the box is for. The page
 * builds a box from the live catalog, lets them swap any piece in one tap, and
 * drops the finished box into the same cart and order flow as everything else.
 */

import { addToCart } from '../store/cart.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { coverImage, resolveImageSrc } from '../core/product-gallery.js';
import {
  buildBox,
  boxCartItems,
  boxTotal,
  removeBoxItem,
  replaceBoxItem,
  swapAllowance,
  swapCandidates,
} from '../core/build-your-box.js';
import { askSignIn } from '../ui/sign-in-gate.js';

const lang = (document.documentElement.lang || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en';
const currency = lang === 'ar' ? 'ج.م' : 'EGP';

const ui = {
  en: {
    budget: 'Budget',
    people: 'For how many people?',
    boxTitle: 'Your box',
    swap: 'Swap',
    pickTitle: 'Choose a replacement',
    pickHint: 'Anything up to {price}',
    pickNone: 'Nothing else on the menu fits what is left in this box. You can take this piece out instead.',
    pickRemove: 'Remove from the box',
    addPiece: 'Add a product',
    pickAddTitle: 'Add a piece to the box',
    pickAddHint: 'Anything up to {price}',
    pickClose: 'Close',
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
    pickTitle: 'اختار البديل',
    pickHint: 'أي صنف لحد {price}',
    pickNone: 'مفيش صنف تاني بيدخل في الفلوس الفاضلة في البوكس ده. تقدر تشيل القطعة دي بدل كده.',
    pickRemove: 'شيل من البوكس',
    addPiece: 'أضف منتج',
    pickAddTitle: 'أضف قطعة للبوكس',
    pickAddHint: 'أي صنف لحد {price}',
    pickClose: 'اقفل',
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
const addPieceBtn = document.getElementById('boxAddPiece');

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
    if (addPieceBtn) addPieceBtn.hidden = true;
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
      const image = coverImage(product);
      return `
        <div class="box-item" data-id="${escapeHtml(item.id)}">
          ${
            image
              ? `<img class="box-item__img" src="${escapeHtml(resolveImageSrc(image))}" alt="" loading="lazy" />`
              : '<span class="box-item__img" aria-hidden="true"></span>'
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
  if (addPieceBtn) {
    /* the button stays on the page for as long as the budget still buys a piece */
    const affordable = addableProducts().length > 0;
    addPieceBtn.hidden = !affordable;
    addPieceBtn.disabled = !affordable;
  }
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

/* The swap picker: only what the box can still afford, plus a way to take the
   piece out entirely. The allowance is what is left plus what this piece frees,
   so nothing unaffordable is ever offered and there is no dead end. */
let picker = null;
let pickerIndex = -1;
let pickerMode = 'swap';

function pickerElement() {
  if (picker) return picker;
  picker = document.createElement('div');
  picker.className = 'box-picker';
  picker.hidden = true;
  picker.setAttribute('role', 'dialog');
  picker.setAttribute('aria-modal', 'true');
  picker.innerHTML = '<div class="box-picker__panel"></div>';
  document.body.appendChild(picker);
  picker.addEventListener('click', (event) => {
    if (event.target === picker) closePicker();
    const close = event.target.closest('[data-pick-close]');
    if (close) {
      closePicker();
      return;
    }
    const remove = event.target.closest('[data-pick-remove]');
    if (remove) {
      box = removeBoxItem(box, pickerIndex, products);
      closePicker();
      render();
      return;
    }
    const choice = event.target.closest('[data-pick-id]');
    if (!choice) return;
    box =
      pickerMode === 'add'
        ? addPieceToBox(choice.dataset.pickId)
        : replaceBoxItem(box, pickerIndex, choice.dataset.pickId, products);
    closePicker();
    render();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && picker && !picker.hidden) closePicker();
  });
  return picker;
}

function closePicker() {
  if (picker) picker.hidden = true;
  pickerIndex = -1;
  pickerMode = 'swap';
}

function openPicker(index) {
  if (!box || !box.items[index]) return;
  pickerMode = 'swap';
  pickerIndex = index;
  const allowance = swapAllowance(box, index, products);
  const current = box.items[index];
  /* The piece being replaced is not an offer: what is left is the real choice,
     and when there is none the panel says so in words instead of showing an
     empty list. */
  const candidates = swapCandidates(box, index, products).filter(
    (product) => String(product.id) !== String(current.id),
  );
  const panel = pickerElement().querySelector('.box-picker__panel');
  const rows = candidates
    .map((product) => {
      const image = coverImage(product);
      const currentClass = String(product.id) === String(current.id) ? ' is-current' : '';
      return `<button type="button" class="box-picker__row${currentClass}" data-pick-id="${escapeHtml(product.id)}">
        ${image ? `<img class="box-picker__img" src="${escapeHtml(resolveImageSrc(image))}" alt="" loading="lazy" />` : '<span class="box-picker__img" aria-hidden="true">🍰</span>'}
        <span class="box-picker__name">${escapeHtml(nameOf(product))}</span>
        <span class="box-picker__price">${escapeHtml(money(product.price))}</span>
      </button>`;
    })
    .join('');
  panel.innerHTML = `
    <div class="box-picker__head">
      <strong>${escapeHtml(text.pickTitle)}</strong>
      <button type="button" class="mini-btn" data-pick-close>${escapeHtml(text.pickClose)}</button>
    </div>
    <p class="store-hint">${escapeHtml(text.pickHint.replace('{price}', money(allowance)))}</p>
    <div class="box-picker__list">${rows || `<p class="store-hint" role="status">${escapeHtml(text.pickNone)}</p>`}</div>
    <button type="button" class="mini-btn mini-btn--danger box-picker__remove" data-pick-remove>${escapeHtml(text.pickRemove)}</button>
  `;
  pickerElement().hidden = false;
  panel.querySelector('[data-pick-id], [data-pick-remove]')?.focus();
}

/* Adding one more piece, kept here rather than in the shared box module so the
   page carries its own version of the rule: the box never goes over budget. */
function addableProducts() {
  const remaining = Math.max(0, Number(box?.remaining) || 0);
  return products
    .filter((product) => product && product.visible !== false && Number(product.price) > 0)
    .filter((product) => Number(product.price) <= remaining)
    .slice()
    .sort((a, b) => Number(a.price) - Number(b.price));
}

function addPieceToBox(productId) {
  const product = products.find((entry) => String(entry.id) === String(productId));
  const price = Number(product?.price) || 0;
  if (!product || !price || !box) return box;
  const items = box.items.map((item) => ({ ...item }));
  const budget = Number(box.budget) || 0;
  if (boxTotal(items, products) + price > budget) return box;
  const existing = items.find((item) => String(item.id) === String(productId));
  if (existing) existing.quantity = (Number(existing.quantity) || 1) + 1;
  else items.push({ id: String(productId), quantity: 1 });
  const total = boxTotal(items, products);
  const pieces = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  return { ...box, items, total, remaining: budget - total, pieces, empty: items.length === 0 };
}

/* "Add a product": the same picker, offering what is left of the budget, and
   it puts one more piece in the box instead of replacing a slot. */
function openAddPicker() {
  if (!box) return;
  pickerMode = 'add';
  pickerIndex = -1;
  const remaining = Math.max(0, Number(box.remaining) || 0);
  const candidates = addableProducts();
  const panel = pickerElement().querySelector('.box-picker__panel');
  const rows = candidates
    .map((product) => {
      const image = coverImage(product);
      return `<button type="button" class="box-picker__row" data-pick-id="${escapeHtml(product.id)}">
        ${image ? `<img class="box-picker__img" src="${escapeHtml(resolveImageSrc(image))}" alt="" loading="lazy" />` : '<span class="box-picker__img" aria-hidden="true">🍰</span>'}
        <span class="box-picker__name">${escapeHtml(nameOf(product))}</span>
        <span class="box-picker__price">${escapeHtml(money(product.price))}</span>
      </button>`;
    })
    .join('');
  panel.innerHTML = `
    <div class="box-picker__head">
      <strong>${escapeHtml(text.pickAddTitle)}</strong>
      <button type="button" class="mini-btn" data-pick-close>${escapeHtml(text.pickClose)}</button>
    </div>
    <p class="store-hint">${escapeHtml(text.pickAddHint.replace('{price}', money(remaining)))}</p>
    <div class="box-picker__list">${rows || `<p class="store-hint" role="status">${escapeHtml(text.pickNone)}</p>`}</div>
  `;
  pickerElement().hidden = false;
  panel.querySelector('[data-pick-id]')?.focus();
}

addPieceBtn?.addEventListener('click', () => openAddPicker());

listEl?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-swap]');
  if (!button) return;
  openPicker(Number(button.dataset.swap));
});

addBtn?.addEventListener('click', async () => {
  if (!box || box.empty) return;
  if (!(await askSignIn({ host: addBtn.parentElement || document.body }))) return;
  const items = boxCartItems(box, products);
  if (!items.length) return;
  /* The box goes into the cart as one line, not as eight loose pieces: the
     pieces are in the name so the shop still knows what to bake, and nobody can
     bump a single piece out of the box from the cart. */
  const namesFor = (key) => items
    .map(({ product, quantity }) => `${product?.name?.[key] || product?.name?.en || product?.id} \u00d7${quantity}`)
    .join(key === 'ar' ? '\u060c ' : ', ');
  const pieces = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + (Number(item.product?.price) || 0) * item.quantity, 0);
  addToCart({
    id: `box-${Date.now()}`,
    name: {
      en: `Build your box \u00b7 ${pieces} pieces (${namesFor('en')})`,
      ar: `\u0628\u0648\u0643\u0633 \u0645\u0646 \u0627\u062e\u062a\u064a\u0627\u0631\u0643 \u00b7 ${pieces} \u0642\u0637\u0639\u0629 (${namesFor('ar')})`,
    },
    price: total,
    /* The first piece's photo, so the cart line has a picture instead of a hole. */
    image: items[0]?.product?.image || items[0]?.product?.img || null,
    category: 'box',
  }, 1);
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
