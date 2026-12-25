/**
 * ROLLA DESSERTS — the "custom request" page.
 *
 * A request has to actually reach the shop. On submit this builds one WhatsApp
 * message carrying every field and a reference (RL-2026-XXXX), opens it, then
 * swaps the right-hand panel for the confirmation. The same request is also
 * written to the dashboard's messages so the shop keeps a record of it; that
 * write is best effort and never blocks the WhatsApp handoff.
 *
 * The panel is one element with two states, not a second form: a signed-in
 * panel cannot be confused with a submitted one because only one is rendered.
 */

import {
  CUSTOM_REQUEST_LIMITS,
  composePhotoFollowUp,
  composeRequestMessage,
  newRequestReference,
  normalizeEgyptPhone,
  validateCustomRequest,
  whatsappMessageUrl,
} from '../core/custom-request.js';
import { earliestOrderDate } from '../core/order-date.js';
import { SHOP_WHATSAPP } from '../core/product-whatsapp.js';

const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
const ar = lang === 'ar';

const COPY = {
  name: ar ? 'اكتب اسمك.' : 'Please write your name.',
  phone: ar
    ? 'رقم الهاتف مش مظبوط. اكتب رقم مصري زي 01012345678.'
    : 'That phone number does not look right. Write an Egyptian number such as 01012345678.',
  description: ar
    ? `اكتب تفاصيل الطلب (${CUSTOM_REQUEST_LIMITS.minDescription} حروف على الأقل).`
    : `Describe the request (at least ${CUSTOM_REQUEST_LIMITS.minDescription} characters).`,
  descriptionLong: ar
    ? `الوصف طويل شوية، خليه أقل من ${CUSTOM_REQUEST_LIMITS.maxDescription} حرف.`
    : `That description is long; keep it under ${CUSTOM_REQUEST_LIMITS.maxDescription} characters.`,
  date: ar ? 'اختار التاريخ المطلوب.' : 'Choose the date you need it.',
  datePast: ar ? 'الطلب بيتعمل قبلها بيوم على الأقل.' : 'Orders are placed at least a day ahead.',
  people: ar
    ? `اكتب عدد الأفراد (${CUSTOM_REQUEST_LIMITS.minPeople} إلى ${CUSTOM_REQUEST_LIMITS.maxPeople}).`
    : `How many people? (${CUSTOM_REQUEST_LIMITS.minPeople} to ${CUSTOM_REQUEST_LIMITS.maxPeople})`,
  budget: ar ? 'الميزانية لازم تكون رقم.' : 'The budget should be a number.',
  occasion: ar ? 'اختار المناسبة.' : 'Choose the occasion.',
  invalid: ar ? 'راجع الحقول المعلّمة قبل الإرسال.' : 'Check the marked fields before sending.',
};

const form = document.querySelector('[data-custom-request-form]');
const feedback = document.querySelector('[data-custom-feedback]');
const idlePanel = document.querySelector('[data-custom-idle]');
const successPanel = document.querySelector('[data-custom-success]');
const referenceEl = document.querySelector('[data-custom-reference]');
const photoLink = document.querySelector('[data-custom-whatsapp]');
const reopenLink = document.querySelector('[data-custom-reopen]');
const chatLink = document.querySelector('[data-custom-chat]');
const againButton = document.querySelector('[data-custom-again]');
const panel = document.querySelector('[data-custom-panel]');
const dateInput = form?.querySelector('[name="date"]');

/* ------------------------------------------------------------------ */
/* Page furniture                                                      */
/* ------------------------------------------------------------------ */

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

/* The header's scrolled hairline (chrome.css styles .is-scrolled) */
const header = document.getElementById('siteHeader');
if (header) {
  const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });
}

/* An order is placed at least a day ahead: the date field starts tomorrow */
if (dateInput) {
  dateInput.min = earliestOrderDate();
}

/* The panel's quiet WhatsApp line, for anyone who would rather just talk */
if (chatLink) {
  const greeting = ar
    ? 'مرحبًا رولا ديزرتس، عندي طلب خاص وعايز أعرف التفاصيل.'
    : 'Hello ROLLA DESSERTS, I have a custom request and would like to ask about it.';
  chatLink.href = whatsappMessageUrl(SHOP_WHATSAPP, greeting);
}

/* ------------------------------------------------------------------ */
/* The people stepper                                                  */
/* ------------------------------------------------------------------ */

const peopleInput = form?.querySelector('[name="people"]');

function stepPeople(delta) {
  if (!peopleInput) return;
  const min = CUSTOM_REQUEST_LIMITS.minPeople;
  const max = CUSTOM_REQUEST_LIMITS.maxPeople;
  const current = Number(peopleInput.value);
  const base = Number.isFinite(current) ? current : min;
  const next = Math.min(max, Math.max(min, Math.round(base + delta)));
  peopleInput.value = String(next);
  peopleInput.dispatchEvent(new Event('input', { bubbles: true }));
}

form?.querySelectorAll('[data-people-step]').forEach((button) => {
  button.addEventListener('click', () => stepPeople(Number(button.dataset.peopleStep) || 0));
});

peopleInput?.addEventListener('blur', () => {
  const value = Number(peopleInput.value);
  if (!Number.isFinite(value) || value < CUSTOM_REQUEST_LIMITS.minPeople) {
    peopleInput.value = String(CUSTOM_REQUEST_LIMITS.minPeople);
  } else if (value > CUSTOM_REQUEST_LIMITS.maxPeople) {
    peopleInput.value = String(CUSTOM_REQUEST_LIMITS.maxPeople);
  }
});

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

const FIELD_FOR_ERROR = {
  name: 'name',
  phone: 'phone',
  description: 'description',
  descriptionLong: 'description',
  date: 'date',
  datePast: 'date',
  people: 'people',
  budget: 'budget',
  occasion: 'occasion',
};

function clearMarks() {
  form?.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  form?.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
}

function showError(errorKey) {
  const message = COPY[errorKey] || COPY.invalid;
  if (feedback) {
    feedback.textContent = message;
    feedback.hidden = false;
  }
  clearMarks();
  const name = FIELD_FOR_ERROR[errorKey];
  const field = name ? form?.querySelector(`[name="${name}"]`) : null;
  const wrapper = field?.closest('.cr-field');
  wrapper?.classList.add('is-invalid');
  field?.setAttribute('aria-invalid', 'true');
  if (field) {
    field.focus({ preventScroll: true });
    field.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function clearError() {
  if (feedback) {
    feedback.textContent = '';
    feedback.hidden = true;
  }
  clearMarks();
}

/* An error stops being true the moment the field it points at is fixed. */
let openError = null;
function clearWhenFixed() {
  if (!openError || !form) return;
  const check = validateCustomRequest(readFields());
  const stillWrong = check.errors.some((key) => key === openError || FIELD_FOR_ERROR[key] === FIELD_FOR_ERROR[openError]);
  if (stillWrong) return;
  openError = null;
  clearError();
}

/* ------------------------------------------------------------------ */
/* Reading the form                                                    */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Handoff                                                             */
/* ------------------------------------------------------------------ */

/** Open a link in a new tab from inside a real user gesture. */
function openInNewTab(href) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * Keep a copy in the dashboard's messages. Best effort: the WhatsApp message
 * is the request, so a failed write must never show as a failed request.
 */
async function recordRequest(fields, reference) {
  try {
    const [{ addDoc, serverTimestamp }, { messagesRef }, { normalizeContactMessage }, { writeWithRetry }] =
      await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js'),
        import('../core/firestore.js'),
        import('../core/feedback-validation.js'),
        import('../core/retry-write.js'),
      ]);
    const message = normalizeContactMessage({
      name: String(fields.name).trim(),
      phone: normalizeEgyptPhone(fields.phone) || String(fields.phone).trim(),
      message: composeRequestMessage(fields, reference, lang),
    });
    await writeWithRetry(() => addDoc(messagesRef, { ...message, createdAt: serverTimestamp() }));
  } catch (error) {
    console.warn('The custom request was not stored in the dashboard', error);
  }
}

function lockForm() {
  if (!form) return;
  form.classList.add('is-sent');
  form.querySelectorAll('.cr-fields input, .cr-fields select, .cr-fields textarea').forEach((field) => {
    field.disabled = true;
  });
  form.querySelectorAll('[data-people-step]').forEach((button) => {
    button.disabled = true;
  });
}

function unlockForm() {
  if (!form) return;
  form.classList.remove('is-sent');
  form.querySelectorAll('.cr-fields input, .cr-fields select, .cr-fields textarea').forEach((field) => {
    field.disabled = false;
  });
  form.querySelectorAll('[data-people-step]').forEach((button) => {
    button.disabled = false;
  });
  form.reset();
  if (dateInput) dateInput.min = earliestOrderDate();
}

function showSentState(reference, requestUrl) {
  if (referenceEl) referenceEl.textContent = reference;
  if (photoLink) {
    photoLink.href = whatsappMessageUrl(SHOP_WHATSAPP, composePhotoFollowUp(reference, lang));
  }
  if (reopenLink) {
    reopenLink.href = requestUrl;
    reopenLink.hidden = false;
  }
  if (idlePanel) idlePanel.hidden = true;
  if (successPanel) successPanel.hidden = false;
  if (againButton) againButton.hidden = false;
  lockForm();

  const heading = successPanel?.querySelector('.cr-panel__title');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
  panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showIdleState() {
  if (successPanel) successPanel.hidden = true;
  if (idlePanel) idlePanel.hidden = false;
  if (againButton) againButton.hidden = true;
  if (reopenLink) reopenLink.hidden = true;
  unlockForm();
  clearError();
  openError = null;
  form?.querySelector('[name="occasion"]')?.focus({ preventScroll: true });
  form?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ------------------------------------------------------------------ */
/* Submit                                                              */
/* ------------------------------------------------------------------ */

if (form) {
  form.addEventListener('input', clearWhenFixed);
  form.addEventListener('change', clearWhenFixed);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (form.classList.contains('is-sent')) return;

    const fields = readFields();
    const check = validateCustomRequest(fields);
    if (!check.ok) {
      openError = check.errors[0];
      showError(openError);
      return;
    }
    openError = null;
    clearError();

    /* Everything up to openInNewTab is synchronous: the tab opens inside the
       tap that submitted the form, so no popup blocker can swallow it. */
    const reference = newRequestReference();
    const requestUrl = whatsappMessageUrl(SHOP_WHATSAPP, composeRequestMessage(fields, reference, lang));
    openInNewTab(requestUrl);
    showSentState(reference, requestUrl);

    recordRequest(fields, reference);
  });

  againButton?.addEventListener('click', showIdleState);
}
