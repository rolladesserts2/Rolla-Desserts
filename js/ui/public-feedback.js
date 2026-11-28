import { addDoc, collection, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { db } from '../store/firebase.js';
import { normalizeContactMessage } from '../core/feedback-validation.js';

const form = document.querySelector('[data-contact-message-form]');

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  const feedback = form.querySelector('[data-contact-message-feedback]');
  const data = new FormData(form);
  const labels = document.documentElement.lang === 'ar'
    ? { invalid: 'تحقق من الاسم ورقم الهاتف والرسالة.', error: 'تعذّر إرسال رسالتك. حاول مرة أخرى.', success: 'تم إرسال رسالتك. سنتواصل معك قريباً.' }
    : { invalid: 'Check the name, phone number and message.', error: 'Your message could not be sent. Please try again.', success: 'Your message was sent. We will be in touch soon.' };
  let message;
  try {
    message = normalizeContactMessage({
      name: data.get('name'),
      phone: data.get('phone'),
      message: data.get('message'),
    });
  } catch {
    feedback.textContent = labels.invalid;
    feedback.hidden = false;
    feedback.classList.remove('form-success');
    feedback.classList.add('form-error');
    return;
  }
  button.disabled = true;
  feedback.hidden = true;
  try {
    await addDoc(collection(db, 'messages'), { ...message, createdAt: serverTimestamp() });
    form.reset();
    feedback.textContent = labels.success;
    feedback.classList.remove('form-error');
    feedback.classList.add('form-success', 'is-visible');
    feedback.hidden = false;
  } catch (error) {
    console.error('Contact message submission failed', error);
    feedback.textContent = labels.error;
    feedback.classList.remove('form-success', 'is-visible');
    feedback.classList.add('form-error');
    feedback.hidden = false;
  } finally {
    button.disabled = false;
  }
});
