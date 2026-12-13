export function selectAvailableNowProducts(products) {
  return (Array.isArray(products) ? products : []).filter(
    (product) => {
      if (!product || product.availableNow !== true || product.visible === false) return false;
      if (product.availableQuantity == null || product.availableQuantity === '') return true;
      const quantity = Number(product.availableQuantity);
      return Number.isFinite(quantity) && quantity > 0;
    },
  );
}

/**
 * A product is sold out only when the owner unticked "available" on it.
 * A missing field, an empty quantity or a product that is not on the
 * Available Now list all stay orderable.
 */
export function isSoldOut(product) {
  if (!product) return false;
  if (product.soldOut === true) return true;
  if (product.soldOut === false) return false;
  return product.available === false;
}

/** Cart lines whose product the owner has marked unavailable. */
export function soldOutLineIds(lines, catalogDishes) {
  const byId = new Map(
    (Array.isArray(catalogDishes) ? catalogDishes : []).map((dish) => [String(dish?.id), dish]),
  );
  return (Array.isArray(lines) ? lines : [])
    .filter((line) => isSoldOut(byId.get(String(line?.id))))
    .map((line) => String(line.id));
}

export function formatAvailableNowBadge(label, quantity, lang = 'en') {
  const availableLabel = String(label || '');
  if (quantity == null || quantity === '') return availableLabel;
  const count = Number(quantity);
  if (!Number.isInteger(count) || count <= 0) return availableLabel;
  const locale = lang === 'ar' ? 'ar-EG' : 'en';
  return `${availableLabel} · ${new Intl.NumberFormat(locale).format(count)}`;
}
