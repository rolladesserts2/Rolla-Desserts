/**
 * ROLLA DESSERTS — a custom request.
 *
 * The request leaves the page as one WhatsApp message to the shop, carrying a
 * reference the customer can quote and the shop can search for. Everything the
 * shop needs is written into that message as plain lines, so nothing here
 * depends on a Firestore rule or a new collection.
 */

import { earliestOrderDate, formatOrderDate, isRealDate } from './order-date.js';

export const CUSTOM_REQUEST_LIMITS = Object.freeze({
  maxName: 80,
  maxPhone: 16,
  maxDescription: 600,
  maxMessage: 1200,
  minDescription: 10,
  minPeople: 1,
  maxPeople: 500,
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

/* No O/0 or I/1: the reference is read aloud and typed by hand on WhatsApp. */
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function text(value) {
  return String(value == null ? '' : value).trim();
}

function langKey(lang) {
  return lang === 'ar' ? 'ar' : 'en';
}

export function occasionLabel(key, lang = 'ar') {
  const table = OCCASION_LABELS[langKey(lang)];
  return table[key] || table.other;
}

/**
 * An Egyptian number, written the one way WhatsApp can dial it.
 * Accepts 01012345678, 1012345678, +201012345678, 00201012345678 and returns
 * +201012345678 — or '' when it is not a number the shop could call back.
 */
export function normalizeEgyptPhone(raw) {
  let digits = text(raw).replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length > 10) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (!/^[123]\d{9}$/.test(digits)) return '';
  return `+20${digits}`;
}

/** What is wrong with the form, if anything. Keys, not sentences. */
export function validateCustomRequest(fields = {}, now = new Date()) {
  const errors = [];
  const name = text(fields.name);
  const description = text(fields.description);
  const date = text(fields.date);
  const people = Number(fields.people);
  const budget = text(fields.budget);
  const occasion = text(fields.occasion);

  if (!name || name.length > CUSTOM_REQUEST_LIMITS.maxName) errors.push('name');
  if (!normalizeEgyptPhone(fields.phone)) errors.push('phone');
  if (!description || description.length < CUSTOM_REQUEST_LIMITS.minDescription) errors.push('description');
  if (description.length > CUSTOM_REQUEST_LIMITS.maxDescription) errors.push('descriptionLong');
  if (!isRealDate(date)) errors.push('date');
  else if (date < earliestOrderDate(now)) errors.push('datePast');
  if (!Number.isFinite(people) || people < CUSTOM_REQUEST_LIMITS.minPeople || people > CUSTOM_REQUEST_LIMITS.maxPeople) {
    errors.push('people');
  }
  if (budget && !(Number(budget) > 0)) errors.push('budget');
  if (!OCCASIONS.includes(occasion)) errors.push('occasion');

  return { ok: errors.length === 0, errors };
}

/**
 * The reference the customer quotes and the shop searches for.
 * RL-2026-XXXX, year from the local calendar.
 */
export function newRequestReference(now = new Date()) {
  const bytes = new Uint8Array(4);
  const source = globalThis.crypto;
  if (source && typeof source.getRandomValues === 'function') source.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  let code = '';
  for (let i = 0; i < bytes.length; i += 1) code += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  return `RL-${now.getFullYear()}-${code}`;
}

/** The message body the shop reads on WhatsApp (and in the dashboard). */
export function composeRequestMessage(fields = {}, reference = '', lang = 'ar') {
  const ar = langKey(lang) === 'ar';
  const people = Number(fields.people) || 0;
  const budget = Number(fields.budget) > 0 ? Math.round(Number(fields.budget)) : 0;
  const phone = normalizeEgyptPhone(fields.phone);
  const date = formatOrderDate(text(fields.date), ar ? 'ar' : 'en') || text(fields.date);

  /* null = the line does not apply (no budget, no reference); '' is a spacer
     line that stays, so the message keeps its shape on WhatsApp. */
  const lines = ar
    ? [
        'طلب خاص — رولا ديزرتس',
        reference ? `رقم الطلب: ${reference}` : null,
        '',
        `المناسبة: ${occasionLabel(fields.occasion, 'ar')}`,
        `التاريخ المطلوب: ${date}`,
        `عدد الأفراد: ${people}`,
        budget ? `الميزانية: ${budget} ج.م` : null,
        '',
        `الاسم: ${text(fields.name)}`,
        `رقم الهاتف: ${phone || text(fields.phone)}`,
        '',
        'التفاصيل:',
        text(fields.description),
      ]
    : [
        'Custom request — Rolla Desserts',
        reference ? `Reference: ${reference}` : null,
        '',
        `Occasion: ${occasionLabel(fields.occasion, 'en')}`,
        `Needed on: ${date}`,
        `People: ${people}`,
        budget ? `Budget: ${budget} EGP` : null,
        '',
        `Name: ${text(fields.name)}`,
        `Phone: ${phone || text(fields.phone)}`,
        '',
        'Details:',
        text(fields.description),
      ];

  return lines
    .filter((line) => line !== null)
    .join('\n')
    .slice(0, CUSTOM_REQUEST_LIMITS.maxMessage);
}

/** The message a customer sends when they have a reference photo to add. */
export function composePhotoFollowUp(reference, lang = 'ar') {
  return langKey(lang) === 'ar'
    ? `صورة مرجعية لطلب خاص ${reference}`
    : `Reference photo for custom request ${reference}`;
}

/** A wa.me link that opens the chat with the message already written. */
export function whatsappMessageUrl(number, message) {
  const digits = text(number).replace(/\D/g, '');
  if (!digits) return '';
  const body = text(message);
  return body ? `https://wa.me/${digits}?text=${encodeURIComponent(body)}` : `https://wa.me/${digits}`;
}
