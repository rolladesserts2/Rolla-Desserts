import { bestProductOffer, offerDiscount } from '../core/offers.js';
/* The heart's markup lives here rather than coming from favourites-ui.js on
   purpose: importing that module made a second copy of it run on every page
   that also loads it, and the two copies toggled a dish twice on one tap, so
   the heart never moved. This module only draws markup; the page's own
   favourites-ui.js owns the behaviour. */
const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M12 20.5 4.6 13.4a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z" ' +
  'fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

function heartMarkup(id, label) {
  return (
    `<span class="dish-fav" role="button" tabindex="0" data-fav="${String(id)}"` +
    ` aria-pressed="false" aria-label="${label}">${HEART_SVG}</span>`
  );
}
import { isSoldOut } from '../core/available-products.js';
import { photoCountLabel, productImageCount, resolveImageSrc } from '../core/product-gallery.js';
import { bestsellerRanks } from '../core/bestsellers.js';
import { isNewProduct, newBadgeLabel } from '../core/new-badge.js';
import { starsMarkup } from '../core/rating.js';

const FALLBACK_IMAGE = 'assets/images/rolla/og-rolla.webp';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function localized(value, lang) {
  if (typeof value === 'string') return value;
  return value?.[lang] || value?.en || '';
}

export function renderDishCards(dishes, container, options = {}) {
  const { lang = 'en', currency = 'EGP', categories = [], offers = [], bestsellers = [], ui = {} } = options;
  const ranks = bestsellerRanks(bestsellers);
  const bestsellerLabel = ui.bestseller || (lang === 'ar' ? 'الأكثر طلباً' : 'Most ordered');
  const newLabel = ui.newBadge || newBadgeLabel(lang);
  const soldOutLabel = ui.soldOut || (lang === 'ar' ? 'خلصان' : 'Sold out');

  container.innerHTML = dishes.map((dish, index) => {
    const category = categories.find((entry) => entry.id === dish.category);
    const name = localized(dish.name, lang);
    const description = localized(dish.desc, lang);
    const offer = bestProductOffer(dish, offers);
    const discountedPrice = offer
      ? Math.max(0, Number(dish.price) - offerDiscount(dish.price, offer))
      : Number(dish.price);
    const offerName = offer ? localized(offer.title, lang) : '';
    const photoCount = productImageCount(dish);
    const photoMeta = photoCount ? photoCountLabel(photoCount, lang) : '';
    const soldOut = isSoldOut(dish);
    const rank = ranks.get(String(dish.id));
    const fresh = isNewProduct(dish);
    const price = offer
      ? `<span class="dish-price dish-price--offer"><del>${escapeHtml(dish.price + ' ' + currency)}</del><strong>${escapeHtml(discountedPrice + ' ' + currency)}</strong></span>`
      : `<span class="dish-price">${escapeHtml(dish.price + ' ' + currency)}</span>`;

    return (
      '<button type="button" class="dish-card reveal is-visible' + (soldOut ? ' is-sold-out' : '') + '" style="--d:' + (index % 3) * 70 + 'ms" ' +
        'data-id="' + escapeHtml(dish.id) + '" aria-label="' + escapeHtml(soldOut ? name + ' — ' + soldOutLabel : name) + '">' +
        '<span class="dish-media is-loading">' +
          '<img src="' + escapeHtml(resolveImageSrc(dish.img || FALLBACK_IMAGE)) + '" alt="' + escapeHtml(name) + '" loading="lazy" decoding="async" width="400" height="300" />' +
          '<span class="dish-badge" aria-hidden="true">' + escapeHtml(category?.emoji || '🍰') + '</span>' +
          (rank ? '<span class="dish-bestseller">#' + rank + ' ' + escapeHtml(bestsellerLabel) + '</span>' : '') +
          (fresh ? '<span class="dish-new">' + escapeHtml(newLabel) + '</span>' : '') +
          heartMarkup(dish.id, lang === 'ar' ? 'أضف للمفضلة' : 'Add to favourites') +
          price +
          (soldOut
            ? '<span class="dish-stock dish-stock--out">' + escapeHtml(soldOutLabel) + '</span>'
            : '') +
        '</span>' +
        '<span class="dish-body">' +
          '<span class="dish-name">' + escapeHtml(name) + '</span>' +
          starsMarkup(dish, lang) +
          (offerName ? '<span class="dish-offer-label">' + escapeHtml(offerName) + '</span>' : '') +
          '<span class="dish-desc">' + escapeHtml(description) + '</span>' +
          '<span class="dish-foot">' +
            (photoMeta ? '<span class="dish-meta">' + escapeHtml(photoMeta) + '</span>' : '<span class="dish-meta"></span>') +
            '<span class="dish-cta">' + escapeHtml(ui.viewOrder || (lang === 'ar' ? 'عرض واطلب' : 'View & Order')) + ' →</span>' +
          '</span>' +
        '</span>' +
      '</button>'
    );
  }).join('');

  container.querySelectorAll('.dish-media.is-loading img').forEach((image) => {
    const media = image.closest('.dish-media');
    const settle = () => media && media.classList.remove('is-loading');
    if (image.complete && image.naturalWidth > 0) settle();
    else image.addEventListener('load', settle, { once: true });
    image.addEventListener('error', settle, { once: true });
  });

  container.querySelectorAll('img').forEach((image) => {
    image.addEventListener('error', () => {
      if (image.dataset.fallback) return;
      image.dataset.fallback = '1';
      image.src = FALLBACK_IMAGE;
    });
  });
}
