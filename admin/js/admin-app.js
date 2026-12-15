/**
 * ROLLA DESSERTS — admin dashboard entry point.
 *
 * Admin shell, trusted auth guard, and the implemented dashboard modules.
 * Unbuilt modules render an honest "coming soon" placeholder.
 */

import { getUserProfile } from '../../js/store/auth.js';
import { initI18n, t } from '../../js/core/i18n.js';
import {
  authErrorMessage,
  identityOf,
  recheckAccess,
  signInAdmin,
  signOutAdmin,
  startAuthGuard,
} from './auth-guard.js';
import { initShell } from './components/shell.js';
import { emptyState, esc, icon, showToast } from './components/ui.js';
import { mountOverview } from './modules/overview.js';
import { mountCategories, mountProducts } from './modules/catalog.js';
import { mountOrders } from './modules/orders.js';
import { mountCustomers } from './modules/customers.js';
import { mountSettings } from './modules/settings.js';
import { mountGallery } from './modules/gallery.js';
import { mountMessages } from './modules/messages.js';
import { mountActivity } from './modules/activity.js';
import { mountReviews } from './modules/reviews.js';
import { mountOrderRequests } from './modules/order-requests.js';
import { mountOrderEntry } from './modules/order-entry.js';
import { mountAdmins } from './modules/admins.js';
import { mountOffers } from './modules/offers.js';
import { mountBotChat } from './modules/bot-chat.js';
import { DEFAULT_MODULE, findModule } from './modules/registry.js';
import { canAccessModule } from './modules/admins-utils.js';
import {
  collection,
  onSnapshot,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { db } from '../../js/store/firebase.js';
import { messagesRef } from '../../js/core/firestore.js';

const els = {
  boot: document.getElementById('adminBoot'),
  skip: document.querySelector('.skip-link'),
  signedOut: document.getElementById('adminSignedOut'),
  denied: document.getElementById('adminDenied'),
  error: document.getElementById('adminError'),
  app: document.getElementById('adminApp'),
  gateLang: document.getElementById('adminGateLang'),
  view: document.getElementById('adminView'),
  signInForm: document.getElementById('adminSignInForm'),
  signInButton: document.getElementById('adminSignInBtn'),
  signInError: document.getElementById('adminSignInError'),
  username: document.getElementById('adminUsername'),
  password: document.getElementById('adminPassword'),
  deniedUser: document.getElementById('adminDeniedUser'),
  retry: document.getElementById('adminRetry'),
  errorRetry: document.getElementById('adminErrorRetry'),
  deniedSignOut: document.getElementById('adminDeniedSignOut'),
  errorSignOut: document.getElementById('adminErrorSignOut'),
};

let shell = null;
let activeController = null;
let authorized = false;
let signingIn = false;
let currentRoute = DEFAULT_MODULE;
let searchQuery = '';
let signedInUser = null;
let signedInProfile = null;
let signedInAccess = null;
let unsubscribeOrderBadge = null;
let orderBadgeErrorReported = false;
let unsubscribeMessageBadge = null;
let messageBadgeErrorReported = false;
let isOwner = false;

/* --------------------------------------------------------------- gates */

function showGate(name) {
  for (const [key, element] of Object.entries({
    boot: els.boot,
    signedOut: els.signedOut,
    denied: els.denied,
    error: els.error,
  })) {
    if (element) element.hidden = key !== name;
  }
  if (els.app) els.app.hidden = name !== 'app';
  if (els.gateLang) els.gateLang.hidden = name === 'app';
  // The skip link targets #adminMain, which only exists inside the app shell.
  if (els.skip) els.skip.hidden = name !== 'app';
}

function setSignInBusy(busy) {
  if (els.signInButton) {
    els.signInButton.disabled = busy;
    const label = els.signInButton.querySelector('span');
    if (label) label.textContent = busy ? t('admin.signingIn') : t('admin.signInButton');
  }
}

function showSignInError(message) {
  if (!els.signInError) return;
  els.signInError.textContent = message;
  els.signInError.hidden = false;
}

function clearSignInError() {
  if (!els.signInError) return;
  els.signInError.textContent = '';
  els.signInError.hidden = true;
}

function resetSignInForm() {
  signingIn = false;
  setSignInBusy(false);
  clearSignInError();
  els.signInForm?.reset();
}

/* -------------------------------------------------------------- routes */

function routeFromHash() {
  const raw = String(window.location.hash || '')
    .replace(/^#\/?/, '')
    .split('?')[0]
    .split('/')[0];
  return findModule(raw) ? raw : DEFAULT_MODULE;
}

/**
 * The Customers tab can carry a customer key: #/customers/account:UID opens
 * that customer's own profile page.
 */
function customerKeyFromHash() {
  const raw = String(window.location.hash || '')
    .replace(/^#\/?/, '')
    .split('?')[0];
  const parts = raw.split('/');
  if (parts[0] !== 'customers' || !parts[1]) return '';
  try {
    return decodeURIComponent(parts[1]);
  } catch {
    return '';
  }
}

function soonMarkup(module) {
  return `
    <section class="admin-soon">
      <div class="admin-soon__card">
        <span class="admin-soon__chip">${icon('i-history')} ${esc(t('admin.comingSoon'))}</span>
        <span class="admin-soon__icon">${icon(module.icon)}</span>
        <h2 class="admin-soon__title" data-i18n="${module.i18n}">${esc(t(module.i18n))}</h2>
        <p class="admin-soon__text" data-i18n="admin.comingSoonText">${esc(
          t('admin.comingSoonText'),
        )}</p>
        <a class="admin-btn admin-btn--ghost" href="#/overview" data-i18n="admin.backToOverview">${esc(
          t('admin.backToOverview'),
        )}</a>
        <p class="admin-soon__note" data-i18n="admin.moduleSoonNote">${esc(
          t('admin.moduleSoonNote'),
        )}</p>
      </div>
    </section>`;
}

const MODULE_MOUNTS = {
  overview: mountOverview,
  products: mountProducts,
  categories: mountCategories,
  orders: mountOrders,
  customers: mountCustomers,
  settings: mountSettings,
  gallery: mountGallery,
  messages: mountMessages,
  activity: mountActivity,
  reviews: mountReviews,
  'order-entry': mountOrderEntry,
  'order-requests': mountOrderRequests,
  admins: mountAdmins,
  offers: mountOffers,
  'bot-chat': mountBotChat,
};

function renderRoute(routeId, { moveFocus = false } = {}) {
  const module = findModule(routeId) || findModule(DEFAULT_MODULE);
  if (
    module.id !== currentRoute &&
    activeController?.canLeave &&
    !activeController.canLeave()
  ) {
    window.history.replaceState(null, '', `#/${currentRoute}`);
    return;
  }
  if (module.id !== currentRoute) {
    searchQuery = '';
    shell.setSearchValue('');
  }
  currentRoute = module.id;

  const hashBase = String(window.location.hash || '')
    .replace(/^#\/?/, '')
    .split('?')[0]
    .split('/')[0];
  if (hashBase !== module.id) {
    window.history.replaceState(null, '', `#/${module.id}`);
  }

  activeController?.destroy?.();
  activeController = null;

  shell.setRoute(module.id);
  els.view.innerHTML =
    '<div class="admin-search-filter" id="adminSearchFilter" hidden></div>' +
    '<div id="adminRouteView"></div>';
  renderSearchFilter();

  const mount = MODULE_MOUNTS[module.id];
  if (!canAccessModule(signedInAccess, module.id) && module.id !== 'admins') {
    document.getElementById('adminRouteView').innerHTML = emptyState({
      iconName: 'i-lock',
      title: t('admin.moduleNotAllowedTitle'),
      text: t('admin.moduleNotAllowedText'),
    });
  } else if (module.ready && mount) {
    activeController = mount(document.getElementById('adminRouteView'), {
      getQuery: () => searchQuery,
      isOwner,
      canModerate: canAccessModule(signedInAccess, 'reviews'),
      canManage: canAccessModule(signedInAccess, 'offers'),
      user: signedInUser,
      profile: signedInProfile,
      access: signedInAccess,
      customerKey: customerKeyFromHash(),
      onUnread: (count) => shell.setUnread(count),
      onNewCount: (count) => shell.setNewOrders(count),
      onPendingCount: (count) => shell.setPendingRequests(count),
      onClearSearch: () => {
        searchQuery = '';
        shell.setSearchValue('');
        renderSearchFilter();
      },
    });
  } else {
    els.view.innerHTML = soonMarkup(module);
  }

  window.scrollTo({ top: 0, behavior: 'auto' });

  if (moveFocus) {
    // Keep keyboard and screen-reader users anchored to the new page instead
    // of leaving focus on a link inside the closed mobile drawer.
    document.getElementById('adminMain')?.focus({ preventScroll: true });
  }
}

function renderSearchFilter() {
  const chip = document.getElementById('adminSearchFilter');
  if (!chip) return;
  const query = searchQuery.trim();
  chip.hidden = !query;
  chip.innerHTML = query
    ? `<span>${esc(t('admin.filteredBy'))}: <strong>${esc(query)}</strong></span>
       <button class="admin-search-filter__clear" type="button" data-admin-clear-search>${esc(
         t('admin.clearSearch'),
       )}</button>`
    : '';
}

function watchNewOrderCount() {
  unsubscribeOrderBadge?.();
  unsubscribeOrderBadge = null;
  orderBadgeErrorReported = false;
  const pendingOrders = query(
    collection(db, 'orders'),
    where('status', 'in', ['pending', 'new']),
  );
  unsubscribeOrderBadge = onSnapshot(
    pendingOrders,
    (snapshot) => {
      orderBadgeErrorReported = false;
      shell.setNewOrders(snapshot.size);
      shell.setPendingRequests(
        snapshot.docs.filter((entry) => entry.data().status === 'pending').length,
      );
    },
    (error) => {
      shell.setNewOrders(0);
      shell.setPendingRequests(0);
      if (!orderBadgeErrorReported) {
        const code = error?.code ? ` (${error.code})` : '';
        showToast(`${t('admin.ordersErrorText')}${code}`, 'error');
        orderBadgeErrorReported = true;
      }
    },
  );
}

function watchUnreadMessageCount() {
  unsubscribeMessageBadge?.();
  unsubscribeMessageBadge = null;
  messageBadgeErrorReported = false;
  unsubscribeMessageBadge = onSnapshot(
    messagesRef,
    (snapshot) => {
      messageBadgeErrorReported = false;
      const unread = snapshot.docs.reduce(
        (count, entry) => count + (entry.data().isRead === true ? 0 : 1),
        0,
      );
      shell.setUnread(unread);
    },
    (error) => {
      shell.setUnread(0);
      if (!messageBadgeErrorReported) {
        const code = error?.code ? ` (${error.code})` : '';
        showToast(`${t('admin.messagesPage.loadErrorText')}${code}`, 'error');
        messageBadgeErrorReported = true;
      }
    },
  );
}

/* --------------------------------------------------------- auth states */

async function handleAuthorized(user, access) {
  const wasVisible = authorized && signedInUser && signedInUser.uid === user.uid && !els.app.hidden;
  authorized = true;
  signedInUser = user;
  signedInAccess = access;
  if (!signedInAccess) {
    handleDenied(user);
    return;
  }
  isOwner = signedInAccess.role === 'owner';

  resetSignInForm();
  showGate('app');
  shell.setAccess(signedInAccess);

  let profile = null;
  try {
    profile = await getUserProfile(user.uid);
  } catch {
    // A profile read can fail while rules are undeployed; the auth identity
    // is still enough to show who is signed in.
  }
  signedInProfile = profile;
  shell.setIdentity(user, profile);
  if (signedInAccess.role === 'owner' || signedInAccess.permissions?.orders === true) {
    watchNewOrderCount();
  } else {
    unsubscribeOrderBadge?.();
    unsubscribeOrderBadge = null;
    shell.setNewOrders(0);
    shell.setPendingRequests(0);
  }
  if (signedInAccess.role === 'owner' || signedInAccess.permissions?.messages === true) {
    watchUnreadMessageCount();
  } else {
    unsubscribeMessageBadge?.();
    unsubscribeMessageBadge = null;
    shell.setUnread(0);
  }

  if (!wasVisible) {
    renderRoute(routeFromHash());
  }
}

function handleSignedOut() {
  unsubscribeOrderBadge?.();
  unsubscribeOrderBadge = null;
  unsubscribeMessageBadge?.();
  unsubscribeMessageBadge = null;
  authorized = false;
  signedInUser = null;
  signedInProfile = null;
  signedInAccess = null;
  shell?.setAccess(null);
  isOwner = false;
  activeController?.destroy?.();
  activeController = null;
  if (els.view) els.view.innerHTML = '';
  resetSignInForm();
  showGate('signedOut');
  window.requestAnimationFrame(() => els.username?.focus());
}

function handleDenied(user) {
  unsubscribeOrderBadge?.();
  unsubscribeOrderBadge = null;
  unsubscribeMessageBadge?.();
  unsubscribeMessageBadge = null;
  authorized = false;
  signedInProfile = null;
  signedInAccess = null;
  shell?.setAccess(null);
  isOwner = false;
  signedInUser = user;
  activeController?.destroy?.();
  activeController = null;
  if (els.view) els.view.innerHTML = '';
  if (els.deniedUser) els.deniedUser.textContent = identityOf(user);
  showGate('denied');
}

function handleError() {
  unsubscribeOrderBadge?.();
  unsubscribeOrderBadge = null;
  unsubscribeMessageBadge?.();
  unsubscribeMessageBadge = null;
  authorized = false;
  signedInProfile = null;
  signedInAccess = null;
  shell?.setAccess(null);
  isOwner = false;
  activeController?.destroy?.();
  activeController = null;
  if (els.view) els.view.innerHTML = '';
  showGate('error');
}

async function retryAccess() {
  showGate('boot');
  const result = await recheckAccess();
  if (result.status === 'authorized') {
    await handleAuthorized(result.user, result.access);
  } else if (result.status === 'denied') {
    handleDenied(result.user);
  } else if (result.status === 'signed-out') {
    handleSignedOut();
  } else {
    handleError();
  }
}

async function handleSignIn(event) {
  event.preventDefault();
  if (signingIn) return;

  const username = els.username?.value.trim() || '';
  const password = els.password?.value || '';
  clearSignInError();

  if (!username || !password) {
    showSignInError(t('admin.requiredFields'));
    els.username?.focus();
    return;
  }

  signingIn = true;
  setSignInBusy(true);

  try {
    await signInAdmin(username, password);
    // watchAuth takes over from here and resolves the access state.
  } catch (error) {
    showSignInError(authErrorMessage(error));
    signingIn = false;
    setSignInBusy(false);
  }
}

async function handleSignOut() {
  try {
    await signOutAdmin();
  } catch {
    showToast(t('admin.authGenericError'), 'error');
  }
}

/* ---------------------------------------------------------------- boot */

function bindEvents() {
  els.signInForm?.addEventListener('submit', handleSignIn);

  for (const input of [els.username, els.password]) {
    input?.addEventListener('input', clearSignInError);
  }

  els.retry?.addEventListener('click', retryAccess);
  els.errorRetry?.addEventListener('click', retryAccess);
  els.deniedSignOut?.addEventListener('click', handleSignOut);
  els.errorSignOut?.addEventListener('click', handleSignOut);

  window.addEventListener('hashchange', () => {
    if (authorized) renderRoute(routeFromHash(), { moveFocus: true });
  });

  els.view?.addEventListener('click', (event) => {
    if (!event.target.closest('[data-admin-clear-search]')) return;
    searchQuery = '';
    shell.setSearchValue('');
    renderSearchFilter();
    activeController?.setQuery?.('');
  });

  document.addEventListener('localechange', () => {
    shell?.refreshLabels();
    if (authorized) {
      activeController?.relabel?.();
    }
    clearSignInError();
    if (signingIn) {
      setSignInBusy(true);
    } else {
      setSignInBusy(false);
    }
  });
}

function start() {
  initI18n();

  shell = initShell({
    onNavigate: (routeId) => {
      window.location.hash = `#/${routeId}`;
    },
    onSignOut: handleSignOut,
    onSearch: (value) => {
      searchQuery = value;
      renderSearchFilter();
      activeController?.setQuery?.(value);
    },
  });

  bindEvents();
  showGate('boot');

  startAuthGuard({
    onChecking: () => {
      if (!authorized) showGate('boot');
    },
    onAuthorized: (user, access) => {
      handleAuthorized(user, access).catch(() => handleError());
    },
    onSignedOut: handleSignedOut,
    onDenied: handleDenied,
    onError: handleError,
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
