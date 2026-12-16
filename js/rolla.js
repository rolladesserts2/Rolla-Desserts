import { featuredBadgeText } from './core/featured-products.js';
import { bestProductOffer, offerDiscount } from './core/offers.js';
import { photoCountLabel, productGallery, productImageCount, resolveImageSrc } from './core/product-gallery.js';
import { renderModalThumbs, stepPhotoIndex } from './ui/modal-thumbs.js';
import { starsMarkup } from './core/rating.js';

/* ==========================================================================
   ROLLA DESSERTS — homepage behaviour (EN + AR)
   ========================================================================== */

(function () {
  "use strict";

  var data = window.ROLLA_DATA;
  if (!data) return;

  var root = document.documentElement;
  var lang = (root.getAttribute("lang") || "en").toLowerCase().indexOf("ar") === 0 ? "ar" : "en";
  var ui = data.ui[lang];
  var currency = lang === "ar" ? "ج.م" : "EGP";
  var FALLBACK = "assets/images/rolla/og-rolla.webp";
  var activeOffers = [];

  var $ = function (sel, scope) { return (scope || document).querySelector(sel); };
  var $$ = function (sel, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(sel));
  };
  var featuredGrid = $("#featuredGrid");

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(value) {
    return value + " " + currency;
  }

  function dishPrice(dish) {
    var offer = bestProductOffer(dish, activeOffers);
    if (!offer) return money(dish.price);
    return '<span class="offer-price"><del class="offer-price__original">' +
      esc(money(dish.price)) + '</del><strong class="offer-price__sale">' +
      esc(money(dish.price - offerDiscount(dish.price, offer))) +
      '</strong><small class="offer-price__label">' +
      esc(offer.title && (offer.title[lang] || offer.title.en || offer.title.ar)) +
      "</small></span>";
  }

  function dishSalePrice(dish) {
    var offer = bestProductOffer(dish, activeOffers);
    return offer ? dish.price - offerDiscount(dish.price, offer) : dish.price;
  }

  function dishById(id) {
    for (var i = 0; i < data.dishes.length; i++) {
      if (data.dishes[i].id === id) return data.dishes[i];
    }
    return null;
  }

  function categoryById(id) {
    for (var i = 0; i < data.categories.length; i++) {
      if (data.categories[i].id === id) return data.categories[i];
    }
    return null;
  }

  function guardImage(img) {
    if (!img || img.dataset.guarded) return;
    img.dataset.guarded = "1";
    img.addEventListener("error", function handle() {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "1";
      img.src = resolveImageSrc(FALLBACK);
    });
  }

  /* ------------------------------------------------------------------------
     Splash screen
     ------------------------------------------------------------------------ */

  var splash = $("#splash");
  var splashTimer = null;
  var SPLASH_KEY = "rolla.splashSeen";

  function splashAlreadySeen() {
    try {
      return window.localStorage.getItem(SPLASH_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function rememberSplashSeen() {
    try {
      window.localStorage.setItem(SPLASH_KEY, "1");
    } catch (error) {
      // Private mode: the splash still closes for this visit.
    }
  }

  function lockScroll() {
    document.body.classList.add("is-locked");
  }

  function unlockScroll() {
    document.body.classList.remove("is-locked");
  }

  function dismissSplash() {
    if (!splash || splash.classList.contains("is-leaving")) return;
    splash.classList.add("is-leaving");
    if (splashTimer) window.clearTimeout(splashTimer);
    unlockScroll();
    rememberSplashSeen();
    window.setTimeout(function () {
      splash.setAttribute("aria-hidden", "true");
    }, 900);
  }

  if (splash) {
    if (splashAlreadySeen()) {
      // Returning visitor: no intro, straight to the page.
      splash.classList.add("is-leaving");
      splash.setAttribute("aria-hidden", "true");
      splash.style.display = "none";
    } else {
      lockScroll();
      splashTimer = window.setTimeout(dismissSplash, 4600);
      var enterBtn = $("#splashEnter");
      if (enterBtn) enterBtn.addEventListener("click", dismissSplash);
      splash.addEventListener("click", function (event) {
        if (event.target.closest("a, button")) return;
        dismissSplash();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Header, mobile navigation, scrollspy
     ------------------------------------------------------------------------ */

  var header = $("#siteHeader");
  var navToggle = $("#navToggle");
  var mobileNav = $("#mobileNav");

  function onScrollHeader() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  function closeMobileNav() {
    if (!mobileNav || !navToggle) return;
    mobileNav.classList.add("hidden");
    navToggle.setAttribute("aria-expanded", "false");
  }

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", function () {
      var isHidden = mobileNav.classList.contains("hidden");
      mobileNav.classList.toggle("hidden", !isHidden);
      navToggle.setAttribute("aria-expanded", isHidden ? "true" : "false");
    });
    $$("a", mobileNav).forEach(function (link) {
      link.addEventListener("click", closeMobileNav);
    });
  }

  var sectionIds = ["home", "menu", "order"];
  var navLinks = $$("[data-nav-link]");

  if ("IntersectionObserver" in window && navLinks.length) {
    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          navLinks.forEach(function (link) {
            link.classList.toggle("is-active", link.getAttribute("href") === "#" + id);
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sectionIds.forEach(function (id) {
      var section = document.getElementById(id);
      if (section) navObserver.observe(section);
    });
  }

  /* ------------------------------------------------------------------------
     Chef's special carousel
     ------------------------------------------------------------------------ */

  var stage = $("#specialStage");
  var dotsWrap = $("#specialDots");
  var progress = $("#specialProgress");
  var slides = [];
  var dots = [];
  var carouselProducts = [];
  var current = 0;
  var autoTimer = null;
  var AUTO_MS = 5200;

  function buildCarousel() {
    if (!stage) return;

    stage.innerHTML = "";
    if (dotsWrap) dotsWrap.innerHTML = "";
    slides = [];
    dots = [];

    carouselProducts.forEach(function (dish, index) {
      var sourceSlide = data.heroSlides.find(function (slide) { return slide.dishId === dish.id; });
      var tag = featuredBadgeText(dish, sourceSlide ? sourceSlide.tag : {
        en: "Chef's Special",
        ar: "اختيار الشيف"
      }, lang);
      var description = dish.desc;

      var el = document.createElement("article");
      el.className = "special-slide" + (index === 0 ? " is-active" : "");
      el.setAttribute("aria-hidden", index === 0 ? "false" : "true");
      el.innerHTML =
        '<img src="' + esc(dish.img) + '" alt="' + esc(dish.name[lang] || dish.name.en) + '"' +
        (index === 0 ? "" : ' loading="lazy"') + " />" +
        '<div class="special-shade"></div>' +
        '<div class="special-copy">' +
          '<span class="special-tag">' + esc(tag) + "</span>" +
          '<h3 class="special-name">' + esc(dish.name[lang] || dish.name.en) + "</h3>" +
          '<p class="special-desc">' + esc(description?.[lang] || description?.en || "") + "</p>" +
          '<span class="special-price">' + dishPrice(dish) + "</span>" +
        "</div>";
      stage.appendChild(el);
      guardImage($("img", el));

      if (dotsWrap) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "special-dot" + (index === 0 ? " is-active" : "");
        dot.setAttribute("aria-label", (lang === "ar" ? "الشريحة " : "Slide ") + (index + 1));
        dot.addEventListener("click", function () {
          showSlide(index);
          restartAuto();
        });
        dotsWrap.appendChild(dot);
        dots.push(dot);
      }
    });

    slides = $$(".special-slide", stage);
  }

  function restartProgress() {
    if (!progress) return;
    progress.classList.remove("is-running");
    /* force reflow so the animation can restart */
    void progress.offsetWidth;
    progress.classList.add("is-running");
  }

  function showSlide(index) {
    if (!slides.length) return;
    current = (index + slides.length) % slides.length;
    slides.forEach(function (slide, i) {
      var active = i === current;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
    });
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === current);
    });
    restartProgress();
  }

  function nextSlide() { showSlide(current + 1); }

  function restartAuto() {
    if (autoTimer) window.clearTimeout(autoTimer);
    if (!slides.length) return;
    autoTimer = window.setTimeout(function tick() {
      nextSlide();
      autoTimer = window.setTimeout(tick, AUTO_MS);
    }, AUTO_MS);
  }

  var specialCardShell = stage ? stage.closest(".special-card") : null;
  var heroGridInner = stage ? stage.closest(".hero-grid-inner") : null;

  function refreshCarousel() {
    if (autoTimer) window.clearTimeout(autoTimer);
    buildCarousel();
    if (specialCardShell) specialCardShell.hidden = slides.length === 0;
    if (heroGridInner) heroGridInner.classList.toggle("is-solo", slides.length === 0);
    if (slides.length) {
      showSlide(0);
      restartAuto();
    } else if (progress) {
      progress.classList.remove("is-running");
    }
  }

  var prevBtn = $("#specialPrev");
  var nextBtn = $("#specialNext");
  if (prevBtn) prevBtn.addEventListener("click", function () {
    showSlide(current - 1);
    restartAuto();
  });
  if (nextBtn) nextBtn.addEventListener("click", function () {
    showSlide(current + 1);
    restartAuto();
  });

  var specialCard = $(".special-card");
  if (specialCard) {
    specialCard.addEventListener("mouseenter", function () {
      if (autoTimer) window.clearTimeout(autoTimer);
      if (progress) progress.classList.remove("is-running");
    });
    specialCard.addEventListener("mouseleave", function () {
      if (slides.length) {
        restartProgress();
        restartAuto();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Menu rendering
     ------------------------------------------------------------------------ */

  var tabsWrap = $("#menuTabs");
  var menuBody = $("#menuBody");

  function dishCard(dish, index) {
    var category = categoryById(dish.category);
    return (
      '<button type="button" class="dish-card reveal" style="--d:' + (index % 3) * 70 + 'ms" ' +
        'data-dish-id="' + esc(dish.id) + '" aria-label="' + esc(dish.name[lang]) + '">' +
        '<span class="dish-media">' +
          '<img src="' + esc(dish.img) + '" alt="' + esc(dish.name[lang]) + '" loading="lazy" />' +
          '<span class="dish-badge" aria-hidden="true">' + esc(category ? category.emoji : "🍰") + "</span>" +
          '<span class="dish-price">' + dishPrice(dish) + "</span>" +
        "</span>" +
        '<span class="dish-body">' +
          '<span class="dish-name">' + esc(dish.name[lang]) + "</span>" +
          '<span class="dish-desc">' + esc(dish.desc[lang]) + "</span>" +
          '<span class="dish-foot">' +
            (productImageCount(dish)
              ? '<span class="dish-meta">' + esc(photoCountLabel(productImageCount(dish), lang)) + "</span>"
              : '<span class="dish-meta"></span>') +
            '<span class="dish-cta">' + esc(ui.viewOrder) + " →</span>" +
          "</span>" +
        "</span>" +
      "</button>"
    );
  }

  function buildMenu() {
    if (!menuBody) return;

    menuBody.innerHTML = "";
    if (tabsWrap) tabsWrap.innerHTML = "";

    data.categories.forEach(function (category, catIndex) {
      var dishes = data.dishes.filter(function (dish) { return dish.category === category.id; });

      if (tabsWrap) {
        var tab = document.createElement("button");
        tab.type = "button";
        tab.className = "menu-tab" + (catIndex === 0 ? " is-active" : "");
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-selected", catIndex === 0 ? "true" : "false");
        tab.setAttribute("data-target", "cat-" + category.id);
        tab.innerHTML =
          '<span aria-hidden="true">' + esc(category.emoji) + "</span>" +
          "<span>" + esc(category.name[lang]) + "</span>" +
          '<span class="menu-tab__count">' + dishes.length + "</span>";
        tab.addEventListener("click", function () {
          var section = document.getElementById("cat-" + category.id);
          if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        tabsWrap.appendChild(tab);
      }

      var section = document.createElement("section");
      section.className = "menu-category";
      section.id = "cat-" + category.id;
      section.setAttribute("data-category", category.id);
      section.innerHTML =
        '<div class="menu-category__head reveal">' +
          '<div>' +
            '<h3 class="menu-category__title">' +
              '<span aria-hidden="true">' + esc(category.emoji) + "</span> " +
              esc(category.name[lang]) +
            "</h3>" +
            '<p class="menu-category__tagline">' + esc(category.tagline[lang]) + "</p>" +
          "</div>" +
          '<span class="menu-category__count">' +
            esc(ui.signatureChoices) +
          "</span>" +
        "</div>" +
        '<div class="dish-grid">' + dishes.map(dishCard).join("") + "</div>";
      menuBody.appendChild(section);

      $$("img", section).forEach(guardImage);
    });

    $$(".dish-card", menuBody).forEach(function (card) {
      card.addEventListener("click", function () {
        openDish(card.getAttribute("data-dish-id"));
      });
    });

    /* sticky tab highlight */
    if ("IntersectionObserver" in window && tabsWrap) {
      var catObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var id = entry.target.getAttribute("data-category");
            $$(".menu-tab", tabsWrap).forEach(function (tab) {
              var active = tab.getAttribute("data-target") === "cat-" + id;
              tab.classList.toggle("is-active", active);
              tab.setAttribute("aria-selected", active ? "true" : "false");
            });
          });
        },
        { rootMargin: "-32% 0px -58% 0px", threshold: 0 }
      );
      $$(".menu-category", menuBody).forEach(function (section) {
        catObserver.observe(section);
      });
    }
  }

  buildMenu();

  /* ------------------------------------------------------------------------
     Dish modal
     ------------------------------------------------------------------------ */

  var modal = $("#dishModal");
  var modalImg = $("#modalImg");
  var modalCat = $("#modalCat");
  var modalTitle = $("#modalTitle");
  var waBtn = $("#modalWhatsapp");
  var modalUnit = $("#modalUnit");
  var modalTotal = $("#modalTotal");
  var modalIngredients = $("#modalIngredients");
  var modalDesc = $("#modalDesc");
  var qtyValue = $("#qtyValue");
  var thumbsWrap = modal ? $(".modal__thumbs", modal) : null;
  var modalImages = [];
  var activeDish = null;
  var photoIndex = 0;
  var qty = 1;
  var lastFocus = null;

  function renderPrice() {
    if (!activeDish) return;
    if (modalUnit) modalUnit.innerHTML = dishPrice(activeDish);
    if (modalTotal) {
      modalTotal.textContent =
        (lang === "ar" ? "الإجمالي " : "Total ") + money(dishSalePrice(activeDish) * qty);
    }
    if (qtyValue) qtyValue.textContent = qty;
  }

  function setPhoto(index) {
    if (!activeDish || !modalImages[index]) return;
    photoIndex = index;
    if (modalImg) {
      modalImg.src = modalImages[index];
      modalImg.alt = activeDish.name[lang];
      guardImage(modalImg);
    }
    $$(".modal-thumb", modal).forEach(function (thumb, i) {
      thumb.classList.toggle("is-active", i === photoIndex);
    });
  }

  /* The stars under the dish name. A dish the owner has rated shows the
     rating and how many reviews it stands on; a dish with no rating says so
     instead of drawing five stars that mean nothing. */
  function paintModalRating(dish) {
    if (!modal || !modalTitle) return;
    var row = $(".modal__rating", modal);
    if (!row) {
      row = document.createElement("p");
      row.className = "modal__rating";
      modalTitle.insertAdjacentElement("afterend", row);
    }
    var stars = dish ? starsMarkup(dish, lang) : "";
    if (stars) {
      row.classList.remove("modal__rating--empty");
      row.innerHTML = stars;
    } else {
      row.classList.add("modal__rating--empty");
      row.textContent = lang === "ar" ? "لسه مفيش تقييمات — كن أول من يقيّم" : "No ratings yet — be the first to rate";
    }
  }

  function openDish(id) {
    var dish = dishById(id);
    if (!dish || !modal) return;
    activeDish = dish;
    qty = 1;
    photoIndex = 0;
    lastFocus = document.activeElement;

    var category = categoryById(dish.category);
    if (modalCat) {
      modalCat.innerHTML =
        '<span aria-hidden="true">' + esc(category ? category.emoji : "🍰") + "</span> " +
        esc(category ? category.name[lang] : "");
    }

    if (modalTitle) modalTitle.textContent = dish.name[lang];
    paintModalRating(dish);
    if (waBtn) {
      var waText = lang === "ar"
        ? "مرحبًا رولا ديزرتس، عايز أسأل عن «" + dish.name[lang] + "»"
        : 'Hello ROLLA DESSERTS, I would like to ask about "' + dish.name[lang] + '"';
      waBtn.href = "https://wa.me/" + (waBtn.dataset.waNumber || "201286273755") + "?text=" + encodeURIComponent(waText);
    }
    if (modalIngredients) modalIngredients.textContent = dish.ingredients[lang];
    if (modalDesc) modalDesc.textContent = dish.desc[lang];
    modalImages = productGallery(dish).map(resolveImageSrc);
    if (modalImg) {
      modalImg.src = modalImages[0] || resolveImageSrc(FALLBACK);
      modalImg.alt = dish.name[lang];
      guardImage(modalImg);
    }
    renderModalThumbs(thumbsWrap, modalImages, photoIndex, lang === "ar" ? "صورة" : "Photo", {
      prev: lang === "ar" ? "الصورة السابقة" : "Previous photo",
      next: lang === "ar" ? "الصورة التالية" : "Next photo"
    });
    renderPrice();

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    lockScroll();
    var closeBtn = $(".modal__close", modal);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    activeDish = null;
    unlockScroll();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (featuredGrid) {
    featuredGrid.addEventListener("click", function (event) {
      var card = event.target.closest(".dish-card[data-id]");
      if (card && featuredGrid.contains(card)) openDish(card.getAttribute("data-id"));
    });
  }

  if (modal) {
    $$("[data-close-modal]", modal).forEach(function (el) {
      el.addEventListener("click", closeModal);
    });
    if (thumbsWrap) {
      thumbsWrap.addEventListener("click", function (event) {
        var thumb = event.target.closest(".modal-thumb");
        if (thumb) setPhoto(Number(thumb.getAttribute("data-photo")));
      });
    }

    modal.addEventListener("click", function (event) {
      var stepButton = event.target.closest("[data-photo-step]");
      if (!stepButton) return;
      setPhoto(stepPhotoIndex(photoIndex, Number(stepButton.getAttribute("data-photo-step")), modalImages.length));
    });

    document.addEventListener("keydown", function (event) {
      if (!modal.classList.contains("is-open") || modalImages.length < 2) return;
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      setPhoto(stepPhotoIndex(photoIndex, event.key === "ArrowRight" ? 1 : -1, modalImages.length));
    });

    var minus = $("#qtyMinus");
    var plus = $("#qtyPlus");
    if (minus) minus.addEventListener("click", function () {
      qty = Math.max(1, qty - 1);
      renderPrice();
    });
    if (plus) plus.addEventListener("click", function () {
      qty = Math.min(99, qty + 1);
      renderPrice();
    });

    var addBtn = $("#modalAdd");
    if (addBtn) addBtn.addEventListener("click", function () {
      if (!activeDish) return;
      addToCart(qty, activeDish);
      closeModal();
    });

    var orderBtn = $("#modalOrder");
    if (orderBtn) orderBtn.addEventListener("click", function () {
      closeModal();
      window.location.href = "cart.html";
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (modal.classList.contains("is-open")) closeModal();
        closeMobileNav();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Cart badge + toast
     ------------------------------------------------------------------------ */

  var CART_KEY = "rolla.cart";
  var badge = $("#cartBadge");
  var cartItems = [];

  function readCart() {
    try {
      var raw = window.localStorage.getItem(CART_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      cartItems = parsed && Array.isArray(parsed.items) ? parsed.items : [];
    } catch (err) {
      cartItems = [];
    }
    return cartItems;
  }

  function cartCount() {
    return readCart().reduce(function (sum, item) {
      return sum + (Number(item.quantity) || 0);
    }, 0);
  }

  function persistCart() {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify({ items: cartItems, currency: "EGP" }));
    } catch (err) { /* storage unavailable */ }
  }

  function paintBadge() {
    if (!badge) return;
    var count = cartCount();
    badge.textContent = count > 99 ? "99+" : String(count);
    /* an empty cart shows no badge at all */
    badge.hidden = count === 0;
  }

  function popBadge() {
    if (!badge) return;
    badge.classList.remove("is-popping");
    void badge.offsetWidth;
    badge.classList.add("is-popping");
  }

  var toast = $("#toast");
  var toastText = $("#toastText");
  var toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    if (toastText) toastText.textContent = message;
    toast.classList.add("is-visible");
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2800);
  }

  function addToCart(amount, dish) {
    if (!dish) return;
    readCart();
    var existing = null;
    for (var i = 0; i < cartItems.length; i++) {
      if (cartItems[i].id === dish.id) { existing = cartItems[i]; break; }
    }
    if (existing) {
      existing.quantity = Math.min(99, (Number(existing.quantity) || 0) + amount);
    } else {
      cartItems.push({
        id: dish.id,
        name: { en: dish.name.en, ar: dish.name.ar },
        price: dish.price,
        image: dish.img,
        category: dish.category,
        quantity: amount
      });
    }
    persistCart();
    paintBadge();
    popBadge();
    showToast(dish.name[lang] + " × " + amount + " " + ui.toastAdded);
  }

  paintBadge();

  var cartPill = $("#cartPill");
  if (cartPill) cartPill.addEventListener("click", function () {
    window.location.href = "cart.html";
  });

  window.addEventListener("storage", function (event) {
    if (event.key === CART_KEY) paintBadge();
  });

  /* ------------------------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------------------------ */

  var revealObserver = null;

  function observeReveals() {
    var items = $$(".reveal").filter(function (item) {
      return !item.classList.contains("is-visible");
    });

    if (!("IntersectionObserver" in window)) {
      items.forEach(function (item) { item.classList.add("is-visible"); });
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );
    }

    items.forEach(function (item) { revealObserver.observe(item); });
  }

  observeReveals();

  /* ------------------------------------------------------------------------
     Published owner content
     ------------------------------------------------------------------------ */

  function applyContent(content) {
    if (!content) return;

    if (Array.isArray(content.categories)) {
      data.categories = content.categories;
    }
    if (Array.isArray(content.dishes)) {
      data.dishes = content.dishes.filter(function (dish) {
        return dish && dish.visible !== false;
      });
    }
    activeOffers = Array.isArray(content.offers) ? content.offers : [];
    carouselProducts = Array.isArray(content.featuredProducts) ? content.featuredProducts : [];
    if (Array.isArray(content.heroSlides) && content.heroSlides.length) {
      data.heroSlides = content.heroSlides;
    }
    if (content.ui && typeof content.ui === "object") {
      ["en", "ar"].forEach(function (code) {
        if (content.ui[code]) {
          data.ui[code] = Object.assign({}, data.ui[code], content.ui[code]);
        }
      });
      ui = data.ui[lang];
    }

    if (stage) refreshCarousel();
    buildMenu();
    observeReveals();
  }

  window.addEventListener("rolla:catalog-updated", function (event) {
    var catalog = event.detail || {};
    applyContent({
      categories: catalog.categories || [],
      dishes: catalog.dishes || [],
      featuredProducts: catalog.featuredProducts || [],
      offers: catalog.offers || [],
      heroSlides: data.heroSlides,
      ui: data.ui,
    });
  });

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */

  var year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
