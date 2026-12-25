import {
  DEFAULT_STORE_SETTINGS,
  internationalPhoneDigits,
  whatsappLinkUrl,
} from '../store/settings-utils.js';
import { loadStoreSettings, watchSiteCacheVersion } from '../store/store-settings.js';
import { enforceSiteCache } from '../core/site-cache.js';

const FALLBACK_EMAIL = 'rolladesserts2@gmail.com';
const FALLBACK_PHONE = '01286273755';
const FALLBACK_TEL = 'tel:+201286273755';
const FALLBACK_INSTAGRAM = 'https://www.instagram.com/rolla.desserts';
function replaceText(from, to) {
  if (!from || from === to) return;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue.includes(from)) {
      node.nodeValue = node.nodeValue.split(from).join(to);
    }
  }
}

function safeWebUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function applySettings(settings) {
  const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const business = settings.business;
  const defaults = DEFAULT_STORE_SETTINGS.business;

  if (business.phone !== defaults.phone) {
    replaceText(FALLBACK_PHONE, business.phone || '—');
    const digits = internationalPhoneDigits(business.phone);
    document.querySelectorAll(`a[href="${FALLBACK_TEL}"]`).forEach((link) => {
      if (digits) link.href = `tel:+${digits}`;
      else link.hidden = true;
    });
  }

  if (business.email !== defaults.email) {
    replaceText(FALLBACK_EMAIL, business.email);
    document.querySelectorAll(`a[href="mailto:${FALLBACK_EMAIL}"]`).forEach((link) => {
      if (business.email) link.href = `mailto:${business.email}`;
      else link.hidden = true;
    });
  }

  const fallbackAddress = lang === 'ar' ? defaults.address.ar : defaults.address.en;
  if (business.address[lang] !== fallbackAddress) {
    replaceText(fallbackAddress, business.address[lang]);
  }

  const fallbackTagline = lang === 'ar' ? defaults.tagline.ar : defaults.tagline.en;
  if (business.tagline[lang] !== fallbackTagline) {
    const tagline = document.querySelector('.splash-tagline');
    if (tagline) tagline.textContent = business.tagline[lang];
  }

  if (business.whatsapp !== defaults.whatsapp) {
    /* A group invite stays a group invite; a phone number opens the shop chat. */
    const target = whatsappLinkUrl(business.whatsapp);
    document.querySelectorAll('a[href^="https://chat.whatsapp.com/"], a[href^="https://wa.me/"]').forEach((link) => {
      /* The per-dish question button always reaches a person, not the group. */
      if (link.classList.contains('modal__wa') || link.hasAttribute('data-wa-number')) return;
      /* "Chat with us" links are marked data-shop-chat in the HTML: they always
         open the shop's own chat, whatever the group setting says. */
      if (link.hasAttribute('data-shop-chat')) return;
      if (target) link.href = target;
      else link.hidden = true;
    });
  }

  if (business.mapsUrl !== defaults.mapsUrl) {
    const mapsUrl = safeWebUrl(business.mapsUrl);
    document.querySelectorAll('a[href*="maps.google"], a[href*="google.com/maps"]').forEach((link) => {
      if (mapsUrl) {
        link.href = mapsUrl;
      } else link.hidden = true;
    });
  }

  for (const name of ['instagram', 'facebook', 'tiktok']) {
    const url = safeWebUrl(settings.social[name]);
    const fallback = DEFAULT_STORE_SETTINGS.social[name];
    if (settings.social[name] === fallback) continue;
    const selectors = name === 'instagram'
      ? `a[href="${FALLBACK_INSTAGRAM}"]`
      : `a[data-social="${name}"]`;
    document.querySelectorAll(selectors).forEach((link) => {
      if (url) link.href = url;
      else link.hidden = true;
    });
  }
}

export const storeSettingsReady = loadStoreSettings().then((settings) => {
  applySettings(settings);
  return settings;
});

/* The owner can ask every device to drop its cached copy from the dashboard.
   One listener per page, and it also covers the load-time check: the first
   snapshot is the current version. When the owner clears the cache while this
   page is open, the page purges once and reloads itself, so every open tab on
   every device moves to the new version without anyone touching it.
   enforceSiteCache reloads at most once per version (it records the version it
   purged in sessionStorage and treats an equal or older version as current), so
   the listener cannot loop. */
watchSiteCacheVersion((version) => {
  enforceSiteCache(version).catch(() => {});
});
