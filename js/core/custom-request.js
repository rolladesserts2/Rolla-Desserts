/**
 * ROLLA DESSERTS — a custom cake request.
 *
 * The request travels on the path customers can already write: one message
 * document with name, phone, message and createdAt. Everything the shop needs
 * to know is written into that message as plain lines, so no field and no rule
 * had to be added.
 */

export const CUSTOM_REQUEST_LIMITS = Object.freeze({
  maxName: 80,
  maxPhone: 25,
  maxDescription: 600,
  maxMessage: 1000,
});

export const OCCASIONS = Object.freeze(['birthday', 'wedding', 'engagement', 'graduation', 'corporate', 'other']);

const OCCASION_LABELS = {
  ar: {
    birthday: 'عيد ميلاد',
    wedding: 'فرح',
    engagement: 'خطوبة',
    graduation: 'تخرج',
    corporate: 'مناسبة شركة',
    other: 'مناسبة تانية',
  },
  en: {
    birthday: 'Birthday',
    wedding: 'Wedding',
    engagement: 'Engagement',
    graduation: 'Graduation',
    corporate: 'Company event',
    other: 'Something else',
  },
};

function text(value) {
  return String(value == null ? '' : value).trim();
}

function money(value, lang) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return '';
  return `${Math.round(amount)} ${lang === 'ar' ? 'ج.م' : 'EGP'}`;
}

export function occasionLabel(key, lang = 'ar') {
  const table = OCCASION_LABELS[lang === 'ar' ? 'ar' : 'en'];
  return table[key] || table.other;
}

/** What is wrong with the form, if anything. Keys, not sentences. */
export function validateCustomRequest(fields = {}) {
  const errors = [];
  const name = text(fields.name);
  const phone = text(fields.phone);
  const description = text(fields.description);
  const date = text(fields.date);
  const people = Number(fields.people);
  const budget = text(fields.budget);
  const occasion = text(fields.occasion);

  if (!name || name.length > CUSTOM_REQUEST_LIMITS.maxName) errors.push('name');
  if (!/^[+0-9() .-]{7,25}$/.test(phone) || !/[0-9]/.test(phone)) errors.push('phone');
  if (!description || description.length < 10) errors.push('description');
  if (description.length > CUSTOM_REQUEST_LIMITS.maxDescription) errors.push('descriptionLong');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push('date');
  if (!Number.isFinite(people) || people < 1 || people > 500) errors.push('people');
  if (budget && !(Number(budget) > 0)) errors.push('budget');
  if (!OCCASIONS.includes(occasion)) errors.push('occasion');

  return { ok: errors.length === 0, errors };
}

/** The message body the shop reads in the dashboard. */
export function composeCustomRequest(fields = {}, lang = 'ar') {
  const ar = lang === 'ar';
  const lines = [
    ar ? 'طلب خاص' : 'Custom request',
    `${ar ? 'المناسبة' : 'Occasion'}: ${occasionLabel(fields.occasion, lang)}`,
    `${ar ? 'التاريخ المطلوب' : 'Needed on'}: ${text(fields.date)}`,
    `${ar ? 'عدد الأفراد' : 'People'}: ${Number(fields.people) || '—'}`,
  ];
  const budget = money(fields.budget, lang);
  if (budget) lines.push(`${ar ? 'الميزانية' : 'Budget'}: ${budget}`);
  lines.push('', `${ar ? 'التفاصيل' : 'Details'}:`, text(fields.description));
  return lines.join('\n').slice(0, CUSTOM_REQUEST_LIMITS.maxMessage);
}

/** A short code the customer can quote and the shop can search for. */
export function requestReference(id) {
  const clean = String(id || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return clean ? `REQ-${clean.slice(-6)}` : '';
}
