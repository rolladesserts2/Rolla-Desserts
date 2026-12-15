export const WEEKDAYS = Object.freeze([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

/* The shop's WhatsApp group. The stored business.whatsapp value is either a
   phone number or a chat.whatsapp.com invite, and every WhatsApp link on the
   site is built from it with whatsappLinkUrl below. */
export const DEFAULT_WHATSAPP_GROUP = 'https://chat.whatsapp.com/IlEtHExEAHNA8lxsBhigMc';

export const DEFAULT_STORE_SETTINGS = Object.freeze({
  business: {
    name: { en: 'Rolla Desserts', ar: 'رولا ديزرتس' },
    tagline: {
      en: 'Because Every Celebration Deserves Something Sweet',
      ar: 'لأن كل احتفال يستحق شيئًا حلوًا',
    },
    phone: '01286273755',
    whatsapp: DEFAULT_WHATSAPP_GROUP,
    email: 'rolladesserts2@gmail.com',
    address: { en: 'Alexandria, Egypt', ar: 'الإسكندرية، مصر' },
    mapsUrl: 'https://maps.google.com/?q=Alexandria%2C+Egypt',
  },
  openingHours: Object.fromEntries(
    WEEKDAYS.map((day) => [day, { open: '', close: '', closed: false }]),
  ),
  delivery: {
    fee: 0,
    minimumOrder: 0,
    areasNote: { en: '', ar: '' },
    acceptingOrders: true,
  },
  social: {
    instagram: 'https://www.instagram.com/rolla.desserts',
    facebook: '',
    tiktok: '',
  },
  /* A short word from the manager on the home page. Written in the dashboard,
     shown with his name and the date he last saved it, and hidden by `active`. */
  managerMessage: {
    active: false,
    text: { en: '', ar: '' },
    author: { en: '', ar: '' },
    date: '',
  },
  /* One question to the customers with a few options. The id names this poll:
     votes are stored per poll id, so starting a new poll starts a clean count. */
  poll: {
    active: false,
    id: '',
    question: { en: '', ar: '' },
    options: [],
  },
});

function localizedValue(value, fallback) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    en: typeof source.en === 'string' ? source.en : fallback.en,
    ar: typeof source.ar === 'string' ? source.ar : fallback.ar,
  };
}

function nonNegativeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

const POLL_OPTION_LIMIT = 6;

function normalizePollOptions(value) {
  const list = Array.isArray(value) ? value : [];
  return list.slice(0, POLL_OPTION_LIMIT).map((option, index) => {
    const source = option && typeof option === 'object' ? option : {};
    return {
      id: typeof source.id === 'string' && source.id.trim() ? source.id.trim() : `o${index + 1}`,
      text: localizedValue(source.text, { en: '', ar: '' }),
    };
  });
}

export function normalizeStoreSettings(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const business = source.business && typeof source.business === 'object' ? source.business : {};
  const delivery = source.delivery && typeof source.delivery === 'object' ? source.delivery : {};
  const social = source.social && typeof source.social === 'object' ? source.social : {};
  const message = source.managerMessage && typeof source.managerMessage === 'object'
    ? source.managerMessage
    : {};
  const poll = source.poll && typeof source.poll === 'object' ? source.poll : {};
  const hours = source.openingHours && typeof source.openingHours === 'object'
    ? source.openingHours
    : {};

  return {
    business: {
      name: localizedValue(business.name, DEFAULT_STORE_SETTINGS.business.name),
      tagline: localizedValue(business.tagline, DEFAULT_STORE_SETTINGS.business.tagline),
      phone: typeof business.phone === 'string' ? business.phone : DEFAULT_STORE_SETTINGS.business.phone,
      whatsapp: typeof business.whatsapp === 'string'
        ? business.whatsapp
        : DEFAULT_STORE_SETTINGS.business.whatsapp,
      email: typeof business.email === 'string' ? business.email : DEFAULT_STORE_SETTINGS.business.email,
      address: localizedValue(business.address, DEFAULT_STORE_SETTINGS.business.address),
      mapsUrl: typeof business.mapsUrl === 'string'
        ? business.mapsUrl
        : DEFAULT_STORE_SETTINGS.business.mapsUrl,
    },
    openingHours: Object.fromEntries(
      WEEKDAYS.map((day) => {
        const entry = hours[day] && typeof hours[day] === 'object' ? hours[day] : {};
        return [
          day,
          {
            open: typeof entry.open === 'string' ? entry.open : '',
            close: typeof entry.close === 'string' ? entry.close : '',
            closed: entry.closed === true,
          },
        ];
      }),
    ),
    delivery: {
      fee: nonNegativeNumber(delivery.fee, DEFAULT_STORE_SETTINGS.delivery.fee),
      minimumOrder: nonNegativeNumber(
        delivery.minimumOrder,
        DEFAULT_STORE_SETTINGS.delivery.minimumOrder,
      ),
      areasNote: localizedValue(delivery.areasNote, DEFAULT_STORE_SETTINGS.delivery.areasNote),
      acceptingOrders: delivery.acceptingOrders !== false,
    },
    social: {
      instagram: typeof social.instagram === 'string'
        ? social.instagram
        : DEFAULT_STORE_SETTINGS.social.instagram,
      facebook: typeof social.facebook === 'string' ? social.facebook : '',
      tiktok: typeof social.tiktok === 'string' ? social.tiktok : '',
    },
    managerMessage: {
      active: message.active === true,
      text: localizedValue(message.text, DEFAULT_STORE_SETTINGS.managerMessage.text),
      author: localizedValue(message.author, DEFAULT_STORE_SETTINGS.managerMessage.author),
      date: typeof message.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(message.date)
        ? message.date
        : '',
    },
    poll: {
      active: poll.active === true,
      id: typeof poll.id === 'string' ? poll.id.trim() : '',
      question: localizedValue(poll.question, DEFAULT_STORE_SETTINGS.poll.question),
      options: normalizePollOptions(poll.options),
    },
  };
}

export function validateStoreSettings(settings) {
  const errors = {};
  const phonePattern = /^\+?[\d\s().-]+$/;
  const urlFields = [
    ['business.mapsUrl', settings.business.mapsUrl],
    ['social.instagram', settings.social.instagram],
    ['social.facebook', settings.social.facebook],
    ['social.tiktok', settings.social.tiktok],
  ];

  for (const [field, value] of [
    ['business.phone', settings.business.phone],
    ['business.whatsapp', settings.business.whatsapp],
  ]) {
    if (!value) continue;
    /* The WhatsApp field takes a group invite as well as a number. */
    if (field === 'business.whatsapp' && whatsappGroupInvite(value)) continue;
    const digits = String(value).replace(/\D/g, '');
    if (!phonePattern.test(value) || digits.length < 7 || digits.length > 15) {
      errors[field] = 'phone';
    }
  }

  if (settings.business.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.business.email)) {
    errors['business.email'] = 'email';
  }

  for (const [field, value] of urlFields) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('invalid-url');
    } catch {
      errors[field] = 'url';
    }
  }

  for (const field of ['delivery.fee', 'delivery.minimumOrder']) {
    const value = Number(settings.delivery[field.split('.')[1]]);
    if (!Number.isFinite(value) || value < 0) errors[field] = 'number';
  }

  for (const day of WEEKDAYS) {
    const hours = settings.openingHours[day];
    if (!hours.closed && Boolean(hours.open) !== Boolean(hours.close)) {
      errors[`openingHours.${day}`] = 'hours';
    }
  }

  return errors;
}

export function orderEligibility(settings, subtotal) {
  const minimumOrder = Number(settings?.delivery?.minimumOrder) || 0;
  if (settings?.delivery?.acceptingOrders === false) {
    return { allowed: false, reason: 'closed', minimumOrder };
  }
  if (!Number.isFinite(Number(subtotal)) || Number(subtotal) < minimumOrder) {
    return { allowed: false, reason: 'minimum', minimumOrder };
  }
  return { allowed: true, reason: '', minimumOrder };
}

export function internationalPhoneDigits(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return digits;
}

const WHATSAPP_GROUP_HOSTS = new Set(['chat.whatsapp.com', 'www.chat.whatsapp.com']);

/**
 * The invite code inside a WhatsApp group link, or '' when the value is not
 * one. Accepts the link with or without https:// and ignores query and hash.
 */
export function whatsappGroupCode(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return '';
  }
  if (!['http:', 'https:'].includes(url.protocol)) return '';
  if (!WHATSAPP_GROUP_HOSTS.has(url.hostname.toLowerCase())) return '';
  const code = url.pathname.replace(/^\/+/, '').split('/')[0];
  return /^[A-Za-z0-9_-]{10,}$/.test(code) ? code : '';
}

/** The group invite as the site should link it, or '' when it is not a group. */
export function whatsappGroupInvite(value) {
  const code = whatsappGroupCode(value);
  return code ? `https://chat.whatsapp.com/${code}` : '';
}

/**
 * One WhatsApp link from the stored value: a group invite opens the group, a
 * phone number opens a chat with the shop and carries the prefilled message.
 * A group invite cannot carry prefilled text, so the message is dropped there.
 */
export function whatsappLinkUrl(target, message = '') {
  const invite = whatsappGroupInvite(target);
  if (invite) return invite;
  const digits = internationalPhoneDigits(target);
  if (!digits) return '';
  const text = String(message == null ? '' : message);
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}
