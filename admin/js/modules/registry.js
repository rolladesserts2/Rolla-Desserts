/**
 * ROLLA DESSERTS — admin module registry.
 *
 * `ready` modules are implemented. Modules marked `ready: false` render an
 * honest "coming in a later stage" panel; they never display sample data.
 */

export const MODULES = Object.freeze([
  { id: 'overview', i18n: 'admin.overview', icon: 'i-grid', ready: true },
  { id: 'products', i18n: 'admin.products', icon: 'i-box', ready: true },
  { id: 'categories', i18n: 'admin.categories', icon: 'i-tag', ready: true },
  { id: 'orders', i18n: 'admin.orders', icon: 'i-receipt', ready: true },
  { id: 'order-entry', i18n: 'admin.navOrderEntry', icon: 'i-receipt', ready: true },
  { id: 'order-requests', i18n: 'admin.navOrderRequests', icon: 'i-clipboard', ready: true },
  { id: 'customers', i18n: 'admin.customers', icon: 'i-users', ready: true },
  { id: 'messages', i18n: 'admin.messages', icon: 'i-mail', ready: true },
  { id: 'bot-chat', i18n: 'admin.navBotChat', icon: 'i-mail', ready: true },
  { id: 'reviews', i18n: 'admin.reviews', icon: 'i-star', ready: true },
  { id: 'offers', i18n: 'admin.navOffers', icon: 'i-percent', ready: true },
  { id: 'gallery', i18n: 'admin.navGallery', icon: 'i-image', ready: true },
  { id: 'settings', i18n: 'admin.settings', icon: 'i-settings', ready: true },
  { id: 'activity', i18n: 'admin.activityLogs', icon: 'i-history', ready: true },
  { id: 'admins', i18n: 'admin.navAdmins', icon: 'i-shield', ready: true },
]);

export const DEFAULT_MODULE = 'overview';

export function findModule(id) {
  return MODULES.find((module) => module.id === id) || null;
}
