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
