/**
 * ROLLA DESSERTS — cream preview.
 *
 * Reskin only: every word, photo, nav item and page stays exactly as it is.
 * This file changes layout and decoration only:
 *  - the hero copy column is centred with a small ornament over the headline
 *  - a real product photo from the repo sits in a soft rounded frame with the
 *    product's own name as the caption underneath
 *  - the existing reassurance line under the buttons becomes one quiet strip
 *  - on a phone, a bottom tab bar carries four of the site's own nav links
 */

const PHOTO = '../assets/images/products/0eMDVPi6DI6xuxU3YjLa.jpg';

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  box: '<path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z"/><path d="M3 8.5 12 13l9-4.5M12 13v7"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
  account: '<circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c1.6-3.6 4.2-5.2 7.5-5.2S18 16.4 19.5 20"/>',
};

const TABS_AR = [
  { label: 'الرئيسية', href: 'index.html', icon: 'home' },
  { label: 'القائمة', href: 'menu-ar.html', icon: 'menu' },
  { label: 'اعمل بوكسك', href: 'box-ar.html', icon: 'box' },
  { label: 'السلة', href: 'cart.html', icon: 'cart' },
  { label: 'حسابي', href: 'account.html', icon: 'account' },
];

const TABS_EN = [
  { label: 'Home', href: 'index.html', icon: 'home' },
  { label: 'Menu', href: 'menu.html', icon: 'menu' },
  { label: 'Your box', href: 'box.html', icon: 'box' },
  { label: 'Cart', href: 'cart.html', icon: 'cart' },
  { label: 'Account', href: 'account.html', icon: 'account' },
];

function tabs() {
  return document.documentElement.lang === 'en' ? TABS_EN : TABS_AR;
}

function loadCairo() {
  if (document.getElementById('preview-cairo')) return;
  const link = document.createElement('link');
  link.id = 'preview-cairo';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap';
  document.head.appendChild(link);
  const style = document.createElement('style');
  style.textContent =
    'body, .store-body, .dish-name, .hero-title, h1, h2, h3, .section-title, .btn, .preview-tabs__item { font-family: "Cairo", "Tajawal", system-ui, sans-serif !important; }';
  document.head.appendChild(style);
}

function centreCopy() {
  const hero = document.querySelector('.hero-grid-inner');
  const column = hero && hero.firstElementChild;
  if (!column) return null;
  column.classList.add('preview-hero-copy');
  return column;
}

function buildStage() {
  const hero = document.querySelector('.hero-grid-inner');
  if (!hero) return;
  const column = hero.lastElementChild;
  if (!column || column.querySelector('.preview-hero-stage')) return;

  const stage = document.createElement('div');
  stage.className = 'preview-hero-stage';
  stage.innerHTML = `
    <div class="preview-hero-photo" role="img" aria-label="" style="background-image:url('${PHOTO}')"></div>`;
  column.insertBefore(stage, column.firstChild);

  // The frame shows a real product from the catalogue, so photo and shop agree.
  const frame = stage.querySelector('.preview-hero-photo');
  let tries = 0;
  const pick = () => {
    const img = document.querySelector('#featuredGrid .dish-card .dish-media img');
    if (img && img.getAttribute('src')) {
      frame.style.backgroundImage = `url('${img.getAttribute('src')}')`;
      return;
    }
    if (tries++ < 20) setTimeout(pick, 250);
  };
  pick();
}

function bottomTabs() {
  if (document.querySelector('.preview-tabs')) return;
  const bar = document.createElement('nav');
  bar.className = 'preview-tabs';
  bar.setAttribute('aria-label', 'تنقل سريع');
  bar.innerHTML = tabs().map(
    (tab) =>
      `<a class="preview-tabs__item" href="${tab.href}"><svg class="preview-tabs__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[tab.icon]}</svg><span>${tab.label}</span></a>`,
  ).join('');
  const here = (location.pathname.split('/').pop() || 'ar.html').toLowerCase();
  bar.querySelectorAll('.preview-tabs__item').forEach((a) => {
    const target = (a.getAttribute('href') || '').split('/').pop().toLowerCase();
    if (target === here) a.classList.add('is-current');
  });
  document.body.appendChild(bar);
}


function motion() {
  if (!('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll(
    'main > section, .dish-card, .section-title, .manager-note, .owner-poll, .customer-photo-card',
  );
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  for (const node of targets) {
    if (node.closest('.site-header')) continue;
    node.classList.add('preview-reveal');
    observer.observe(node);
  }
}

function cardFooters() {
  // Presentation only: the price moves from the photo into the footer row,
  // beside the dark pill. No text, photo or link changes.
  document.querySelectorAll('.dish-card').forEach((card) => {
    const price = card.querySelector('.dish-media .dish-price');
    const foot = card.querySelector('.dish-foot');
    if (!price || !foot || price.classList.contains('dish-price--foot')) return;
    price.classList.add('dish-price--foot');
    foot.appendChild(price);
  });
}

function watchCards() {
  cardFooters();
  const grids = document.querySelectorAll('.dish-grid');
  if (!grids.length || typeof MutationObserver === 'undefined') return;
  const observer = new MutationObserver(cardFooters);
  grids.forEach((grid) => observer.observe(grid, { childList: true, subtree: true }));
}

function boxPhoto() {
  // The box builder page gets the same framed photograph treatment.
  const shell = document.querySelector('.store-shell');
  if (!shell || document.querySelector('.preview-box-photo')) return;
  const card = shell.querySelector('.store-card');
  if (!card) return;
  const frame = document.createElement('div');
  frame.className = 'preview-box-photo';
  frame.setAttribute('role', 'img');
  frame.setAttribute('aria-label', '');
  frame.style.backgroundImage = `url('${PHOTO}')`;
  card.parentElement.insertBefore(frame, card);
}

function badgeAndContacts() {
  const copy = document.querySelector('.preview-hero-copy');
  if (!copy) return;
  const title = copy.querySelector('h1');
  const lead = copy.querySelector('.hero-lead-line');
  if (title && lead && !copy.querySelector('.preview-badge')) {
    lead.classList.add('preview-badge');
    copy.insertBefore(lead, title);
  }
  const stats = copy.querySelector('.stat-card');
  const grid = stats && stats.parentElement;
  if (grid) grid.classList.add('preview-contact');
}

function liftInstallPrompt() {
  // Any fixed install prompt moves above the tab bar instead of covering it.
  const nodes = document.querySelectorAll('body > *, body *');
  for (const node of nodes) {
    const style = getComputedStyle(node);
    if (style.position !== 'fixed') continue;
    const text = (node.textContent || '').trim();
    if (!text || text.length > 60) continue;
    if (!/تثبيت|install/i.test(text)) continue;
    if (window.innerWidth >= 1024) {
      node.style.display = 'none';
      continue;
    }
    node.style.bottom = '96px';
    node.style.zIndex = '50';
  }
}

function run() {
  centreCopy();
  buildStage();
  watchCards();
  boxPhoto();
  badgeAndContacts();
  liftInstallPrompt();
  loadCairo();
}

run();
[300, 800, 1500, 2500, 4000].forEach((delay) => setTimeout(run, delay));
bottomTabs();
motion();
