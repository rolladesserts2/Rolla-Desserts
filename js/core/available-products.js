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

export function formatAvailableNowBadge(label, quantity, lang = 'en') {
  const availableLabel = String(label || '');
  if (quantity == null || quantity === '') return availableLabel;
  const count = Number(quantity);
  if (!Number.isInteger(count) || count <= 0) return availableLabel;
  const locale = lang === 'ar' ? 'ar-EG' : 'en';
  return `${availableLabel} · ${new Intl.NumberFormat(locale).format(count)}`;
}
