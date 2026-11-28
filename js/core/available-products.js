export function selectAvailableNowProducts(products) {
  return (Array.isArray(products) ? products : []).filter(
    (product) => product && product.availableNow === true && product.visible !== false,
  );
}
