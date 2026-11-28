/* ==========================================================================
   ROLLA DESSERTS — bilingual menu data
   ========================================================================== */

window.ROLLA_DATA = (function () {
  "use strict";

  var IMG = "assets/images/rolla/";

  var categories = [
    {
      id: "rolls",
      emoji: "🍥",
      name: { en: "Rolls", ar: "رول" },
      tagline: {
        en: "Soft sponge, silky cream, one perfect spiral.",
        ar: "إسفنجية طرية وكريمة حريرية في لفة واحدة مثالية."
      }
    },
    {
      id: "pancakes",
      emoji: "🥞",
      name: { en: "Mini Pancakes", ar: "ميني بان كيك" },
      tagline: {
        en: "Bite-size stacks built for sharing — or not.",
        ar: "قطع صغيرة دافئة للمشاركة — أو لا."
      }
    },
    {
      id: "crepes",
      emoji: "🍫",
      name: { en: "Crepes", ar: "كريب" },
      tagline: {
        en: "Paper-thin folds with generous fillings.",
        ar: "طبقات رقيقة وحشوات سخية."
      }
    },
    {
      id: "waffles",
      emoji: "🧇",
      name: { en: "Waffles", ar: "وافل" },
      tagline: {
        en: "Crisp outside, fluffy inside, always warm.",
        ar: "مقرمش من الخارج، طري من الداخل، ودافئ دائمًا."
      }
    },
    {
      id: "shakes",
      emoji: "🥤",
      name: { en: "Shakes & Drinks", ar: "ميلك شيك ومشروبات" },
      tagline: {
        en: "Thick, cold, and made to order.",
        ar: "كثيف، بارد، ويُحضّر عند الطلب."
      }
    }
  ];

  var dishes = [
    /* ------------------------------- Rolls ------------------------------- */
    {
      id: "lotus-bomb-roll",
      category: "rolls",
      price: 195,
      img: IMG + "rolls-lotus-bomb.jpg",
      img2: IMG + "rolls-kinder-bueno.jpg",
      name: { en: "Lotus Bomb Roll", ar: "لوتس بومب رول" },
      desc: {
        en: "Velvety Lotus cream rolled in soft sponge, finished with crushed Biscoff and a caramel drizzle.",
        ar: "كريمة لوتس ناعمة داخل إسفنجية طرية، مع بسكويت بيزكوف مجروش ورشة كراميل."
      },
      ingredients: {
        en: "Lotus spread · Biscoff crumbs · vanilla sponge · fresh cream",
        ar: "صوص لوتس · بسكويت بيزكوف مجروش · إسفنجية فانيليا · كريمة طازجة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-001"
    },
    {
      id: "kinder-bueno-roll",
      category: "rolls",
      price: 210,
      img: IMG + "rolls-kinder-bueno.jpg",
      img2: IMG + "rolls-nutella-crunch.jpg",
      name: { en: "Kinder Bueno Roll", ar: "كيندر بوينو رول" },
      desc: {
        en: "Hazelnut cream and crunchy Kinder Bueno pieces wrapped in a deep cocoa sponge.",
        ar: "كريمة البندق وقطع كيندر بوينو المقرمشة داخل إسفنجية كاكاو غنية."
      },
      ingredients: {
        en: "Hazelnut cream · Kinder Bueno · cocoa sponge · milk chocolate",
        ar: "كريمة بندق · كيندر بوينو · إسفنجية كاكاو · شوكولاتة بالحليب"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-002"
    },
    {
      id: "pistachio-kunafa-roll",
      category: "rolls",
      price: 225,
      img: IMG + "rolls-pistachio-kunafa.jpg",
      img2: IMG + "rolls-red-velvet.jpg",
      name: { en: "Pistachio Kunafa Roll", ar: "بستاشيو كنافة رول" },
      desc: {
        en: "Roasted pistachio cream and crisp kunafa, kissed with a touch of blossom syrup.",
        ar: "كريمة الفستق المحمص وكنافة مقرمشة، مع لمسة من شراب الزهر."
      },
      ingredients: {
        en: "Pistachio cream · crispy kunafa · blossom syrup · sponge",
        ar: "كريمة فستق · كنافة مقرمشة · شراب زهر · إسفنجية"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-003"
    },
    {
      id: "nutella-crunch-roll",
      category: "rolls",
      price: 185,
      img: IMG + "rolls-nutella-crunch.jpg",
      img2: IMG + "rolls-lotus-bomb.jpg",
      name: { en: "Nutella Crunch Roll", ar: "نوتيلا كرانش رول" },
      desc: {
        en: "Classic Nutella, toasted hazelnuts, and a silky chocolate ganache in every slice.",
        ar: "نوتيلا كلاسيكية وبندق محمص وجاناش شوكولاتة حريري في كل قطعة."
      },
      ingredients: {
        en: "Nutella · toasted hazelnuts · chocolate ganache · sponge",
        ar: "نوتيلا · بندق محمص · جاناش شوكولاتة · إسفنجية"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-004"
    },
    {
      id: "strawberry-cheesecake-roll",
      category: "rolls",
      price: 205,
      img: IMG + "rolls-strawberry-cheesecake.jpg",
      img2: IMG + "rolls-red-velvet.jpg",
      name: { en: "Strawberry Cheesecake Roll", ar: "تشيز كيك فراولة رول" },
      desc: {
        en: "Cream cheese mousse, fresh strawberry compote, and a buttery biscuit crumb.",
        ar: "موس الجبن الكريمي وكومبوت الفراولة الطازجة وبسكويت زبدة."
      },
      ingredients: {
        en: "Cream cheese mousse · strawberry compote · biscuit crumb",
        ar: "موس جبن كريمي · كومبوت فراولة · بسكويت مجروش"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-005"
    },
    {
      id: "red-velvet-roll",
      category: "rolls",
      price: 195,
      img: IMG + "rolls-red-velvet.jpg",
      img2: IMG + "rolls-strawberry-cheesecake.jpg",
      name: { en: "Red Velvet Roll", ar: "ريد فيلفيت رول" },
      desc: {
        en: "Red velvet sponge with tangy cream cheese frosting and white chocolate curls.",
        ar: "إسفنجية ريد فيلفيت مع كريمة الجبن المنعشة وقشور الشوكولاتة البيضاء."
      },
      ingredients: {
        en: "Red velvet sponge · cream cheese frosting · white chocolate",
        ar: "إسفنجية ريد فيلفيت · كريمة جبن · شوكولاتة بيضاء"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "ROLL-006"
    },

    /* ---------------------------- Mini pancakes --------------------------- */
    {
      id: "lotus-mini-pancakes",
      category: "pancakes",
      price: 165,
      img: IMG + "pancakes-lotus.jpg",
      img2: IMG + "pancakes-kinder.jpg",
      name: { en: "Lotus Biscoff Mini Pancakes", ar: "ميني بان كيك لوتس" },
      desc: {
        en: "A warm stack of bite-size pancakes drowned in Lotus sauce and biscuit crumble.",
        ar: "كومة دافئة من البان كيك الصغير غارقة في صوص اللوتس وبسكويت مجروش."
      },
      ingredients: {
        en: "Mini pancakes · Lotus spread · Biscoff crumble · cream",
        ar: "ميني بان كيك · صوص لوتس · بيزكوف مجروش · كريمة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-001"
    },
    {
      id: "kinder-mini-pancakes",
      category: "pancakes",
      price: 175,
      img: IMG + "pancakes-kinder.jpg",
      img2: IMG + "pancakes-nutella.jpg",
      name: { en: "Kinder Bueno Mini Pancakes", ar: "ميني بان كيك كيندر بوينو" },
      desc: {
        en: "Fluffy minis layered with hazelnut cream, Kinder Bueno, and milk chocolate.",
        ar: "قطع صغيرة طرية بطبقات كريمة البندق وكيندر بوينو وشوكولاتة بالحليب."
      },
      ingredients: {
        en: "Mini pancakes · hazelnut cream · Kinder Bueno · chocolate",
        ar: "ميني بان كيك · كريمة بندق · كيندر بوينو · شوكولاتة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-002"
    },
    {
      id: "nutella-mini-pancakes",
      category: "pancakes",
      price: 155,
      img: IMG + "pancakes-nutella.jpg",
      img2: IMG + "pancakes-classic.jpg",
      name: { en: "Nutella Mini Pancakes", ar: "ميني بان كيك نوتيلا" },
      desc: {
        en: "Golden mini pancakes with a generous pour of Nutella and toasted hazelnuts.",
        ar: "بان كيك ذهبي مع نوتيلا سخية وبندق محمص."
      },
      ingredients: {
        en: "Mini pancakes · Nutella · toasted hazelnuts · butter",
        ar: "ميني بان كيك · نوتيلا · بندق محمص · زبدة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-003"
    },
    {
      id: "berry-cheesecake-mini-pancakes",
      category: "pancakes",
      price: 180,
      img: IMG + "pancakes-berry.jpg",
      img2: IMG + "pancakes-pistachio.jpg",
      name: { en: "Berry Cheesecake Mini Pancakes", ar: "ميني بان كيك تشيز كيك بيري" },
      desc: {
        en: "Cheesecake cream, mixed berry compote, and a snowfall of powdered sugar.",
        ar: "كريمة التشيز كيك وكومبوت التوت المشكل ورشة سكر ناعم."
      },
      ingredients: {
        en: "Mini pancakes · cheesecake cream · berry compote · sugar",
        ar: "ميني بان كيك · كريمة تشيز كيك · كومبوت توت · سكر"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-004"
    },
    {
      id: "pistachio-mini-pancakes",
      category: "pancakes",
      price: 190,
      img: IMG + "pancakes-pistachio.jpg",
      img2: IMG + "pancakes-lotus.jpg",
      name: { en: "Pistachio Mini Pancakes", ar: "ميني بان كيك بستاشيو" },
      desc: {
        en: "Pistachio cream, crushed nuts, and a delicate drizzle of honey.",
        ar: "كريمة الفستق وفستق مجروش ورشة عسل خفيفة."
      },
      ingredients: {
        en: "Mini pancakes · pistachio cream · crushed pistachio · honey",
        ar: "ميني بان كيك · كريمة فستق · فستق مجروش · عسل"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-005"
    },
    {
      id: "classic-mini-pancakes",
      category: "pancakes",
      price: 140,
      img: IMG + "pancakes-classic.jpg",
      img2: IMG + "pancakes-nutella.jpg",
      name: { en: "Classic Butter Mini Pancakes", ar: "ميني بان كيك كلاسيك" },
      desc: {
        en: "Warm mini pancakes with whipped butter, maple syrup, and vanilla sugar.",
        ar: "بان كيك دافئ مع زبدة مخفوقة وشراب القيقب وسكر الفانيليا."
      },
      ingredients: {
        en: "Mini pancakes · whipped butter · maple syrup · vanilla sugar",
        ar: "ميني بان كيك · زبدة مخفوقة · شراب قيقب · سكر فانيليا"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "PAN-006"
    },

    /* ------------------------------- Crepes ------------------------------ */
    {
      id: "pistachio-kunafa-crepe",
      category: "crepes",
      price: 215,
      img: IMG + "crepes-pistachio.jpg",
      img2: IMG + "crepes-lotus.jpg",
      name: { en: "Pistachio Kunafa Crepe", ar: "كريب بستاشيو كنافة" },
      desc: {
        en: "A thin crepe folded around pistachio cream and crispy kunafa, finished with syrup.",
        ar: "كريب رقيق محشو بكريمة الفستق والكنافة المقرمشة مع لمسة شراب."
      },
      ingredients: {
        en: "Thin crepe · pistachio cream · crispy kunafa · syrup",
        ar: "كريب رقيق · كريمة فستق · كنافة مقرمشة · شراب"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-001"
    },
    {
      id: "lotus-crepe",
      category: "crepes",
      price: 175,
      img: IMG + "crepes-lotus.jpg",
      img2: IMG + "crepes-kinder.jpg",
      name: { en: "Lotus Crepe", ar: "كريب لوتس" },
      desc: {
        en: "Silky crepe filled with Lotus cream, crushed Biscoff, and a caramel finish.",
        ar: "كريب حريري بكريمة اللوتس وبسكويت بيزكوف وكراميل."
      },
      ingredients: {
        en: "Thin crepe · Lotus cream · Biscoff crumbs · caramel",
        ar: "كريب رقيق · كريمة لوتس · بيزكوف مجروش · كراميل"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-002"
    },
    {
      id: "kinder-crepe",
      category: "crepes",
      price: 190,
      img: IMG + "crepes-kinder.jpg",
      img2: IMG + "crepes-nutella.jpg",
      name: { en: "Kinder Bueno Crepe", ar: "كريب كيندر بوينو" },
      desc: {
        en: "Hazelnut cocoa cream, Kinder Bueno chunks, and a glossy chocolate drizzle.",
        ar: "كريمة البندق والكاكاو وقطع كيندر بوينو مع صوص شوكولاتة لامع."
      },
      ingredients: {
        en: "Thin crepe · hazelnut cocoa cream · Kinder Bueno · chocolate",
        ar: "كريب رقيق · كريمة بندق وكاكاو · كيندر بوينو · شوكولاتة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-003"
    },
    {
      id: "nutella-crepe",
      category: "crepes",
      price: 165,
      img: IMG + "crepes-nutella.jpg",
      img2: IMG + "crepes-banana.jpg",
      name: { en: "Nutella Crepe", ar: "كريب نوتيلا" },
      desc: {
        en: "The classic — a warm crepe, Nutella, banana slices, and toasted hazelnuts.",
        ar: "الكلاسيكي — كريب دافئ ونوتيلا وشرائح موز وبندق محمص."
      },
      ingredients: {
        en: "Thin crepe · Nutella · banana · toasted hazelnuts",
        ar: "كريب رقيق · نوتيلا · موز · بندق محمص"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-004"
    },
    {
      id: "strawberry-crepe",
      category: "crepes",
      price: 180,
      img: IMG + "crepes-strawberry.jpg",
      img2: IMG + "crepes-lotus.jpg",
      name: { en: "Strawberry Crepe", ar: "كريب فراولة" },
      desc: {
        en: "Fresh strawberries, vanilla cream, and strawberry coulis in a soft crepe.",
        ar: "فراولة طازجة وكريمة فانيليا وكوليس فراولة داخل كريب ناعم."
      },
      ingredients: {
        en: "Thin crepe · fresh strawberries · vanilla cream · coulis",
        ar: "كريب رقيق · فراولة طازجة · كريمة فانيليا · كوليس"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-005"
    },
    {
      id: "banana-caramel-crepe",
      category: "crepes",
      price: 170,
      img: IMG + "crepes-banana.jpg",
      img2: IMG + "crepes-strawberry.jpg",
      name: { en: "Banana Caramel Crepe", ar: "كريب موز كراميل" },
      desc: {
        en: "Caramelised banana, salted caramel, and a cloud of whipped cream.",
        ar: "موز مكرمل وكراميل مملح وكريمة مخفوقة."
      },
      ingredients: {
        en: "Thin crepe · caramelised banana · salted caramel · cream",
        ar: "كريب رقيق · موز مكرمل · كراميل مملح · كريمة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "CRP-006"
    },

    /* ------------------------------- Waffles ----------------------------- */
    {
      id: "lotus-waffle",
      category: "waffles",
      price: 185,
      img: IMG + "waffles-lotus.jpg",
      img2: IMG + "waffles-kinder.jpg",
      name: { en: "Lotus Waffle", ar: "وافل لوتس" },
      desc: {
        en: "Crisp Belgian waffle with Lotus spread, biscuit crumble, and vanilla ice cream.",
        ar: "وافل بلجيكي مقرمش مع صوص اللوتس وبسكويت مجروش وآيس كريم فانيليا."
      },
      ingredients: {
        en: "Belgian waffle · Lotus spread · Biscoff crumble · ice cream",
        ar: "وافل بلجيكي · صوص لوتس · بيزكوف مجروش · آيس كريم"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-001"
    },
    {
      id: "kinder-waffle",
      category: "waffles",
      price: 195,
      img: IMG + "waffles-kinder.jpg",
      img2: IMG + "waffles-nutella.jpg",
      name: { en: "Kinder Waffle", ar: "وافل كيندر" },
      desc: {
        en: "A golden waffle loaded with Kinder Bueno, hazelnut cream, and chocolate sauce.",
        ar: "وافل ذهبي محمّل بكيندر بوينو وكريمة البندق وصوص الشوكولاتة."
      },
      ingredients: {
        en: "Belgian waffle · Kinder Bueno · hazelnut cream · chocolate",
        ar: "وافل بلجيكي · كيندر بوينو · كريمة بندق · شوكولاتة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-002"
    },
    {
      id: "nutella-waffle",
      category: "waffles",
      price: 175,
      img: IMG + "waffles-nutella.jpg",
      img2: IMG + "waffles-classic.jpg",
      name: { en: "Nutella Waffle", ar: "وافل نوتيلا" },
      desc: {
        en: "Deep-grid waffle with warm Nutella, toasted hazelnuts, and powdered sugar.",
        ar: "وافل عميق مع نوتيلا دافئة وبندق محمص وسكر ناعم."
      },
      ingredients: {
        en: "Belgian waffle · warm Nutella · hazelnuts · powdered sugar",
        ar: "وافل بلجيكي · نوتيلا دافئة · بندق · سكر ناعم"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-003"
    },
    {
      id: "strawberry-waffle",
      category: "waffles",
      price: 185,
      img: IMG + "waffles-strawberry.jpg",
      img2: IMG + "waffles-berry.jpg",
      name: { en: "Strawberry Waffle", ar: "وافل فراولة" },
      desc: {
        en: "Fresh strawberries, whipped cream, and strawberry drizzle over a warm waffle.",
        ar: "فراولة طازجة وكريمة مخفوقة وصوص فراولة فوق وافل دافئ."
      },
      ingredients: {
        en: "Belgian waffle · strawberries · whipped cream · strawberry sauce",
        ar: "وافل بلجيكي · فراولة · كريمة مخفوقة · صوص فراولة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-004"
    },
    {
      id: "berry-waffle",
      category: "waffles",
      price: 190,
      img: IMG + "waffles-berry.jpg",
      img2: IMG + "waffles-strawberry.jpg",
      name: { en: "Berry Waffle", ar: "وافل بيري" },
      desc: {
        en: "Mixed berries, berry compote, and a dusting of sugar on a crisp waffle.",
        ar: "توت مشكل وكومبوت التوت ورشة سكر على وافل مقرمش."
      },
      ingredients: {
        en: "Belgian waffle · mixed berries · berry compote · sugar",
        ar: "وافل بلجيكي · توت مشكل · كومبوت توت · سكر"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-005"
    },
    {
      id: "classic-waffle",
      category: "waffles",
      price: 150,
      img: IMG + "waffles-classic.jpg",
      img2: IMG + "waffles-lotus.jpg",
      name: { en: "Classic Belgian Waffle", ar: "وافل بلجيكي كلاسيك" },
      desc: {
        en: "A simple, golden Belgian waffle with butter, maple syrup, and vanilla sugar.",
        ar: "وافل بلجيكي ذهبي بسيط مع زبدة وشراب القيقب وسكر الفانيليا."
      },
      ingredients: {
        en: "Belgian waffle · butter · maple syrup · vanilla sugar",
        ar: "وافل بلجيكي · زبدة · شراب قيقب · سكر فانيليا"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "WAF-006"
    },

    /* --------------------------- Shakes & drinks -------------------------- */
    {
      id: "lotus-milkshake",
      category: "shakes",
      price: 120,
      img: IMG + "shakes-lotus.jpg",
      img2: IMG + "shakes-kinder.jpg",
      name: { en: "Lotus Milkshake", ar: "ميلك شيك لوتس" },
      desc: {
        en: "Blended Lotus spread, vanilla ice cream, and milk, topped with whipped cream.",
        ar: "لوتس مخفوق مع آيس كريم فانيليا وحليب، ويُقدّم مع كريمة مخفوقة."
      },
      ingredients: {
        en: "Lotus spread · vanilla ice cream · milk · whipped cream",
        ar: "صوص لوتس · آيس كريم فانيليا · حليب · كريمة مخفوقة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "SHK-001"
    },
    {
      id: "kinder-milkshake",
      category: "shakes",
      price: 130,
      img: IMG + "shakes-kinder.jpg",
      img2: IMG + "shakes-chocolate.jpg",
      name: { en: "Kinder Milkshake", ar: "ميلك شيك كيندر" },
      desc: {
        en: "A hazelnut and chocolate shake with Kinder Bueno, cream, and cocoa dust.",
        ar: "شيك البندق والشوكولاتة مع كيندر بوينو وكريمة ورشة كاكاو."
      },
      ingredients: {
        en: "Kinder Bueno · hazelnut cream · chocolate · cream",
        ar: "كيندر بوينو · كريمة بندق · شوكولاتة · كريمة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "SHK-002"
    },
    {
      id: "chocolate-shake",
      category: "shakes",
      price: 115,
      img: IMG + "shakes-chocolate.jpg",
      img2: IMG + "shakes-vanilla.jpg",
      name: { en: "Chocolate Shake", ar: "ميلك شيك شوكولاتة" },
      desc: {
        en: "Rich dark chocolate, vanilla ice cream, and a swirl of glossy ganache.",
        ar: "شوكولاتة داكنة غنية مع آيس كريم فانيليا ودوامة جاناش لامعة."
      },
      ingredients: {
        en: "Dark chocolate · vanilla ice cream · milk · ganache",
        ar: "شوكولاتة داكنة · آيس كريم فانيليا · حليب · جاناش"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "SHK-003"
    },
    {
      id: "vanilla-shake",
      category: "shakes",
      price: 105,
      img: IMG + "shakes-vanilla.jpg",
      img2: IMG + "shakes-lotus.jpg",
      name: { en: "Vanilla Shake", ar: "ميلك شيك فانيليا" },
      desc: {
        en: "Madagascar vanilla, cold milk, and soft whipped cream.",
        ar: "فانيليا مدغشقر مع حليب بارد وكريمة ناعمة."
      },
      ingredients: {
        en: "Madagascar vanilla · milk · ice cream · whipped cream",
        ar: "فانيليا مدغشقر · حليب · آيس كريم · كريمة مخفوقة"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "SHK-004"
    },
    {
      id: "iced-latte",
      category: "shakes",
      price: 85,
      img: IMG + "drinks-iced-latte.jpg",
      img2: IMG + "drinks-lemonade.jpg",
      name: { en: "Iced Latte", ar: "آيس لاتيه" },
      desc: {
        en: "Double espresso, cold milk, and ice — smooth, strong, and refreshing.",
        ar: "إسبريسو مزدوج وحليب بارد وثلج — ناعم وقوي ومنعش."
      },
      ingredients: {
        en: "Double espresso · cold milk · ice",
        ar: "إسبريسو مزدوج · حليب بارد · ثلج"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "DRK-001"
    },
    {
      id: "fresh-lemonade",
      category: "shakes",
      price: 75,
      img: IMG + "drinks-lemonade.jpg",
      img2: IMG + "drinks-iced-latte.jpg",
      name: { en: "Fresh Lemonade", ar: "ليموناضة طازجة" },
      desc: {
        en: "Hand-squeezed lemon, fresh mint, and crushed ice.",
        ar: "ليمون معصور يدويًا ونعنع طازج وثلج مجروش."
      },
      ingredients: {
        en: "Fresh lemon · mint · crushed ice · sugar",
        ar: "ليمون طازج · نعنع · ثلج مجروش · سكر"
      },
      available: true,
      visible: true,
      featured: false,
      featuredOrder: 0,
      sku: "DRK-002"
    }
  ];

  var heroSlides = [
    {
      dishId: "lotus-bomb-roll",
      tag: { en: "Chef's Special #1", ar: "اختيار الشيف #1" },
      desc: {
        en: "The roll everyone keeps coming back for — Lotus cream, Biscoff crunch, soft vanilla sponge.",
        ar: "الرول الذي يعود إليه الجميع — كريمة لوتس وبيزكوف مقرمش وإسفنجية فانيليا طرية."
      }
    },
    {
      dishId: "pistachio-kunafa-crepe",
      tag: { en: "New on the Menu", ar: "جديد على القائمة" },
      desc: {
        en: "Crisp kunafa meets silky pistachio cream inside a paper-thin crepe.",
        ar: "كنافة مقرمشة تلتقي بكريمة الفستق الحريرية داخل كريب رقيق."
      }
    },
    {
      dishId: "kinder-mini-pancakes",
      tag: { en: "Most Loved", ar: "الأكثر طلبًا" },
      desc: {
        en: "Bite-size, hazelnut-loaded, and gone in minutes. Bring a friend.",
        ar: "قطع صغيرة محمّلة بالبندق وتختفي في دقائق. أحضر صديقًا."
      }
    },
    {
      dishId: "berry-waffle",
      tag: { en: "Weekend Favourite", ar: "المفضل في الويكند" },
      desc: {
        en: "Warm waffles, fresh berries, and zero leftovers.",
        ar: "وافل دافئ وتوت طازج وبلا أي بقايا."
      }
    }
  ];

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
      twoPhotos: "2 Photos",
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
      photo1: "Photo 1",
      photo2: "Photo 2",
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
      twoPhotos: "صورتان",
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
      photo1: "صورة 1",
      photo2: "صورة 2",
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