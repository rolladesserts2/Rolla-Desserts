/**
 * ROLLA DESSERTS — the custom cake designer's rules.
 *
 * Pure data and text: the choices, and how a chosen cake is written down for
 * the shop. The cake goes through the normal cart and order path as one line
 * whose name carries the whole design, and it is priced by the shop, so its
 * price stays zero rather than being invented here.
 */

export const CAKE_SHAPES = Object.freeze(['round', 'square', 'heart']);

export const CAKE_FROSTINGS = Object.freeze([
  { id: 'cream', hex: '#f6e7d3', light: '#fff7ec' },
  { id: 'pink', hex: '#f7b8c8', light: '#ffd9e3' },
  { id: 'chocolate', hex: '#6b4226', light: '#8a5a35' },
  { id: 'pistachio', hex: '#bfd39b', light: '#d9e8bd' },
  { id: 'blue', hex: '#b6d3ea', light: '#d8e9f6' },
  { id: 'red', hex: '#d94a4a', light: '#f07a7a' },
]);

export const CAKE_FILLINGS = Object.freeze(['strawberry', 'chocolate', 'vanilla', 'pistachio', 'lotus']);

export const CAKE_TOPPINGS = Object.freeze(['strawberry', 'chocolate', 'sprinkles', 'flowers']);

export const CAKE_LIMITS = Object.freeze({ maxNameLength: 24, maxToppings: 2 });

const LABELS = {
  ar: {
    shapes: { round: 'دائري', square: 'مربع', heart: 'قلب' },
    frostings: { cream: 'كريمة', pink: 'وردي', chocolate: 'شوكولاتة', pistachio: 'فستق', blue: 'سماوي', red: 'أحمر' },
    fillings: { strawberry: 'فراولة', chocolate: 'شوكولاتة', vanilla: 'فانيليا', pistachio: 'فستق', lotus: 'لوتس' },
    toppings: { strawberry: 'فراولة', chocolate: 'شوكولاتة', sprinkles: 'سبرينكلز', flowers: 'ورد' },
    shape: 'الشكل',
    frosting: 'لون الكريمة',
    filling: 'الحشو',
    toppingsTitle: 'التوبينج',
    name: 'الاسم على الكيكة',
    none: 'بدون',
    priceNote: 'السعر يتأكد من المحل',
    linePrefix: 'كيكة مخصصة',
  },
  en: {
    shapes: { round: 'Round', square: 'Square', heart: 'Heart' },
    frostings: { cream: 'Cream', pink: 'Pink', chocolate: 'Chocolate', pistachio: 'Pistachio', blue: 'Sky blue', red: 'Red' },
    fillings: { strawberry: 'Strawberry', chocolate: 'Chocolate', vanilla: 'Vanilla', pistachio: 'Pistachio', lotus: 'Lotus' },
    toppings: { strawberry: 'Strawberries', chocolate: 'Chocolate', sprinkles: 'Sprinkles', flowers: 'Flowers' },
    shape: 'Shape',
    frosting: 'Frosting colour',
    filling: 'Filling',
    toppingsTitle: 'Toppings',
    name: 'Name on the cake',
    none: 'None',
    priceNote: 'Price confirmed by the shop',
    linePrefix: 'Custom cake',
  },
};

function text(value) {
  return String(value == null ? '' : value).trim();
}

export function cakeLabels(lang = 'ar') {
  return LABELS[lang === 'ar' ? 'ar' : 'en'];
}

export function frostingOf(id) {
  return CAKE_FROSTINGS.find((entry) => entry.id === id) || CAKE_FROSTINGS[0];
}

export function normalizeCake(config = {}) {
  const shape = CAKE_SHAPES.includes(config.shape) ? config.shape : 'round';
  const frosting = CAKE_FROSTINGS.some((entry) => entry.id === config.frosting) ? config.frosting : 'cream';
  const filling = CAKE_FILLINGS.includes(config.filling) ? config.filling : 'strawberry';
  const toppings = (Array.isArray(config.toppings) ? config.toppings : [])
    .filter((id) => CAKE_TOPPINGS.includes(id))
    .slice(0, CAKE_LIMITS.maxToppings);
  return {
    shape,
    frosting,
    filling,
    toppings,
    name: text(config.name).slice(0, CAKE_LIMITS.maxNameLength),
  };
}

/** The design in words, one line per choice. */
export function cakeSpecLines(config = {}, lang = 'ar') {
  const cake = normalizeCake(config);
  const labels = cakeLabels(lang);
  return [
    `${labels.shape}: ${labels.shapes[cake.shape]}`,
    `${labels.frosting}: ${labels.frostings[cake.frosting]}`,
    `${labels.filling}: ${labels.fillings[cake.filling]}`,
    `${labels.toppingsTitle}: ${
      cake.toppings.length ? cake.toppings.map((id) => labels.toppings[id]).join(' + ') : labels.none
    }`,
    `${labels.name}: ${cake.name || labels.none}`,
  ];
}

export function cakeLineName(config = {}, lang = 'ar') {
  const labels = cakeLabels(lang);
  const spec = cakeSpecLines(config, lang)
    .map((line) => line.split(': ')[1])
    .join(' · ');
  return `${labels.linePrefix} — ${spec}`;
}

/**
 * The cart line. It carries no invented price: the shop confirms it, and the
 * line says so, so the order total never claims a price nobody quoted.
 */
export function cakeCartItem(config = {}, lang = 'ar', id) {
  const cake = normalizeCake(config);
  return {
    id: id || `custom-cake-${Date.now()}`,
    name: { ar: cakeLineName(cake, 'ar'), en: cakeLineName(cake, 'en') },
    price: 0,
    quantity: 1,
    custom: true,
    spec: cakeSpecLines(cake, lang),
  };
}
