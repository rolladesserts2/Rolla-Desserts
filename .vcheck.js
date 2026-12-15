return JSON.stringify((() => {
  const q = (s) => document.querySelector(s);
  const txt = (el) => (el ? el.textContent.replace(/\s+/g,' ').trim() : null);
  const vis = (el) => { if(!el) return false; const r = el.getBoundingClientRect(); const cs=getComputedStyle(el); return r.width>0 && r.height>0 && cs.visibility!=='hidden' && cs.display!=='none'; };
  const navs = [...document.querySelectorAll('#siteHeader nav')].filter(vis);
  const nav = navs[0] || null;
  const dockItems = [...document.querySelectorAll('.preview-tabs__item')];
  const pill = q('#siteHeader .lang-pill');
  const arPage = String(document.documentElement.lang||'').toLowerCase().startsWith('ar');
  return {
    page: decodeURIComponent(location.pathname.split('/').pop()),
    lang: document.documentElement.lang, dir: document.documentElement.dir,
    nav: nav ? [...nav.querySelectorAll('a')].filter(a=>!a.hidden && a.offsetParent!==null).map(a=>txt(a)+' -> '+a.getAttribute('href')) : null,
    activeNav: [...document.querySelectorAll('#siteHeader .nav-link.is-active')].filter(vis).map(txt),
    pill: pill ? {text: txt(pill), href: pill.getAttribute('href'), visible: vis(pill)} : null,
    cartPill: vis(q('#siteHeader #cartPill')),
    orderPill: vis([...document.querySelectorAll('#siteHeader a')].find(a=>/اطلب الآن|Order Now/.test(a.textContent))),
    navToggle: vis(q('#navToggle')),
    logo: vis(q('#siteHeader img')),
    dock: dockItems.map(a=>({t: txt(a), cur: a.classList.contains('is-current'), href: a.getAttribute('href')})),
    dockLangMatchesPage: dockItems.length ? (dockItems.some(a=>/[\u0600-\u06FF]/.test(a.textContent)) === arPage) : null,
    dockCurrent: dockItems.filter(a=>a.classList.contains('is-current')).map(a=>a.getAttribute('href')),
    installBar: !!document.querySelector('#pwaInstallHint, #pwaInstallButton')
  };
})())
