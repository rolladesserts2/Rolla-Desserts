/**
 * ROLLA DESSERTS — admin shell behaviour.
 *
 * Sidebar, mobile drawer, user menu, search, notifications and route titles.
 * Access control lives in auth-guard.js; this file only handles the chrome.
 */

import { formatNumber, t } from '../i18n-admin.js';
import { MODULES, findModule } from '../modules/registry.js';
import { identityOf } from '../auth-guard.js';
import { esc, icon } from './ui.js';
import { canAccessModule } from '../modules/admins-utils.js';

const MOBILE_QUERY = '(max-width: 64em)';

/** Modules whose screen offers the topbar search field. */
const SEARCH_MODULES = new Set(['overview', 'products', 'categories', 'orders']);
const SEARCH_PLACEHOLDERS = {
  overview: 'admin.searchOverview',
  products: 'admin.searchProducts',
  categories: 'admin.searchCategories',
  orders: 'admin.searchOrders',
};

function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const letters = parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] || '')
    .join('');
  return (letters || 'R').toUpperCase();
}

export function initShell({ onNavigate, onSignOut, onSearch } = {}) {
  const sidebar = document.getElementById('adminSidebar');
  const nav = document.getElementById('adminNav');
  const scrim = document.getElementById('adminScrim');
  const menuToggle = document.getElementById('adminMenuToggle');
  const sidebarClose = document.getElementById('adminSidebarClose');
  const crumb = document.getElementById('adminCrumb');
  const pageTitle = document.getElementById('adminPageTitle');
  const searchWrap = document.getElementById('adminSearchWrap');
  const searchInput = document.getElementById('adminSearch');
  const bell = document.getElementById('adminBell');
  const bellCount = document.getElementById('adminBellCount');
  const userButton = document.getElementById('adminUserButton');
  const userMenu = document.getElementById('adminUserMenu');
  const userName = document.getElementById('adminUserName');
  const userIdentity = document.getElementById('adminUserIdentity');
  const userRole = document.getElementById('adminUserRole');
  const avatar = document.getElementById('adminAvatar');
  const signOutButton = document.getElementById('adminSignOut');

  if (!sidebar || !nav || !scrim || !menuToggle) {
    throw new Error('Admin shell markup is incomplete');
  }

  const mobile = window.matchMedia(MOBILE_QUERY);
  let drawerOpen = false;
  let currentRoute = 'overview';
  let unread = 0;
  let newOrders = 0;
  let pendingRequests = 0;
  let access = null;

  /* ---------------------------------------------------------------- nav */

  nav.innerHTML = MODULES.map(
    (module) => `
      <a class="admin-nav__link" href="#/${module.id}" data-route="${module.id}">
        ${icon(module.icon)}
        <span class="admin-nav__label" data-i18n="${module.i18n}">${esc(t(module.i18n))}</span>
        ${
          module.ready
            ? ''
            : `<span class="admin-nav__soon" data-i18n="admin.comingSoon">${esc(t('admin.comingSoon'))}</span>`
        }
        ${
          module.id === 'orders'
            ? `<span class="admin-nav__count" data-orders-new-count hidden></span>`
            : ''
        }
        ${
          module.id === 'order-requests'
            ? `<span class="admin-nav__count" data-order-requests-count hidden></span>`
            : ''
        }
        ${
          module.id === 'messages'
            ? `<span class="admin-nav__count" data-messages-unread-count hidden></span>`
            : ''
        }
      </a>`,
  ).join('');

  const navLinks = Array.from(nav.querySelectorAll('[data-route]'));

  function setActiveLink(routeId) {
    for (const link of navLinks) {
      const active = link.dataset.route === routeId;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  /* ------------------------------------------------------------- drawer */

  function syncSidebarInert() {
    if (mobile.matches && !drawerOpen) {
      sidebar.setAttribute('inert', '');
    } else {
      sidebar.removeAttribute('inert');
    }
  }

  function openDrawer() {
    if (!mobile.matches) return;
    drawerOpen = true;
    sidebar.classList.add('is-open');
    scrim.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', t('admin.closeMenu'));
    document.body.classList.add('admin-nav-open');
    syncSidebarInert();
    sidebar.querySelector('[aria-current="page"]')?.focus();
  }

  function closeDrawer({ restoreFocus = false } = {}) {
    if (!drawerOpen) return;
    drawerOpen = false;
    sidebar.classList.remove('is-open');
    scrim.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', t('admin.openMenu'));
    document.body.classList.remove('admin-nav-open');
    syncSidebarInert();
    if (restoreFocus) menuToggle.focus();
  }

  menuToggle.addEventListener('click', () => {
    if (drawerOpen) closeDrawer({ restoreFocus: true });
    else openDrawer();
  });

  scrim.addEventListener('click', () => closeDrawer({ restoreFocus: true }));
  sidebarClose?.addEventListener('click', () => closeDrawer({ restoreFocus: true }));

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a[data-route]')) {
      closeDrawer({ restoreFocus: true });
    }
  });

  mobile.addEventListener('change', () => {
    if (!mobile.matches) {
      closeDrawer();
    }
    syncSidebarInert();
  });

  syncSidebarInert();

  /* ---------------------------------------------------------- user menu */

  function setUserMenu(open) {
    userMenu.hidden = !open;
    userButton.setAttribute('aria-expanded', String(open));
  }

  userButton.addEventListener('click', () => {
    setUserMenu(userMenu.hidden);
  });

  document.addEventListener('click', (event) => {
    if (!userMenu.hidden && !event.target.closest('.admin-user')) {
      setUserMenu(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!userMenu.hidden) {
      setUserMenu(false);
      userButton.focus();
      return;
    }
    if (drawerOpen) {
      closeDrawer({ restoreFocus: true });
    }
  });

  signOutButton?.addEventListener('click', () => {
    setUserMenu(false);
    onSignOut?.();
  });

  /* ------------------------------------------------------------- search */

  searchInput?.addEventListener('input', () => {
    onSearch?.(searchInput.value);
  });

  searchInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && searchInput.value) {
      event.preventDefault();
      searchInput.value = '';
      onSearch?.('');
    }
  });

  /* ------------------------------------------------------ notifications */

  bell?.addEventListener('click', () => {
    onNavigate?.('messages');
  });

  /* --------------------------------------------------------------- API */

  function setRoute(routeId) {
    const module = findModule(routeId) || findModule('overview');
    currentRoute = module.id;
    crumb.textContent = t(module.i18n);
    pageTitle.textContent = t(module.i18n);
    setActiveLink(module.id);
    const hasSearch = SEARCH_MODULES.has(module.id);
    if (searchWrap) searchWrap.hidden = !hasSearch;
    if (searchInput && hasSearch) {
      searchInput.placeholder = t(SEARCH_PLACEHOLDERS[module.id]);
    }
    closeDrawer();
  }

  function setAccess(nextAccess) {
    access = nextAccess;
    for (const link of navLinks) {
      link.hidden = !canAccessModule(access, link.dataset.route);
    }
    refreshRoleLabel();
  }

  function refreshRoleLabel() {
    if (!userRole) return;
    const roleKey = access?.role === 'owner'
      ? 'admin.ownerRole'
      : access?.role === 'admin'
        ? 'admin.adminRole'
        : '';
    userRole.textContent = roleKey ? t(roleKey) : '';
    userRole.hidden = !roleKey;
  }

  function setIdentity(user, profile) {
    const name =
      (profile && String(profile.fullName || '').trim()) ||
      String((user && user.displayName) || '').trim() ||
      identityOf(user);

    if (userName) userName.textContent = name;
    if (avatar) avatar.textContent = initialsOf(name);
    if (userIdentity) userIdentity.textContent = identityOf(user);
  }

  function setUnread(count) {
    unread = Number.isFinite(Number(count)) ? Number(count) : 0;
    if (!bellCount) return;
    bellCount.hidden = unread <= 0;
    bellCount.textContent = formatNumber(unread);
    const messagesLink = nav.querySelector('[data-route="messages"]');
    const messagesBadge = messagesLink?.querySelector('[data-messages-unread-count]');
    if (messagesBadge) {
      messagesBadge.hidden = unread <= 0;
      messagesBadge.textContent = formatNumber(unread);
      messagesLink?.setAttribute(
        'aria-label',
        unread > 0
          ? `${t('admin.messages')} — ${t('admin.messagesPage.unreadBadge', { count: formatNumber(unread) })}`
          : t('admin.messages'),
      );
    }
    if (bell) {
      bell.title =
        unread > 0
          ? `${t('admin.notifications')} — ${formatNumber(unread)} ${t('admin.notificationsUnread')}`
          : t('admin.notificationsNone');
      bell.setAttribute('aria-label', bell.title);
    }
  }

  function setNewOrders(count) {
    const link = nav.querySelector('[data-route="orders"]');
    const badge = link?.querySelector('[data-orders-new-count]');
    newOrders = Number.isFinite(Number(count)) ? Math.max(0, Number(count)) : 0;
    if (!badge || !link) return;
    badge.hidden = newOrders === 0;
    badge.textContent = formatNumber(newOrders);
    link.setAttribute(
      'aria-label',
      newOrders > 0
        ? `${t('admin.orders')} — ${t('admin.newOrdersBadge', { count: formatNumber(newOrders) })}`
        : t('admin.orders'),
    );
  }

  function setPendingRequests(count) {
    pendingRequests = Number.isFinite(Number(count)) ? Math.max(0, Number(count)) : 0;
    const link = nav.querySelector('[data-route="order-requests"]');
    const badge = link?.querySelector('[data-order-requests-count]');
    if (!badge) return;
    badge.hidden = pendingRequests === 0;
    badge.textContent = formatNumber(pendingRequests);
  }

  function refreshLabels() {
    const module = findModule(currentRoute) || findModule('overview');
    crumb.textContent = t(module.i18n);
    pageTitle.textContent = t(module.i18n);
    if (searchInput && SEARCH_MODULES.has(module.id)) {
      searchInput.placeholder = t(SEARCH_PLACEHOLDERS[module.id]);
    }
    menuToggle.setAttribute('aria-label', drawerOpen ? t('admin.closeMenu') : t('admin.openMenu'));
    setUnread(unread);
    setNewOrders(newOrders);
    setPendingRequests(pendingRequests);
    refreshRoleLabel();
  }

  function setSearchValue(value) {
    if (searchInput) searchInput.value = value || '';
  }

  return {
    setRoute,
    setAccess,
    setIdentity,
    setUnread,
    setNewOrders,
    setPendingRequests,
    refreshLabels,
    setSearchValue,
    closeDrawer,
  };
}
