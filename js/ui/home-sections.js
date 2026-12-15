/**
 * ROLLA DESSERTS — two home-page sections that read real data.
 *
 * Bestsellers: the dashboard counts the orders it already loads and publishes a
 * summary of product ids and quantities into the public store settings, so the
 * ranking comes from real orders, never from a guess. The section hides itself
 * while that summary is empty.
 *
 * Customer voices: the same `customerPhotos` documents the customer photos tab
 * reads, newest first, with a link through to the full tab. Hidden while there
 * are none.
 */

import { onSnapshot, query, where } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { customerPhotosRef } from '../core/firestore.js';
import { customerPhotoCardMarkup, customerPhotoCopy, escapeHtml } from '../core/customer-photos.js';
import { normalizeBestsellers } from '../core/bestsellers.js';
import { loadBestsellers } from '../store/store-settings.js';
import { subscribePublicCatalog } from '../store/catalog.js';
import { renderDishCards } from './render.js';

const HOME_PHOTO_COUNT = 4;

export function initHomeSections() {
  const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const currency = lang === 'ar' ? 'ج.م' : 'EGP';
  const bestsellerSection = document.getElementById('bestsellers');
  const bestsellerGrid = document.getElementById('bestsellerGrid');
  const voicesSection = document.getElementById('customerVoices');
  const voicesGrid = document.getElementById('homeCustomerPhotos');

  let catalog = { dishes: [], categories: [], offers: [] };
  let bestsellers = [];

  function paintBestsellers() {
    if (!bestsellerSection || !bestsellerGrid) return;
    const ranked = normalizeBestsellers(bestsellers);
    const byId = new Map((catalog.dishes || []).map((dish) => [String(dish.id), dish]));
    const picked = ranked.map((entry) => byId.get(String(entry.productId))).filter(Boolean);
    bestsellerSection.hidden = picked.length === 0;
    if (!picked.length) {
      bestsellerGrid.innerHTML = '';
      return;
    }
    renderDishCards(picked, bestsellerGrid, {
      lang,
      currency,
      categories: catalog.categories,
      offers: catalog.offers,
      bestsellers,
      ui: window.ROLLA_DATA?.ui?.[lang] || {},
    });
  }

  subscribePublicCatalog(
    (next) => {
      catalog = next;
      paintBestsellers();
    },
    () => {
      if (bestsellerSection) bestsellerSection.hidden = true;
    },
  );

  loadBestsellers().then((list) => {
    bestsellers = list;
    paintBestsellers();
  });

  if (!voicesSection || !voicesGrid) return;
  const copy = customerPhotoCopy(lang);
  const approved = query(customerPhotosRef, where('status', '==', 'approved'));
  onSnapshot(
    approved,
    (snapshot) => {
      const photos = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => {
          const aTime = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
          const bTime = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        })
        .slice(0, HOME_PHOTO_COUNT);
      voicesSection.hidden = photos.length === 0;
      voicesGrid.innerHTML = photos.map((photo) => customerPhotoCardMarkup(photo, copy)).join('');
    },
    (error) => {
      console.error('Home customer photos could not be loaded', error);
      voicesSection.hidden = true;
      voicesGrid.innerHTML = `<p class="customer-photo-state">${escapeHtml(copy.loadError)}</p>`;
    },
  );
}
