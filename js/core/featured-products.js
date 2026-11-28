function featuredOrder(product) {
  const order = Number(product.featuredOrder);
  return Number.isFinite(order) ? order : 0;
}

export function featuredBadgeText(product, fallback, lang) {
  const badge = product?.featuredBadge?.[lang];
  if (typeof badge === 'string' && badge.trim()) return badge.trim();
  const fallbackText = fallback?.[lang] || fallback?.en || '';
  return String(fallbackText);
}

export function selectFeaturedProducts(products, fallbackIds = []) {
  const visible = (Array.isArray(products) ? products : []).filter((product) => product && product.visible !== false);
  const featured = visible
    .filter((product) => product.featured === true)
    .sort((a, b) => featuredOrder(a) - featuredOrder(b) || String(a.id).localeCompare(String(b.id)));
  if (featured.length) return featured;

  const byId = new Map(visible.map((product) => [String(product.id), product]));
  return fallbackIds
    .map((id) => byId.get(String(id)))
    .filter((product) => product && product.featured !== false);
}
