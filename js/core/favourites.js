/**
 * ROLLA DESSERTS — favourites.
 *
 * Saved on the device, so a heart works without an account and never gets
 * lost behind a sign-in. The list holds product ids only; the product data is
 * read live from the catalogue, so a favourite always shows today's price.
 */

export const FAVOURITES_KEY = 'rolla.favourites.v1';

function safeStorage(storage) {
  try {
    const probe = '__rolla_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch (error) {
    return null;
  }
}

export function parseFavourites(raw) {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map((id) => String(id)).filter(Boolean))];
  } catch (error) {
    return [];
  }
}

export function addFavourite(ids, id) {
  const key = String(id == null ? '' : id);
  if (!key) return [...ids];
  return ids.includes(key) ? [...ids] : [...ids, key];
}

export function removeFavourite(ids, id) {
  const key = String(id == null ? '' : id);
  return ids.filter((value) => value !== key);
}

export function toggleInList(ids, id) {
  const key = String(id == null ? '' : id);
  return ids.includes(key) ? removeFavourite(ids, key) : addFavourite(ids, key);
}

export function createFavourites({ storage = typeof window !== 'undefined' ? window.localStorage : null } = {}) {
  const store = storage ? safeStorage(storage) : null;
  const listeners = new Set();
  let ids = store ? parseFavourites(store.getItem(FAVOURITES_KEY)) : [];

  function publish() {
    if (store) {
      try {
        store.setItem(FAVOURITES_KEY, JSON.stringify(ids));
      } catch (error) {
        // A full or blocked storage still keeps this visit working.
      }
    }
    listeners.forEach((fn) => {
      try {
        fn([...ids]);
      } catch (error) {
        /* a broken listener must not break the others */
      }
    });
  }

  /* A tap can reach the store twice: a phone fires both a touch and a click,
     and a browser holding an older copy of the heart module runs its own
     handler beside the new one. The same dish flipping twice in a few
     milliseconds is always one tap, so the second one is ignored. */
  let lastToggle = { id: '', at: 0 };

  return {
    list() {
      return [...ids];
    },
    has(id) {
      return ids.includes(String(id == null ? '' : id));
    },
    toggle(id) {
      const key = String(id == null ? '' : id);
      const now = Date.now();
      if (key && key === lastToggle.id && now - lastToggle.at < 400) return this.has(key);
      lastToggle = { id: key, at: now };
      ids = toggleInList(ids, key);
      publish();
      return this.has(key);
    },
    remove(id) {
      ids = removeFavourite(ids, id);
      publish();
    },
    clear() {
      ids = [];
      publish();
    },
    subscribe(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      fn([...ids]);
      return () => listeners.delete(fn);
    },
  };
}

/** One shared instance for the page. */
let shared = null;
export function favourites() {
  if (!shared) shared = createFavourites();
  return shared;
}
