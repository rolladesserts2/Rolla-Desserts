/**
 * ROLLA DESSERTS — "build your box".
 *
 * Pure logic: given a budget, a number of people and the live catalog, build a
 * box that fits. Two rules never break: a sold-out product never goes in, and
 * the box never costs more than the budget.
 */

import { isSoldOut } from './available-products.js';

export const BOX_MIN_BUDGET = 50;
export const BOX_MAX_PEOPLE = 20;

function priceOf(product) {
  const price = Number(product?.price);
  return Number.isFinite(price) && price > 0 ? price : 0;
}

/** Products that may go in a box: orderable, priced, and not sold out. */
export function eligibleBoxProducts(products) {
  return (Array.isArray(products) ? products : [])
    .filter((product) => product && product.visible !== false && !isSoldOut(product) && priceOf(product) > 0)
    .slice()
    .sort((a, b) => priceOf(a) - priceOf(b) || String(a.id).localeCompare(String(b.id)));
}

function pieceCount(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function boxTotal(items, products) {
  const byId = new Map((Array.isArray(products) ? products : []).map((product) => [String(product.id), product]));
  return (Array.isArray(items) ? items : []).reduce((sum, item) => {
    const product = byId.get(String(item.id));
    return sum + priceOf(product) * (Number(item.quantity) || 0);
  }, 0);
}

/**
 * Build a box for the budget.
 *
 * One piece of every product, cheapest first, until the box holds about four
 * pieces per person (at least six, at most twenty); then top the same pieces up
 * while the budget allows, so the box uses the budget the customer set.
 * Cheapest-first is what keeps a small budget useful.
 */
export function buildBox({ budget, people, products } = {}) {
  const budgetValue = Math.max(0, Number(budget) || 0);
  const peopleValue = Math.max(1, Math.min(BOX_MAX_PEOPLE, Math.floor(Number(people) || 1)));
  const candidates = eligibleBoxProducts(products);
  const target = Math.max(6, Math.min(20, peopleValue * 4));

  const items = [];
  let total = 0;

  for (const product of candidates) {
    if (items.length >= target) break;
    const price = priceOf(product);
    if (total + price > budgetValue) break;
    items.push({ id: String(product.id), quantity: 1 });
    total += price;
  }

  let grew = true;
  while (grew && items.length) {
    grew = false;
    for (const item of items) {
      if (pieceCount(items) >= target) break;
      const product = candidates.find((entry) => String(entry.id) === item.id);
      const price = priceOf(product);
      if (!price || total + price > budgetValue) continue;
      item.quantity += 1;
      total += price;
      grew = true;
    }
  }

  return {
    items,
    total,
    budget: budgetValue,
    people: peopleValue,
    remaining: budgetValue - total,
    pieces: pieceCount(items),
    empty: items.length === 0,
    cheapest: candidates.length ? priceOf(candidates[0]) : 0,
  };
}

/**
 * One tap on "swap": the next product that still fits the budget.
 * Walks the eligible list from the current product so repeated taps cycle.
 */
export function swapBoxItem(box, index, products) {
  const items = (Array.isArray(box?.items) ? box.items : []).map((item) => ({ ...item }));
  const current = items[index];
  if (!current) return box;

  const candidates = eligibleBoxProducts(products);
  if (candidates.length < 2) return box;

  const byId = new Map(candidates.map((product) => [String(product.id), product]));
  const quantity = Number(current.quantity) || 1;
  const currentPrice = priceOf(byId.get(String(current.id)));
  const total = boxTotal(items, candidates) - currentPrice * quantity;
  const start = Math.max(0, candidates.findIndex((product) => String(product.id) === String(current.id)));

  for (let step = 1; step <= candidates.length; step += 1) {
    const product = candidates[(start + step) % candidates.length];
    const price = priceOf(product);
    if (String(product.id) === String(current.id)) continue;
    if (total + price * quantity > (Number(box?.budget) || 0)) continue;
    items[index] = { id: String(product.id), quantity };
    return {
      ...box,
      items,
      total: total + price * quantity,
      remaining: (Number(box?.budget) || 0) - (total + price * quantity),
      pieces: pieceCount(items),
      empty: false,
    };
  }

  return box;
}

/**
 * What a swap in one slot may spend: what is left of the budget plus the price
 * of the piece being swapped out, which that piece frees.
 *
 * A 100 EGP box with 25 left, swapping out a 30 EGP piece, may pick anything up
 * to 55.
 */
export function swapAllowance(box, index, products) {
  const items = Array.isArray(box?.items) ? box.items : [];
  const current = items[index];
  const budget = Number(box?.budget) || 0;
  const byId = new Map((Array.isArray(products) ? products : []).map((product) => [String(product.id), product]));
  const currentPrice = current ? priceOf(byId.get(String(current.id))) : 0;
  const quantity = current ? Number(current.quantity) || 1 : 0;
  const freed = currentPrice * quantity;
  const spentElsewhere = boxTotal(items, products) - freed;
  return Math.max(0, budget - spentElsewhere);
}

/**
 * The products a swap in one slot may offer: every eligible product whose price
 * is at or under that allowance, cheapest first. Nothing unaffordable appears,
 * so the customer never picks a dead end.
 */
export function swapCandidates(box, index, products) {
  const allowance = swapAllowance(box, index, products);
  return eligibleBoxProducts(products).filter((product) => priceOf(product) <= allowance);
}

/** Put one chosen product into a slot, keeping the box inside the budget. */
export function replaceBoxItem(box, index, productId, products) {
  const items = (Array.isArray(box?.items) ? box.items : []).map((item) => ({ ...item }));
  const current = items[index];
  if (!current) return box;
  const byId = new Map((Array.isArray(products) ? products : []).map((product) => [String(product.id), product]));
  const product = byId.get(String(productId));
  const price = priceOf(product);
  if (!product || !price) return box;
  const allowance = swapAllowance(box, index, products);
  const quantity = Math.max(1, Math.min(Number(current.quantity) || 1, Math.floor(allowance / price)));
  items[index] = { id: String(product.id), quantity };
  return settledBox(box, items, products);
}

/**
 * Add one more piece of a chosen product, as long as it still fits the budget.
 * One more of a product already in the box tops that row up instead of adding a
 * second row for the same thing.
 */
export function addBoxItem(box, productId, products) {
  const items = (Array.isArray(box?.items) ? box.items : []).map((item) => ({ ...item }));
  const byId = new Map((Array.isArray(products) ? products : []).map((product) => [String(product.id), product]));
  const product = byId.get(String(productId));
  const price = priceOf(product);
  const budget = Number(box?.budget) || 0;
  if (!product || !price) return box;
  if (boxTotal(items, products) + price > budget) return box;
  const existing = items.find((item) => String(item.id) === String(productId));
  if (existing) existing.quantity = (Number(existing.quantity) || 1) + 1;
  else items.push({ id: String(productId), quantity: 1 });
  return settledBox(box, items, products);
}

/** What an added piece may cost: whatever is left of the budget. */
export function addCandidates(box, products) {
  const remaining = Math.max(0, Number(box?.remaining) || 0);
  return eligibleBoxProducts(products).filter((product) => priceOf(product) <= remaining);
}

/** Take a piece out of the box entirely and give its price back to the budget. */
export function removeBoxItem(box, index, products) {
  const items = (Array.isArray(box?.items) ? box.items : []).map((item) => ({ ...item }));
  if (!items[index]) return box;
  items.splice(index, 1);
  return settledBox(box, items, products);
}

function settledBox(box, items, products) {
  const total = boxTotal(items, products);
  const budget = Number(box?.budget) || 0;
  return {
    ...box,
    items,
    total,
    remaining: budget - total,
    pieces: pieceCount(items),
    empty: items.length === 0,
  };
}

/** Cart-ready products for the whole box. */
export function boxCartItems(box, products) {
  const byId = new Map((Array.isArray(products) ? products : []).map((product) => [String(product.id), product]));
  return (Array.isArray(box?.items) ? box.items : [])
    .map((item) => {
      const product = byId.get(String(item.id));
      if (!product) return null;
      return { product, quantity: Number(item.quantity) || 1 };
    })
    .filter(Boolean);
}
