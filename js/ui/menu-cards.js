/**
 * ROLLA DESSERTS — the menu card.
 *
 * One renderer for the menu page and the Available Now page, so a plate looks
 * the same wherever a customer meets it. Markup only: the page keeps its own
 * click behaviour, cart writes and favourites wiring.
 *
 * The card is a button. Inside it, the photograph is framed and the printed
 * side carries the name, the rating, two lines of description and a hairline
 * foot with the price and the invitation.
 */

import { bestProductOffer, offerDiscount } from '../core/offers.js';
import { isSoldOut } from '../core/available-products.js';
import { photoCountLabel, productImageCount, resolveImageSrc } from '../core/product-gallery.js';
import { bestsellerRanks } from '../core/bestsellers.js';
import { isNewProduct, newBadgeLabel } from '../core/new-badge.js';
import { starsMarkup } from '../core/rating.js';
import { heartMarkup } from './favourites-ui.js';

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

function priceMarkup(dish, currency, offer) {
  if (!offer) {
    return '<span class="dish-price">' + escapeHtml(dish.price + ' ' + currency) + '</span>';
  }
  const discounted = Math.max(0, Number(dish.price) - offerDiscount(dish.price, offer));
  return (
    '<span class="dish-price dish-price--offer">' +
    '<del>' + escapeHtml(dish.price + ' ' + currency) + '</del>' +
    '<strong>' + escapeHtml(discounted + ' ' + currency) + '</strong>' +
    '</span>'
  );
}

/**
 * @param {Array} dishes
 * @param {HTMLElement} container
 * @param {Object} options
 *   lang, currency, categories, offers, bestsellers, ui
 *   availableBadge: (dish) => string   shown over the photo when set
 *   ctaLabel: string                   the invitation in the card foot
 */
export function renderMenuCards(dishes, container, options = {}) {
  const {
    lang = 'en',
    currency = 'EGP',
    categories = [],
    offers = [],
    bestsellers = [],
    ui = {},
    availableBadge = null,
    ctaLabel = '',
  } = options;

  const ranks = bestsellerRanks(bestsellers);
  const bestsellerLabel = ui.bestseller || (lang === 'ar' ? 'الأكثر طلباً' : 'Most ordered');
  const newLabel = ui.newBadge || newBadgeLabel(lang);
  const soldOutLabel = ui.soldOut || (lang === 'ar' ? 'خلصان' : 'Sold out');
  const cta = ctaLabel || ui.viewOrder || (lang === 'ar' ? 'عرض واطلب' : 'View & Order');
  const heartLabel = lang === 'ar' ? 'أضف للمفضلة' : 'Add to favourites';

  container.innerHTML = dishes
    .map((dish, index) => {
      const category = categories.find((entry) => entry.id === dish.category);
      const name = localized(dish.name, lang);
      const otherLang = lang === 'ar' ? 'en' : 'ar';
      const otherName = localized(dish.name, otherLang);
      const description = localized(dish.desc, lang);
      const offer = bestProductOffer(dish, offers);
      const offerName = offer ? localized(offer.title, lang) : '';
      const photoCount = productImageCount(dish);
      const photoMeta = photoCount ? photoCountLabel(photoCount, lang) : '';
      const soldOut = isSoldOut(dish);
      const rank = ranks.get(String(dish.id));
      const fresh = isNewProduct(dish);
      const badge = typeof availableBadge === 'function' ? availableBadge(dish) : '';

      return (
        '<button type="button" class="dish-card reveal' + (soldOut ? ' is-sold-out' : '') + '"' +
        ' style="--d:' + Math.min(index, 7) * 55 + 'ms"' +
        ' data-id="' + escapeHtml(dish.id) + '"' +
        ' data-dish-id="' + escapeHtml(dish.id) + '"' +
        ' aria-label="' + escapeHtml(soldOut ? name + ' — ' + soldOutLabel : name) + '">' +
          '<span class="dish-media is-loading">' +
            '<img src="' + escapeHtml(resolveImageSrc(dish.img || FALLBACK_IMAGE)) + '"' +
            ' alt="' + escapeHtml(name) + '" loading="lazy" decoding="async" width="400" height="500" />' +
            (rank ? '<span class="dish-bestseller">#' + rank + ' ' + escapeHtml(bestsellerLabel) + '</span>' : '') +
            heartMarkup(dish.id, heartLabel) +
            (badge ? '<span class="available-badge">' + escapeHtml(badge) + '</span>' : '') +
            (fresh ? '<span class="dish-new">' + escapeHtml(newLabel) + '</span>' : '') +
            (soldOut ? '<span class="dish-stock dish-stock--out">' + escapeHtml(soldOutLabel) + '</span>' : '') +
          '</span>' +
          '<span class="dish-body">' +
            (photoMeta ? '<span class="dish-meta">' + escapeHtml(photoMeta) + '</span>' : '') +
            '<span class="dish-name">' + escapeHtml(name) + '</span>' +
            (otherName && otherName !== name
              ? '<span class="dish-name-alt" dir="' + (otherLang === 'ar' ? 'rtl' : 'ltr') + '">' +
                escapeHtml(otherName) + '</span>'
              : '') +
            starsMarkup(dish, lang) +
            '<span class="dish-desc">' + escapeHtml(description) + '</span>' +
            '<span class="dish-foot">' +
              '<span class="dish-pricing">' +
                priceMarkup(dish, currency, offer) +
                (offerName ? '<span class="dish-offer-label">' + escapeHtml(offerName) + '</span>' : '') +
              '</span>' +
              '<span class="dish-cta">' + escapeHtml(cta) +
                '<span class="dish-cta__arrow" aria-hidden="true">→</span>' +
              '</span>' +
            '</span>' +
          '</span>' +
        '</button>'
      );
    })
    .join('');

  settlePhotos(container);
  guardPhotos(container);
}

function settlePhotos(container) {
  container.querySelectorAll('.dish-media.is-loading img').forEach((image) => {
    const media = image.closest('.dish-media');
    const settle = () => media && media.classList.remove('is-loading');
    if (image.complete && image.naturalWidth > 0) settle();
    else image.addEventListener('load', settle, { once: true });
    image.addEventListener('error', settle, { once: true });
  });
}

function guardPhotos(container) {
  container.querySelectorAll('.dish-media img').forEach((image) => {
    image.addEventListener('error', () => {
      if (image.dataset.fallback) return;
      image.dataset.fallback = '1';
      image.src = FALLBACK_IMAGE;
    });
  });
}

/**
 * Cards arrive one after another as the reader scrolls, never all at once.
 * Without IntersectionObserver, or with reduced motion, they are simply there.
 */
export function revealCards(container) {
  const cards = Array.from(container.querySelectorAll('.dish-card'));
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced || typeof IntersectionObserver !== 'function') {
    cards.forEach((card) => card.classList.add('is-visible'));
    return null;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.04 },
  );

  cards.forEach((card) => {
    if (card.classList.contains('is-visible')) return;
    observer.observe(card);
  });

  return observer;
}

/**
 * Keeps the fixed install pill off the product grid on these pages.
 * Marks the body as a menu surface, then tucks the pill away whenever the
 * grid is on screen at all, and lets it back when the reader is on the hero.
 */
export function initSurfaceChrome(grid) {
  if (typeof document === 'undefined') return { destroy() {} };
  document.body.classList.add('menu-surface');
  const el = grid || document.getElementById('menuBody') || document.getElementById('availableGrid');
  if (!el || typeof IntersectionObserver === 'undefined') return { destroy() {} };

  const setReading = (on) => document.body.classList.toggle('is-reading', !!on);
  const io = new IntersectionObserver(
    (entries) => {
      const last = entries[entries.length - 1];
      if (last) setReading(last.isIntersecting);
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.01 },
  );
  io.observe(el);

  return {
    destroy() {
      io.disconnect();
      document.body.classList.remove('is-reading', 'menu-surface');
    },
  };
}
