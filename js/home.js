/* ==========================================================================
   ROLLA DESSERTS — home page behaviour that must survive on its own.
   --------------------------------------------------------------------------
   The page's product data, cart and dialogs live in js/rolla.js (a module).
   This file is a plain script so the visual layer still works when modules
   are blocked: the splash closes, sections fade in, the header condenses,
   the scroll line fills. Nothing here touches products, prices or the cart.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  var reduceMotion = false;

  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (error) {
    reduceMotion = false;
  }

  if (!reduceMotion) {
    root.classList.add('rl-motion');
  }

  /* ------------------------------------------------------------------ splash */

  var splash = document.getElementById('splash');

  function dismissSplash() {
    if (!splash || splash.classList.contains('is-leaving')) return;
    splash.classList.add('is-leaving');
    body.classList.remove('is-locked');
    try {
      window.localStorage.setItem('rolla.splashSeen', '1');
    } catch (error) {
      /* private mode: the splash still closes for this visit */
    }
    window.setTimeout(function () {
      splash.setAttribute('aria-hidden', 'true');
    }, 1000);
  }

  if (splash && splash.style.display !== 'none' && !splash.classList.contains('is-leaving')) {
    body.classList.add('is-locked');
    window.setTimeout(dismissSplash, 4600);
    splash.addEventListener('click', function (event) {
      if (event.target.closest('a')) return;
      dismissSplash();
    });
    var enter = document.getElementById('splashEnter');
    if (enter) enter.addEventListener('click', dismissSplash);
  }

  /* ------------------------------------------------------------------ header */

  var header = document.getElementById('siteHeader');

  function paintHeader() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
  }

  paintHeader();
  window.addEventListener('scroll', paintHeader, { passive: true });

  /* ------------------------------------------------------------ scroll line */

  var bar = document.getElementById('rlProgressBar');

  if (bar) {
    var frame = 0;
    var paintBar = function () {
      frame = 0;
      var height = root.scrollHeight - window.innerHeight;
      var ratio = height > 0 ? Math.min(1, Math.max(0, window.scrollY / height)) : 0;
      bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    };
    var onScroll = function () {
      if (!frame) frame = window.requestAnimationFrame(paintBar);
    };
    paintBar();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /* ----------------------------------------------------------------- reveals */

  var reveals = function () {
    return Array.prototype.slice.call(document.querySelectorAll('.reveal:not(.is-visible)'));
  };

  function showAll() {
    reveals().forEach(function (node) {
      node.classList.add('is-visible');
    });
  }

  if (reduceMotion || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );

    var observe = function () {
      reveals().forEach(function (node) {
        observer.observe(node);
      });
    };

    observe();

    /* Cards arrive from Firestore after this runs, so keep watching the page. */
    if ('MutationObserver' in window) {
      var pending = 0;
      new MutationObserver(function () {
        if (pending) return;
        pending = window.setTimeout(function () {
          pending = 0;
          observe();
        }, 120);
      }).observe(document.body, { childList: true, subtree: true });
    }

    /* A safety net: nothing stays invisible for long. */
    window.setTimeout(showAll, 2600);
  }

  /* ------------------------------------------------------------- mobile menu */

  var toggle = document.getElementById('navToggle');
  var mobileNav = document.getElementById('mobileNav');

  if (toggle && mobileNav) {
    var syncLock = function () {
      var open = !mobileNav.classList.contains('hidden');
      body.classList.toggle('rl-menu-open', open);
      if (open) body.classList.add('is-locked');
      else if (!splash || splash.classList.contains('is-leaving')) body.classList.remove('is-locked');
    };
    toggle.addEventListener('click', function () {
      window.setTimeout(syncLock, 0);
    });
    mobileNav.addEventListener('click', function (event) {
      if (event.target.closest('a, [data-nav-close]')) window.setTimeout(syncLock, 0);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      window.setTimeout(syncLock, 0);
    });
  }

  /* ------------------------------------------------------------ box teaser */

  /* The teaser only remembers the two choices while you look at them: the
     real builder in box.html owns the budget, the people count and the cart. */
  var boxChips = document.getElementById('homeBoxChips');
  var boxPeople = document.getElementById('homeBoxPeople');
  var boxPeopleCount = 2;

  if (boxChips) {
    boxChips.addEventListener('click', function (event) {
      var chip = event.target.closest('[data-budget]');
      if (!chip) return;
      var chips = boxChips.querySelectorAll('[data-budget]');
      Array.prototype.forEach.call(chips, function (el) {
        el.classList.toggle('is-active', el === chip);
      });
    });
  }

  var boxStepper = document.querySelector('.rl-box__stepper');
  if (boxStepper && boxPeople) {
    boxStepper.addEventListener('click', function (event) {
      var button = event.target.closest('[data-box-step]');
      if (!button) return;
      var step = Number(button.getAttribute('data-box-step')) || 0;
      boxPeopleCount = Math.max(1, Math.min(20, boxPeopleCount + step));
      boxPeople.textContent = String(boxPeopleCount);
    });
  }

  /* --------------------------------------------------------------- footer year */

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
