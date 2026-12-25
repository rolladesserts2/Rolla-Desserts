/**
 * ROLLA DESSERTS — "Available Now" in the navigation.
 *
 * The page is only useful while at least one product is flagged available in
 * the dashboard. When nothing is, the entry is hidden instead of leading to a
 * page that always says there is nothing to order. A failed read leaves the
 * links alone: a network problem must not hide the navigation.
 */

import { subscribePublicCatalog } from '../store/catalog.js';
import { selectAvailableNowProducts } from '../core/available-products.js';

const links = Array.from(
  document.querySelectorAll('a[href$="available.html"], a[href$="available-ar.html"]'),
);

if (links.length) {
  const apply = (count) => {
    const show = count > 0;
    links.forEach((link) => {
      link.hidden = !show;
      if (show) link.removeAttribute('aria-hidden');
      else link.setAttribute('aria-hidden', 'true');
      const item = link.closest('li');
      if (item) item.hidden = !show;
    });
  };

  subscribePublicCatalog(
    (catalog) => apply(selectAvailableNowProducts(catalog.dishes).length),
    () => {},
  );
}
