/**
 * ROLLA DESSERTS — the heart next to a dish.
 *
 * One click listener on the page covers every card and the product dialog, so
 * a dish rendered after the page loaded still works. The heart is drawn filled
 * when the dish is saved and outlined when it is not.
 */

import { favourites } from '../core/favourites.js';
import { favouriteCountLabel } from '../core/favourites-count.js';

const HEART =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M12 20.5 4.6 13.4a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7Z" ' +
  'fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export function heartMarkup(id, label) {
  return (
    `<span class="dish-fav" role="button" tabindex="0" data-fav="${String(id)}"` +
    ` aria-pressed="false" aria-label="${label}">${HEART}</span>`
  );
}

export function initFavouritesUi({ root = typeof document !== 'undefined' ? document : null } = {}) {
  const idle = { refresh() {} };
  if (!root) return idle;
  const store = favourites();
  let lastProductId = '';
  let signedIn = null;

  const lang = () => (String(root.documentElement?.lang || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  const loadSync = () => import('../store/favourites-sync.js').catch(() => null);

  async function knownSignedIn() {
    if (signedIn !== null) return signedIn;
    const auth = await import('../store/auth.js').catch(() => null);
    signedIn = Boolean(auth && typeof auth.currentUser === 'function' && auth.currentUser());
    return signedIn;
  }

  function countElement() {
    const content = root.querySelector('#dishModal .modal__content');
    if (!content) return null;
    let el = content.querySelector('[data-fav-count]');
    if (!el) {
      el = root.createElement('p');
      el.className = 'modal__fav-count';
      el.setAttribute('data-fav-count', '');
      const price = content.querySelector('.modal__price');
      if (price && price.parentElement === content) price.insertAdjacentElement('afterend', el);
      else content.prepend(el);
    }
    return el;
  }

  /* The number counts accounts only; a guest is told their heart is local. */
  async function paintCount(productId) {
    const el = countElement();
    if (!el) return;
    const id = String(productId || '');
    const account = await knownSignedIn();
    let count = 0;
    if (id && account) {
      const sync = await loadSync();
      count = sync ? await sync.readFavouriteCount(id) : 0;
    }
    const text = favouriteCountLabel(count, lang(), { signedIn: account });
    el.textContent = text;
    el.hidden = !text;
  }

  function mirror(productId, saved) {
    loadSync().then(async (sync) => {
      if (!sync || !(await knownSignedIn())) return;
      const result = await sync.mirrorFavourite(productId, saved);
      const heart = root.querySelector('#dishModal [data-fav]');
      if (result.synced && heart && heart.getAttribute('data-fav') === String(productId)) paintCount(productId);
    });
  }

  function paint() {
    root.querySelectorAll('[data-fav]').forEach((el) => {
      const id = el.getAttribute('data-fav');
      if (!id) return;
      const saved = store.has(id);
      el.classList.toggle('is-saved', saved);
      el.setAttribute('aria-pressed', saved ? 'true' : 'false');
    });
  }

  function toggle(el) {
    const id = el.getAttribute('data-fav');
    if (!id) return;
    store.toggle(id);
    paint();
    mirror(id, store.has(id));
    if (el.closest('#dishModal')) paintCount(id);
  }

  root.addEventListener(
    'click',
    (event) => {
      const heart = event.target.closest('[data-fav]');
      if (heart) {
        event.preventDefault();
        event.stopPropagation();
        toggle(heart);
        return;
      }
      const card = event.target.closest('.dish-card[data-id], .dish-card[data-dish-id]');
      if (card) {
        lastProductId = card.getAttribute('data-id') || card.getAttribute('data-dish-id') || '';
        const modalHeart = root.querySelector('#dishModal [data-fav]');
        if (modalHeart && lastProductId) {
          modalHeart.setAttribute('data-fav', lastProductId);
          modalHeart.setAttribute('aria-pressed', store.has(lastProductId) ? 'true' : 'false');
          modalHeart.classList.toggle('is-saved', store.has(lastProductId));
          paint();
        }
        if (lastProductId) paintCount(lastProductId);
      }
    },
    true,
  );

  root.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const heart = event.target.closest('[data-fav]');
      if (!heart) return;
      event.preventDefault();
      event.stopPropagation();
      toggle(heart);
    },
    true,
  );

  store.subscribe(paint);
  paint();

  /* Cards are drawn after this module starts, so the hearts they carry have to
     be painted when they arrive. Without this a reload showed every heart as
     empty and a tap removed the favourite instead of adding it. */
  if (typeof MutationObserver === 'function' && root.body) {
    let queued = 0;
    const observer = new MutationObserver((records) => {
      const added = records.some((record) =>
        [...record.addedNodes].some(
          (node) => node.nodeType === 1 && (node.matches?.('[data-fav]') || node.querySelector?.('[data-fav]')),
        ),
      );
      if (!added) return;
      clearTimeout(queued);
      queued = setTimeout(paint, 60);
    });
    observer.observe(root.body, { childList: true, subtree: true });
  }

  return { refresh: paint };
}

if (typeof document !== 'undefined') {
  const start = () => initFavouritesUi();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
