/**
 * ROLLA DESSERTS — small bilingual runtime for the account, auth and owner pages.
 *
 * The approved storefront keeps separate EN/AR documents. These utility pages
 * share one document and switch language with ?lang=ar / ?lang=en so that the
 * number of files stays manageable.
 */

import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  persistLocale,
  readStoredLocale,
  resolveLocale,
} from '../core/locale.js';

const DICT = {
  en: {
    meta: {
      signIn: { title: 'Sign In — ROLLA DESSERTS', description: 'Sign in to your Rolla Desserts account.' },
      signUp: { title: 'Create Account — ROLLA DESSERTS', description: 'Create a Rolla Desserts account with a username and password.' },
      account: { title: 'My Account — ROLLA DESSERTS', description: 'Manage your account details and orders.' },
      cart: { title: 'Your Cart — ROLLA DESSERTS', description: 'Review your items and place your order.' },
      owner: { title: 'Owner Dashboard — ROLLA DESSERTS', description: 'Manage orders, products and the published website.' },
    },
    common: {
      home: 'Home',
      backHome: 'Back to home',
      menu: 'Menu',
      cart: 'Cart',
      account: 'Account',
      orders: 'Orders',
      signIn: 'Sign In',
      signUp: 'Create Account',
      signOut: 'Sign Out',
      save: 'Save changes',
      saving: 'Saving…',
      cancel: 'Cancel',
      close: 'Close',
      availableNow: 'Available Now',
      noResults: 'No results found.',
      noAvailableProducts: 'No products are available right now.',
      menuEmptyTitle: 'No products available right now.',
      menuEmptyText: "We're preparing something sweet. Please check back soon.",
      menuNoResults: 'No results for "{query}"',
      clearSearch: 'Clear search',
      loading: 'Loading…',
      language: 'العربية',
      dashboard: 'Dashboard',
      ownerDashboard: 'Owner Dashboard',
      viewSite: 'View site',
      required: 'Required',
      error: 'Something went wrong. Please try again.',
      network: 'Network error. Check your connection and try again.',
      permission: 'This action is not allowed by the database rules.',
      notConfigured: 'Firebase is not available right now.',
    },
    auth: {
      signInTitle: 'Welcome back',
      signInSub: 'Sign in with your username to see your orders and saved details.',
      signUpTitle: 'Create your account',
      signUpSub: 'Use a username and password — no email address required.',
      username: 'Username',
      usernameHint: '3–24 characters: letters, numbers, dot, dash or underscore.',
      password: 'Password',
      confirmPassword: 'Confirm password',
      fullName: 'Full name',
      phone: 'Phone number',
      phoneHint: 'We use this number to confirm your orders.',
      signInButton: 'Sign In',
      createButton: 'Create Account',
      noAccount: 'New to Rolla?',
      createAccount: 'Create an account',
      alreadyAccount: 'Already have an account?',
      signInLink: 'Sign in',
      forgotPassword: 'Forgot your password?',
      invalidUsername: 'Use 3–24 characters: letters, numbers, dot, dash or underscore.',
      invalidPassword: 'Password must be at least 6 characters.',
      passwordMismatch: 'The passwords do not match.',
      usernameTaken: 'This username is already taken. Try another one.',
      invalidCredentials: 'Incorrect username or password.',
      weakPassword: 'Please choose a stronger password.',
      tooMany: 'Too many attempts. Please try again later.',
      genericError: 'We could not complete that request. Please try again.',
      signedOut: 'You have been signed out.',
      accountCreated: 'Your account is ready.',
      profileWarning: 'Your sign-in worked, but your profile could not be saved. Please contact us.',
      next: 'Continue',
    },
    account: {
      title: 'My Account',
      sub: 'Your details and the orders placed with this account.',
      profileTitle: 'Account details',
      profileSub: 'Keep your delivery information up to date.',
      username: 'Username',
      ordersTitle: 'Your orders',
      ordersSub: 'Only orders placed while signed in appear here.',
      noOrders: 'No orders yet',
      noOrdersText: 'When you place an order while signed in, it will appear here with its status.',
      browseMenu: 'Browse the menu',
      orderRef: 'Reference',
      orderDate: 'Date',
      orderTotal: 'Total',
      orderStatus: 'Status',
      orderItems: 'Items',
      profileSaved: 'Your details were saved.',
      profileMissing: 'We could not find your saved profile. Please complete the form below.',
      loadingOrders: 'Loading your orders…',
      loadError: 'We could not load your orders right now.',
      ownerLink: 'Open owner dashboard',
      statusPending: 'Pending',
      statusConfirmed: 'Confirmed',
      statusPreparing: 'Preparing',
      statusOutForDelivery: 'Out for delivery',
      statusCompleted: 'Completed',
      statusCancelled: 'Cancelled',
      signOutConfirm: 'Sign out of your account?',
    },
    forgot: {
      title: 'Password recovery',
      sub: 'Accounts use a username, not an email address.',
      body: 'To protect customer accounts, password recovery is handled directly by our team. Contact us with your username and we will verify your identity before helping you reset it.',
      manager: 'Call the manager',
      whatsapp: 'Message us on WhatsApp',
      note: 'We will never ask for your password by phone or message.',
    },
    owner: {
      title: 'Owner Dashboard',
      sub: 'Orders, products and the published website.',
      checking: 'Checking owner access…',
      notAuthorized: 'Owner access only',
      notAuthorizedText: 'This account is signed in but is not assigned an owner role. Ask an existing owner to add your account in Firebase.',
      accessError: 'We could not verify owner access. Check the Firestore rules and your connection.',
      overview: 'Overview',
      products: 'Products',
      orders: 'Orders',
      websiteEditor: 'Website Editor',
      totalOrders: 'Total orders',
      pending: 'Pending',
      confirmed: 'Confirmed',
      completed: 'Completed',
      recentOrders: 'Recent orders',
      noOrders: 'No orders yet.',
      noOrdersText: 'New orders will appear here as soon as customers submit them.',
      customer: 'Customer',
      phone: 'Phone',
      address: 'Address',
      items: 'Items',
      total: 'Total',
      status: 'Status',
      updateStatus: 'Update status',
      statusUpdated: 'Order status updated.',
      statusError: 'Could not update the order status.',
      loadError: 'Could not load the dashboard data.',
      productManager: 'Product manager',
      productManagerSub: 'Edit the catalogue that is published on the storefront.',
      addProduct: 'Add product',
      editProduct: 'Edit',
      deleteProduct: 'Delete',
      toggleVisible: 'Visible',
      toggleAvailable: 'Available',
      openEditor: 'Open visual editor',
      editorTitle: 'Website editor',
      editorSub: 'Edit content and products, save a draft, then publish when ready.',
      contentTab: 'Homepage',
      menuTab: 'Menu & products',
      footerTab: 'Footer',
      featuredTab: 'Featured Products',
      cartTab: 'Cart & order labels',
      saveDraft: 'Save draft',
      publishSite: 'Publish',
      cancel: 'Cancel',
      draftSaved: 'Draft saved. Public visitors still see the published version.',
      published: 'Published. Public visitors will see these changes.',
      saveError: 'Could not save the draft.',
      publishError: 'Could not publish the changes.',
      loadErrorEditor: 'Could not load the website content.',
      imageUrl: 'Image URL',
      image2Url: 'Second image URL',
      imageNote: 'Paste a hosted image URL. Uploading files requires Firebase Storage, which is not configured in this project yet.',
      uploadUnavailable: 'Upload is not available until Firebase Storage is configured. Choose a file to preview it locally only.',
      visible: 'Visible on the site',
      available: 'Available to order',
      category: 'Category',
      price: 'Price (EGP)',
      nameEn: 'Name (English)',
      nameAr: 'Name (Arabic)',
      descEn: 'Description (English)',
      descAr: 'Description (Arabic)',
      ingredientsEn: 'Ingredients (English)',
      ingredientsAr: 'Ingredients (Arabic)',
      addCategory: 'Add category',
      deleteCategory: 'Delete category',
      categoryInUse: 'Remove or move the dishes in this category first.',
      selectDish: 'Select a dish',
      newDish: 'New dish',
      deleteDish: 'Delete dish',
      confirmDelete: 'Delete this item? This changes the draft only until you publish.',
      emoji: 'Emoji',
      taglineEn: 'Tagline (English)',
      taglineAr: 'Tagline (Arabic)',
      featuredTitle: 'Featured Products',
      featuredSub: 'Select and reorder products that appear on the homepage featured section.',
      addFeatured: 'Add featured product',
      currentFeatured: 'Currently featured',
      featuredHint: 'Drag items to reorder. The first items appear first on the homepage.',
      removeFeatured: 'Remove from featured',
      remove: 'Remove',
      draftNotice: 'You are editing a draft. Nothing changes on the public site until you press Publish.',
      publishedNotice: 'This is the published version. Saving creates a draft; publishing replaces the public version.',
      noDraft: 'No draft found. Starting from the published version.',
      rulesNote: 'If saving fails, the Firestore rules for storeSettings/site and siteDraft still need to be deployed.',
      storageNote: 'Image upload needs Firebase Storage configuration. URL-based images work now.',
      savedBy: 'Last saved',
      publishedBy: 'Published',
      signOut: 'Sign out',
      viewPublicSite: 'View public site',
      closeEditor: 'Close editor',
      selectTab: 'Editor section',
      discard: 'Discard unsaved changes?',
    },
    cart: {
      eyebrow: 'Your order',
      title: 'Your Cart',
      emptyTitle: 'Your cart is empty',
      emptyText: 'Add a dessert from the menu and it will appear here.',
      emptyCta: 'Explore the menu',
      continue: 'Continue to details',
      detailsTitle: 'Delivery details',
      itemsTitle: 'Items in your order',
      reviewTitle: 'Order summary',
      name: 'Full name',
      phone: 'Phone number',
      address: 'Delivery address',
      useCurrentLocation: 'Use my current location',
      locationLoading: 'Getting location…',
      locationSaved: 'Location saved',
      removeLocation: 'Remove',
      locationDenied: 'Location permission was denied. You can still place your order without it.',
      locationTimeout: 'Getting your location took too long. You can retry or continue without it.',
      locationUnavailable: 'Your location is unavailable right now. You can continue without it.',
      locationUnsupported: 'Location is not supported by this browser. You can still place your order.',
      locationError: 'We could not get your location. You can still place your order.',
      landmark: 'Building / floor / landmark',
      notes: 'Order notes',
      placeOrder: 'Place Order',
      confirmLabel: 'I confirm the items, quantities and delivery details above are correct.',
      back: 'Back to cart',
      close: 'Close cart',
      successTitle: 'Order received',
      successText: 'We received your order and will contact you to confirm delivery timing and payment.',
      orderRef: 'Your order reference',
      whatsapp: 'Order via WhatsApp instead',
      paymentNote: 'No online payment is taken on this site. Our team confirms payment with you directly.',
      signInNote: 'Sign in before ordering to keep this order in your account.',
      viewOrders: 'View my orders',
      createAccount: 'Create an account to track orders',
      subtotal: 'Subtotal',
      discount: 'Discount',
      storeClosed: 'We are not accepting orders right now. Please check back soon.',
      minimumOrder: 'The minimum order is {amount}. Add more items to continue.',
      deliveryAreas: 'Delivery areas',
      total: 'Total',
      remove: 'Remove',
      qty: 'Quantity',
      loading: 'Placing your order…',
      error: 'We could not submit your order. Please try again or use WhatsApp.',
      required: 'Please complete the required fields.',
      confirmRequired: 'Please confirm the order before placing it.',
      added: 'added to your cart',
      removed: 'removed from your cart',
      item: 'item',
      items: 'items',
      deliveryNote: 'Delivery timing and any delivery fee are confirmed by our team after you order.',
      orderError: 'The order was not submitted. Your cart is still here.',
      whatsappIntro: 'Hello ROLLA DESSERTS, I would like to order:',
      whatsappTotal: 'Total',
      whatsappName: 'Name',
      whatsappPhone: 'Phone',
      whatsappAddress: 'Address',
      whatsappLandmark: 'Landmark',
      whatsappNotes: 'Notes',
      signInPrompt: 'Sign in to track this order',
      guestNote: 'You can order as a guest. Sign in if you want the order saved to your account.',
    },
  },
  ar: {
    meta: {
      signIn: { title: 'تسجيل الدخول — رولا ديزرتس', description: 'سجّل الدخول إلى حسابك في رولا ديزرتس.' },
      signUp: { title: 'إنشاء حساب — رولا ديزرتس', description: 'أنشئ حسابًا في رولا ديزرتس باسم مستخدم وكلمة مرور.' },
      account: { title: 'حسابي — رولا ديزرتس', description: 'إدارة بيانات حسابك وطلباتك.' },
      cart: { title: 'سلتك — رولا ديزرتس', description: 'راجع أصنافك وأرسل طلبك.' },
      owner: { title: 'لوحة المالك — رولا ديزرتس', description: 'إدارة الطلبات والمنتجات والموقع المنشور.' },
    },
    common: {
      home: 'الرئيسية',
      backHome: 'العودة للرئيسية',
      menu: 'القائمة',
      cart: 'السلة',
      account: 'حسابي',
      orders: 'طلباتي',
      signIn: 'تسجيل الدخول',
      signUp: 'إنشاء حساب',
      signOut: 'تسجيل الخروج',
      save: 'حفظ التغييرات',
      saving: 'جارٍ الحفظ…',
      cancel: 'إلغاء',
      close: 'إغلاق',
      availableNow: 'متاح الآن',
      noResults: 'لا توجد نتائج.',
      noAvailableProducts: 'لا توجد منتجات متاحة الآن.',
      menuEmptyTitle: 'لا توجد منتجات متاحة الآن.',
      menuEmptyText: 'نعمل على إضافة أصناف جديدة إلى القائمة. يرجى العودة قريباً.',
      menuNoResults: 'مفيش نتايج لـ «{query}»',
      clearSearch: 'امسح البحث',
      loading: 'جارٍ التحميل…',
      language: 'English',
      dashboard: 'لوحة الإدارة',
      ownerDashboard: 'لوحة المالك',
      viewSite: 'عرض الموقع',
      required: 'مطلوب',
      error: 'حدث خطأ. يرجى المحاولة مرة أخرى.',
      network: 'فشل الاتصال بالشبكة. تحقق من اتصالك وحاول مرة أخرى.',
      permission: 'قواعد قاعدة البيانات لا تسمح بهذا الإجراء.',
      notConfigured: 'Firebase غير متاح حاليًا.',
    },
    auth: {
      signInTitle: 'أهلًا بعودتك',
      signInSub: 'سجّل الدخول باسم المستخدم لعرض طلباتك وبياناتك المحفوظة.',
      signUpTitle: 'أنشئ حسابك',
      signUpSub: 'استخدم اسم مستخدم وكلمة مرور — بدون بريد إلكتروني.',
      username: 'اسم المستخدم',
      usernameHint: 'من ٣ إلى ٢٤ حرفًا: حروف أو أرقام أو نقطة أو شرطة أو شرطة سفلية.',
      password: 'كلمة المرور',
      confirmPassword: 'تأكيد كلمة المرور',
      fullName: 'الاسم الكامل',
      phone: 'رقم الهاتف',
      phoneHint: 'نستخدم هذا الرقم لتأكيد طلباتك.',
      signInButton: 'تسجيل الدخول',
      createButton: 'إنشاء الحساب',
      noAccount: 'جديد في رولا؟',
      createAccount: 'أنشئ حسابًا',
      alreadyAccount: 'لديك حساب بالفعل؟',
      signInLink: 'تسجيل الدخول',
      forgotPassword: 'نسيت كلمة المرور؟',
      invalidUsername: 'استخدم من ٣ إلى ٢٤ حرفًا: حروف أو أرقام أو نقطة أو شرطة أو شرطة سفلية.',
      invalidPassword: 'كلمة المرور يجب أن تكون ٦ أحرف على الأقل.',
      passwordMismatch: 'كلمتا المرور غير متطابقتين.',
      usernameTaken: 'اسم المستخدم هذا مستخدم بالفعل. جرّب اسمًا آخر.',
      invalidCredentials: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
      weakPassword: 'اختر كلمة مرور أقوى.',
      tooMany: 'محاولات كثيرة. يرجى المحاولة لاحقًا.',
      genericError: 'لم نتمكن من إكمال الطلب. يرجى المحاولة مرة أخرى.',
      signedOut: 'تم تسجيل الخروج.',
      accountCreated: 'حسابك جاهز.',
      profileWarning: 'تم تسجيل الدخول، لكن تعذّر حفظ ملفك الشخصي. يرجى التواصل معنا.',
      next: 'متابعة',
    },
    account: {
      title: 'حسابي',
      sub: 'بياناتك والطلبات التي تمت بهذا الحساب.',
      profileTitle: 'بيانات الحساب',
      profileSub: 'حافظ على تحديث بيانات التوصيل.',
      username: 'اسم المستخدم',
      ordersTitle: 'طلباتك',
      ordersSub: 'تظهر هنا الطلبات التي تمت أثناء تسجيل الدخول فقط.',
      noOrders: 'لا توجد طلبات بعد',
      noOrdersText: 'عند إتمام طلب أثناء تسجيل الدخول سيظهر هنا مع حالته.',
      browseMenu: 'استكشف القائمة',
      orderRef: 'المرجع',
      orderDate: 'التاريخ',
      orderTotal: 'الإجمالي',
      orderStatus: 'الحالة',
      orderItems: 'الأصناف',
      profileSaved: 'تم حفظ بياناتك.',
      profileMissing: 'لم نجد ملفك المحفوظ. يرجى إكمال النموذج أدناه.',
      loadingOrders: 'جارٍ تحميل طلباتك…',
      loadError: 'تعذّر تحميل طلباتك حاليًا.',
      ownerLink: 'فتح لوحة المالك',
      statusPending: 'قيد الانتظار',
      statusConfirmed: 'مؤكد',
      statusPreparing: 'قيد التحضير',
      statusOutForDelivery: 'في الطريق',
      statusCompleted: 'مكتمل',
      statusCancelled: 'ملغي',
      signOutConfirm: 'هل تريد تسجيل الخروج؟',
    },
    forgot: {
      title: 'استعادة كلمة المرور',
      sub: 'الحسابات تستخدم اسم مستخدم وليس بريدًا إلكترونيًا.',
      body: 'لحماية حسابات العملاء، تتم استعادة كلمة المرور من خلال فريقنا مباشرة. تواصل معنا باسم المستخدم وسنتحقق من هويتك قبل مساعدتك في إعادة التعيين.',
      manager: 'اتصل بالمدير',
      whatsapp: 'راسلنا على واتساب',
      note: 'لن نطلب منك كلمة المرور عبر الهاتف أو الرسائل.',
    },
    owner: {
      title: 'لوحة المالك',
      sub: 'الطلبات والمنتجات والموقع المنشور.',
      checking: 'جارٍ التحقق من صلاحية المالك…',
      notAuthorized: 'للمالك فقط',
      notAuthorizedText: 'هذا الحساب مسجّل لكنه لا يملك صلاحية مالك. اطلب من مالك حالي إضافة حسابك في Firebase.',
      accessError: 'تعذّر التحقق من صلاحية المالك. تحقق من قواعد Firestore والاتصال.',
      overview: 'نظرة عامة',
      products: 'المنتجات',
      orders: 'الطلبات',
      websiteEditor: 'محرر الموقع',
      totalOrders: 'إجمالي الطلبات',
      pending: 'قيد الانتظار',
      confirmed: 'مؤكد',
      completed: 'مكتمل',
      recentOrders: 'أحدث الطلبات',
      noOrders: 'لا توجد طلبات بعد.',
      noOrdersText: 'ستظهر الطلبات الجديدة هنا بمجرد إرسالها.',
      customer: 'العميل',
      phone: 'الهاتف',
      address: 'العنوان',
      items: 'الأصناف',
      total: 'الإجمالي',
      status: 'الحالة',
      updateStatus: 'تحديث الحالة',
      statusUpdated: 'تم تحديث حالة الطلب.',
      statusError: 'تعذّر تحديث حالة الطلب.',
      loadError: 'تعذّر تحميل بيانات اللوحة.',
      productManager: 'إدارة المنتجات',
      productManagerSub: 'عدّل الكتالوج المنشور على الموقع.',
      addProduct: 'إضافة منتج',
      editProduct: 'تعديل',
      deleteProduct: 'حذف',
      toggleVisible: 'ظاهر',
      toggleAvailable: 'متاح',
      openEditor: 'فتح المحرر البصري',
      editorTitle: 'محرر الموقع',
      editorSub: 'عدّل المحتوى والمنتجات، احفظ مسودة، ثم انشر عندما تكون جاهزًا.',
      contentTab: 'الصفحة الرئيسية',
      menuTab: 'القائمة والمنتجات',
      footerTab: 'التذييل',
      cartTab: 'نصوص السلة والطلب',
      featuredTab: 'المميزات',
      saveDraft: 'حفظ المسودة',
      publishSite: 'نشر',
      cancel: 'إلغاء',
      draftSaved: 'تم حفظ المسودة. الزوار يرون النسخة المنشورة فقط.',
      published: 'تم النشر. سيرى الزوار هذه التغييرات.',
      saveError: 'تعذّر حفظ المسودة.',
      publishError: 'تعذّر نشر التغييرات.',
      loadErrorEditor: 'تعذّر تحميل محتوى الموقع.',
      imageUrl: 'رابط الصورة',
      image2Url: 'رابط الصورة الثانية',
      imageNote: 'الصق رابط صورة مستضافة. رفع الملفات يحتاج Firebase Storage غير المُهيّأ في المشروع بعد.',
      uploadUnavailable: 'الرفع غير متاح حتى يتم تهيئة Firebase Storage. اختر ملفًا لمعاينته محليًا فقط.',
      visible: 'ظاهر على الموقع',
      available: 'متاح للطلب',
      category: 'الفئة',
      price: 'السعر (ج.م)',
      nameEn: 'الاسم (إنجليزي)',
      nameAr: 'الاسم (عربي)',
      descEn: 'الوصف (إنجليزي)',
      descAr: 'الوصف (عربي)',
      ingredientsEn: 'المكونات (إنجليزي)',
      ingredientsAr: 'المكونات (عربي)',
      addCategory: 'إضافة فئة',
      deleteCategory: 'حذف الفئة',
      categoryInUse: 'انقل أو احذف أصناف هذه الفئة أولًا.',
      selectDish: 'اختر صنفًا',
      newDish: 'صنف جديد',
      deleteDish: 'حذف الصنف',
      confirmDelete: 'حذف هذا العنصر؟ التغيير في المسودة فقط حتى تنشر.',
      emoji: 'الرمز',
      taglineEn: 'الوصف المختصر (إنجليزي)',
      taglineAr: 'الوصف المختصر (عربي)',
      featuredTitle: 'المميزات',
      featuredSub: 'اختر ورتب المنتجات التي تظهر في قسم المميزات بالصفحة الرئيسية.',
      addFeatured: 'إضافة للمميزات',
      currentFeatured: 'المميزات الحالية',
      featuredHint: 'اسحب العناصر لترتيبها. العناصر الأولى تظهر أولاً في الصفحة الرئيسية.',
      removeFeatured: 'إزالة من المميزات',
      remove: 'إزالة',
      draftNotice: 'أنت تعدّل مسودة. لا يتغير الموقع العام حتى تضغط نشر.',
      publishedNotice: 'هذه هي النسخة المنشورة. الحفظ ينشئ مسودة، والنشر يستبدل النسخة العامة.',
      noDraft: 'لا توجد مسودة. سنبدأ من النسخة المنشورة.',
      rulesNote: 'إذا فشل الحفظ، يجب نشر قواعد Firestore لـ storeSettings/site و siteDraft.',
      storageNote: 'رفع الصور يحتاج تهيئة Firebase Storage. روابط الصور تعمل الآن.',
      savedBy: 'آخر حفظ',
      publishedBy: 'نُشر',
      signOut: 'تسجيل الخروج',
      viewPublicSite: 'عرض الموقع العام',
      closeEditor: 'إغلاق المحرر',
      selectTab: 'قسم المحرر',
      discard: 'تجاهل التغييرات غير المحفوظة؟',
    },
    cart: {
      eyebrow: 'طلبك',
      title: 'سلتك',
      emptyTitle: 'سلتك فارغة',
      emptyText: 'أضف حلوى من القائمة وستظهر هنا.',
      emptyCta: 'استكشف القائمة',
      continue: 'متابعة إلى البيانات',
      detailsTitle: 'بيانات التوصيل',
      itemsTitle: 'أصناف طلبك',
      reviewTitle: 'ملخص الطلب',
      name: 'الاسم الكامل',
      phone: 'رقم الهاتف',
      address: 'عنوان التوصيل',
      useCurrentLocation: 'استخدم موقعي الحالي',
      locationLoading: 'جارٍ تحديد الموقع…',
      locationSaved: 'تم حفظ الموقع',
      removeLocation: 'إزالة',
      locationDenied: 'تم رفض إذن الموقع. لا يزال بإمكانك إرسال الطلب بدونه.',
      locationTimeout: 'استغرق تحديد الموقع وقتًا طويلًا. أعد المحاولة أو تابع بدونه.',
      locationUnavailable: 'الموقع غير متاح حاليًا. يمكنك متابعة الطلب بدونه.',
      locationUnsupported: 'هذا المتصفح لا يدعم تحديد الموقع. يمكنك إرسال الطلب بدونه.',
      locationError: 'تعذّر تحديد موقعك. لا يزال بإمكانك إرسال الطلب.',
      landmark: 'المبنى / الدور / علامة مميزة',
      notes: 'ملاحظات الطلب',
      placeOrder: 'إرسال الطلب',
      confirmLabel: 'أؤكد أن الأصناف والكميات وبيانات التوصيل أعلاه صحيحة.',
      back: 'العودة للسلة',
      close: 'إغلاق السلة',
      successTitle: 'تم استلام الطلب',
      successText: 'استلمنا طلبك وسنتواصل معك لتأكيد موعد التوصيل والدفع.',
      orderRef: 'مرجع طلبك',
      whatsapp: 'اطلب عبر واتساب بدلًا من ذلك',
      paymentNote: 'لا يوجد دفع إلكتروني على هذا الموقع. فريقنا يؤكد الدفع معك مباشرة.',
      signInNote: 'سجّل الدخول قبل الطلب لحفظ الطلب في حسابك.',
      viewOrders: 'عرض طلباتي',
      createAccount: 'أنشئ حسابًا لمتابعة الطلبات',
      subtotal: 'المجموع الفرعي',
      discount: 'الخصم',
      storeClosed: 'لا نستقبل الطلبات حاليًا. يرجى العودة قريبًا.',
      minimumOrder: 'الحد الأدنى للطلب هو {amount}. أضف المزيد من المنتجات للمتابعة.',
      deliveryAreas: 'مناطق التوصيل',
      total: 'الإجمالي',
      remove: 'إزالة',
      qty: 'الكمية',
      loading: 'جارٍ إرسال طلبك…',
      error: 'تعذّر إرسال طلبك. حاول مرة أخرى أو استخدم واتساب.',
      required: 'يرجى إكمال الحقول المطلوبة.',
      confirmRequired: 'يرجى تأكيد الطلب قبل إرساله.',
      added: 'أُضيف إلى سلتك',
      removed: 'أُزيل من سلتك',
      item: 'صنف',
      items: 'أصناف',
      deliveryNote: 'موعد التوصيل وأي رسوم توصيل يؤكدها فريقنا بعد الطلب.',
      orderError: 'لم يتم إرسال الطلب. سلتك ما زالت محفوظة.',
      whatsappIntro: 'مرحبًا رولا ديزرتس، أريد أن أطلب:',
      whatsappTotal: 'الإجمالي',
      whatsappName: 'الاسم',
      whatsappPhone: 'الهاتف',
      whatsappAddress: 'العنوان',
      whatsappLandmark: 'علامة مميزة',
      whatsappNotes: 'ملاحظات',
      signInPrompt: 'سجّل الدخول لمتابعة هذا الطلب',
      guestNote: 'يمكنك الطلب كزائر. سجّل الدخول إذا أردت حفظ الطلب في حسابك.',
    },
  },
};

export function getLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const query = params.get('lang');
    if (isSupportedLocale(query)) {
      persistLocale(query);
      return query;
    }
  } catch {
    /* storage unavailable */
  }
  return resolveLocale(readStoredLocale());
}

export function setLang(lang) {
  const next = isSupportedLocale(lang) ? lang : DEFAULT_LOCALE;
  persistLocale(next);
  return next;
}

export function getDict(lang = getLang()) {
  return DICT[lang] || DICT.en;
}

function lookup(dict, key) {
  return key
    .split('.')
    .reduce((value, part) => (value && typeof value === 'object' ? value[part] : undefined), dict);
}

export function t(key, lang = getLang()) {
  const value = lookup(getDict(lang), key);
  if (typeof value === 'string') return value;
  const fallback = lookup(DICT.en, key);
  return typeof fallback === 'string' ? fallback : key;
}

export function applyI18n(root = document) {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n, lang);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder, lang));
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria, lang));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(el.dataset.i18nTitle, lang));
  });
  root.querySelectorAll('meta[data-i18n-content]').forEach((el) => {
    el.setAttribute('content', t(el.dataset.i18nContent, lang));
  });
  root.querySelectorAll('[data-lang-label]').forEach((el) => {
    el.textContent = lang === 'ar' ? 'English' : 'العربية';
  });
  root.querySelectorAll('[data-lang-link]').forEach((el) => {
    const url = new URL(el.getAttribute('href') || window.location.href, window.location.href);
    url.searchParams.set('lang', lang === 'ar' ? 'en' : 'ar');
    el.setAttribute('href', url.pathname.split('/').pop() + url.search + url.hash);
  });
  return lang;
}

export function initI18n() {
  const lang = applyI18n();
  document.querySelectorAll('[data-lang-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = setLang(lang === 'ar' ? 'en' : 'ar');
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.location.href = url.toString();
    });
  });
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('a[hreflang]');
    const locale = link?.getAttribute('hreflang');
    if (isSupportedLocale(locale)) setLang(locale);
  });
  return lang;
}

export function langQuery() {
  return '?lang=' + getLang();
}

export function safeNext(defaultPath = 'account.html') {
  try {
    const next = new URLSearchParams(window.location.search).get('next');
    if (!next) return defaultPath;
    const url = new URL(next, window.location.href);
    if (url.origin !== window.location.origin) return defaultPath;
    return url.pathname.split('/').pop() + url.search + url.hash;
  } catch {
    return defaultPath;
  }
}
