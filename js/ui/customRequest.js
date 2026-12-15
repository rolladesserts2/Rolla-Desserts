/**
 * ROLLA DESSERTS — the "طلب خاص" page.
 *
 * Writes one message document (the path customers can already write) with every
 * answer written into the text, then shows the reference. A reference photo
 * cannot be uploaded without a rules change, so the confirmation offers the
 * WhatsApp route for it instead of a broken upload.
 */

import { addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { messagesRef } from '../core/firestore.js';
import { normalizeContactMessage } from '../core/feedback-validation.js';
import {
  CUSTOM_REQUEST_LIMITS,
  composeCustomRequest,
  requestReference,
  validateCustomRequest,
} from '../core/custom-request.js';
import { internationalPhoneDigits } from '../store/settings-utils.js';
import { storeSettingsReady } from './site-settings.js';
import { writeWithRetry } from '../core/retry-write.js';

const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
const ar = lang === 'ar';

const COPY = {
  invalid: ar ? 'راجع الحقول المعلّمة قبل الإرسال.' : 'Check the marked fields before sending.',
  name: ar ? 'اكتب اسمك.' : 'Please write your name.',
  phone: ar ? 'رقم الهاتف مش صحيح.' : 'That phone number does not look right.',
  description: ar ? 'اكتب تفاصيل الطلب (١٠ حروف على الأقل).' : 'Describe the request (at least 10 characters).',
  descriptionLong: ar
    ? `الوصف طويل شوية، خليه أقل من ${CUSTOM_REQUEST_LIMITS.maxDescription} حرف.`
    : `That description is long; keep it under ${CUSTOM_REQUEST_LIMITS.maxDescription} characters.`,
  date: ar ? 'اختار التاريخ المطلوب.' : 'Choose the date you need it.',
  people: ar ? 'اكتب عدد الأفراد (١ إلى ٥٠٠).' : 'How many people? (1 to 500)',
  budget: ar ? 'الميزانية لازم تكون رقم.' : 'The budget should be a number.',
  occasion: ar ? 'اختار المناسبة.' : 'Choose the occasion.',
  error: ar ? 'مقدرناش نبعته. جرب تاني بعد شوية.' : 'It could not be sent. Please try again in a moment.',
};

const form = document.querySelector('[data-custom-request-form]');
const feedback = document.querySelector('[data-custom-feedback]');
const successBox = document.querySelector('[data-custom-success]');
const referenceEl = document.querySelector('[data-custom-reference]');
const whatsappLink = document.querySelector('[data-custom-whatsapp]');

function showFeedback(message, tone) {
  if (!feedback) return;
  feedback.textContent = message || '';
  feedback.hidden = !message;
  feedback.classList.toggle('form-error', tone === 'error');
  feedback.classList.toggle('form-success', tone === 'success');
  feedback.classList.toggle('is-visible', tone === 'success');
}

if (form) {
  function readFields() {
    const data = new FormData(form);
    return {
      occasion: data.get('occasion'),
      date: data.get('date'),
      people: data.get('people'),
      budget: data.get('budget'),
      description: data.get('description'),
      name: data.get('name'),
      phone: data.get('phone'),
    };
  }

  /* An error message points at one field. Once that field is valid it stops
     being true, so it goes away while the visitor is still typing instead of
     sitting under a form that is now correct. */
  let openError = null;
  const clearWhenFixed = () => {
    if (!openError) return;
    const check = validateCustomRequest(readFields());
    if (check.errors.includes(openError)) return;
    openError = null;
    showFeedback('', '');
  };
  form.addEventListener('input', clearWhenFixed);
  form.addEventListener('change', clearWhenFixed);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = readFields();

    const check = validateCustomRequest(fields);
    if (!check.ok) {
      openError = check.errors[0];
      showFeedback(COPY[check.errors[0]] || COPY.invalid, 'error');
      const first = form.querySelector(
        `[name="${check.errors[0] === 'descriptionLong' ? 'description' : check.errors[0]}"]`,
      );
      first?.focus();
      return;
    }
    openError = null;

    let message;
    try {
      message = normalizeContactMessage({
        name: fields.name,
        phone: fields.phone,
        message: composeCustomRequest(fields, lang),
      });
    } catch {
      showFeedback(COPY.invalid, 'error');
      return;
    }

    const button = form.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    showFeedback('', '');
    try {
      const created = await writeWithRetry(() => addDoc(messagesRef, { ...message, createdAt: serverTimestamp() }));
      const reference = requestReference(created && created.id);
      if (referenceEl) referenceEl.textContent = reference || '—';
      if (successBox) successBox.hidden = false;
      form.hidden = true;
      let settings = null;
      try {
        settings = await storeSettingsReady;
      } catch {
        settings = null;
      }
      const digits = internationalPhoneDigits((settings && settings.business && settings.business.whatsapp) || '');
      if (whatsappLink) {
        if (digits) {
          const note = ar
            ? `صورة مرجعية لطلب خاص ${reference}`
            : `Reference photo for custom request ${reference}`;
          whatsappLink.href = `https://wa.me/${digits}?text=${encodeURIComponent(note)}`;
          whatsappLink.hidden = false;
        } else {
          whatsappLink.hidden = true;
        }
      }
      if (successBox) successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (error) {
      console.error('Custom request could not be sent', error);
      showFeedback(COPY.error, 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });
}
