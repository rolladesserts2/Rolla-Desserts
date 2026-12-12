/* ==========================================================================
   ROLLA DESSERTS — bilingual menu data
   ========================================================================== */

window.ROLLA_DATA = (function () {
  "use strict";

  /* Product records live in Firestore only; nothing is bundled here. */
  var categories = [];

  var dishes = [];

  var heroSlides = [];

  var ui = {
    en: {
      navHome: "Home",
      navMenu: "Menu",
      navAvailable: "Available Now",
      navOrder: "Contact",
      cart: "Cart",
      language: "العربية",
      heroBadge: "🍥 Hand-rolled desserts · Alexandria, Egypt",
      heroTitle1: "Sweet Rolls &",
      heroTitle2: "Crafted Cravings",
      heroLead:
        "Hand-rolled desserts, warm mini pancakes, and thick shakes prepared to order. Every bite is a little celebration.",
      exploreMenu: "Explore the Menu",
      chefTag: "Chef's Special",
      menuEyebrow: "Freshly crafted daily",
      menuTitle: "Our Signature Menu",
      menuLead:
        "Five categories to satisfy a craving. Tap any dish to peek inside.",
      signatureChoices: "6 Signature Choices",
      customize: "Customize",
      viewOrder: "View & Order",
      orderEyebrow: "Order & Contact",
      orderTitle: "How to Order",
      orderLead:
        "Add your desserts to the cart, tell us where to deliver, and confirm. Our team contacts you to confirm timing and payment.",
      fullName: "Full Name",
      phone: "Phone Number",
      address: "Delivery Address",
      orderNotes: "Order Notes",
      orderPlaceholder: "Tell us what you'd like...",
      deliveryBtn: "Confirm Delivery Order",
      deliveryNote: "We'll confirm your order on WhatsApp.",
      modalIngredients: "Ingredients & Specs",
      modalQty: "Quantity",
      addToCart: "Add to Cart",
      orderNow: "Go to Cart",
      toastAdded: "added to your cart",
      footerTagline:
        "Hand-rolled desserts and crafted cravings, prepared to order in Alexandria, Egypt.",
      follow: "Follow & Connect",
      contact: "Contact",
      hotline: "Manager",
      whatsapp: "WhatsApp",
      email: "Email",
      rights: "All rights reserved.",
      menuLink: "Menu",
      cartLink: "Cart",
      accountLink: "Account",
      featuredTitle: "Chef's Picks",
      featuredSubtitle: "Our favorite desserts, handpicked for you",
      viewFullMenu: "View Full Menu"
    },
    ar: {
      navHome: "الرئيسية",
      navMenu: "القائمة",
      navAvailable: "متاح الآن",
      navOrder: "تواصل",
      cart: "السلة",
      language: "English",
      heroBadge: "🍥 رولات محضّرة يدويًا · الإسكندرية، مصر",
      heroTitle1: "رول حلو",
      heroTitle2: "ولحظات لا تُنسى",
      heroLead:
        "رولات محضّرة يدويًا، ميني بان كيك دافئ، وميلك شيك كثيف يُحضّر عند الطلب. كل لقمة احتفال صغير.",
      exploreMenu: "استكشف القائمة",
      chefTag: "اختيار الشيف",
      menuEyebrow: "يُحضّر عند الطلب",
      menuTitle: "قائمتنا المميزة",
      menuLead:
        "خمس فئات لإرضاء رغبتك. اضغط على أي طبق لتعرف المزيد.",
      signatureChoices: "٦ خيارات مميزة",
      customize: "خصّص طلبك",
      viewOrder: "اعرض واطلب",
      orderEyebrow: "اطلب وتواصل",
      orderTitle: "طريقة الطلب",
      orderLead:
        "أضف حلوياتك إلى السلة، واكتب بيانات التوصيل، ثم أكّد الطلب. فريقنا يتواصل معك لتأكيد الموعد والدفع.",
      fullName: "الاسم الكامل",
      phone: "رقم الهاتف",
      address: "عنوان التوصيل",
      orderNotes: "ملاحظات الطلب",
      orderPlaceholder: "اكتب لنا ما تحب...",
      deliveryBtn: "تأكيد طلب التوصيل",
      deliveryNote: "سنؤكد طلبك عبر واتساب.",
      modalIngredients: "المكونات والتفاصيل",
      modalQty: "الكمية",
      addToCart: "أضف للسلة",
      orderNow: "اذهب إلى السلة",
      toastAdded: "أُضيف إلى سلتك",
      footerTagline: "رولات وحلويات محضّرة يدويًا، تُحضّر عند الطلب في الإسكندرية، مصر.",
      follow: "تابعنا وتواصل",
      contact: "تواصل",
      hotline: "المدير",
      whatsapp: "واتساب",
      email: "البريد",
      rights: "جميع الحقوق محفوظة.",
      menuLink: "القائمة",
      cartLink: "السلة",
      accountLink: "حسابي",
      featuredTitle: "اختيارات الشيف",
      featuredSubtitle: "حلوياتنا المفضلة، مختارة لك بعناية",
      viewFullMenu: "عرض القائمة كاملة"
    }
  };

  return {
    categories: categories,
    dishes: dishes,
    heroSlides: heroSlides,
    ui: ui
  };
})();