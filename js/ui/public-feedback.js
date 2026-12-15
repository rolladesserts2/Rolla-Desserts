import {
  addDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

import { messagesRef, reviewsRef } from '../core/firestore.js';
import { normalizeContactMessage, normalizeReviewSubmission } from '../core/feedback-validation.js';
import { bindNameField } from './customer-name.js';
import { askSignIn } from './sign-in-gate.js';
import { writeWithRetry } from '../core/retry-write.js';

const isArabic = document.documentElement.lang === 'ar';

function showFeedback(element, message, tone) {
  element.textContent = message;
  element.classList.remove('form-error', 'form-success', 'is-visible');
  element.classList.add(tone === 'success' ? 'form-success' : 'form-error');
  if (tone === 'success') element.classList.add('is-visible');
  element.hidden = false;
}

const contactForm = document.querySelector('[data-contact-message-form]');
if (contactForm) {
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!(await askSignIn({ host: contactForm }))) return;
    const button = contactForm.querySelector('[type="submit"]');
    const feedback = contactForm.querySelector('[data-contact-message-feedback]');
    const data = new FormData(contactForm);
    const labels = isArabic
      ? {
          invalid: 'تحقق من الاسم ورقم الهاتف والرسالة.',
          error: 'تعذّر إرسال رسالتك. حاول مرة أخرى.',
          success: 'تم إرسال رسالتك. سنتواصل معك قريباً.',
        }
      : {
          invalid: 'Check the name, phone number and message.',
          error: 'Your message could not be sent. Please try again.',
          success: 'Your message was sent. We will be in touch soon.',
        };
    let message;
    try {
      message = normalizeContactMessage({
        name: data.get('name'),
        phone: data.get('phone'),
        message: data.get('message'),
      });
    } catch {
      showFeedback(feedback, labels.invalid, 'error');
      return;
    }

    button.disabled = true;
    feedback.hidden = true;
    try {
      await writeWithRetry(() => addDoc(messagesRef, { ...message, createdAt: serverTimestamp() }));
      contactForm.reset();
      showFeedback(feedback, labels.success, 'success');
    } catch (error) {
      console.error('Contact message submission failed', error);
      showFeedback(feedback, labels.error, 'error');
    } finally {
      button.disabled = false;
    }
  });
}

const reviewForm = document.querySelector('[data-review-form]');
if (reviewForm) {
  const nameKeeper = bindNameField(reviewForm, { lang: isArabic ? 'ar' : 'en' });
  reviewForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = reviewForm.querySelector('[type="submit"]');
    const feedback = reviewForm.querySelector('[data-review-feedback]');
    const formData = new FormData(reviewForm);
    const labels = isArabic
      ? {
          invalid: 'أدخل اسمك وتقييماً من نجمة إلى خمس ونصاً لا يتجاوز ١٠٠٠ حرف.',
          error: 'تعذّر إرسال التقييم. حاول مرة أخرى.',
          success: 'شكراً لتقييمك. سيظهر بعد مراجعته والموافقة عليه.',
        }
      : {
          invalid: 'Enter your name, a rating from 1 to 5, and text up to 1,000 characters.',
          error: 'Your review could not be submitted. Please try again.',
          success: 'Thanks for your review. It will appear after approval.',
        };
    let review;
    try {
      review = normalizeReviewSubmission({
        name: nameKeeper.get() || formData.get('name'),
        rating: formData.get('rating'),
        text: formData.get('text'),
      });
    } catch {
      showFeedback(feedback, labels.invalid, 'error');
      return;
    }

    button.disabled = true;
    feedback.hidden = true;
    try {
      await writeWithRetry(() => addDoc(reviewsRef, {
        ...review,
        status: 'pending',
        createdAt: serverTimestamp(),
      }));
      nameKeeper.remember(review.name);
      reviewForm.reset();
      showFeedback(feedback, labels.success, 'success');
    } catch (error) {
      console.error('Review submission failed', error);
      showFeedback(feedback, labels.error, 'error');
    } finally {
      button.disabled = false;
    }
  });
}

const reviewList = document.querySelector('[data-approved-reviews]');
if (reviewList) {
  const labels = isArabic
    ? {
        loading: 'جارٍ تحميل التقييمات المعتمدة…',
        empty: 'لا توجد تقييمات منشورة بعد.',
        error: 'تعذّر تحميل التقييمات المعتمدة.',
        rating: 'التقييم: {rating} من ٥',
      }
    : {
        loading: 'Loading approved reviews…',
        empty: 'No reviews have been published yet.',
        error: 'Approved reviews could not be loaded.',
        rating: 'Rated {rating} out of 5',
      };
  reviewList.textContent = labels.loading;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
  const approvedQuery = query(reviewsRef, where('status', '==', 'approved'));
  const unsubscribe = onSnapshot(
    approvedQuery,
    (snapshot) => {
      const entries = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => {
          const aTime = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
          const bTime = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        });
      reviewList.innerHTML = entries.length
        ? entries.map((entry) => {
            const rating = Math.max(1, Math.min(5, Number(entry.rating) || 0));
            const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
            return `<article class="public-review-card">
              <div class="public-review-card__rating" aria-label="${escapeHtml(labels.rating.replace('{rating}', rating))}">${stars}</div>
              <p class="public-review-card__text" dir="auto">${escapeHtml(entry.text)}</p>
              <strong>${escapeHtml(entry.name)}</strong>
            </article>`;
          }).join('')
        : `<p class="public-review-state">${escapeHtml(labels.empty)}</p>`;
    },
    (error) => {
      console.error('Approved reviews could not be loaded', error);
      reviewList.innerHTML = `<p class="public-review-state">${escapeHtml(labels.error)}</p>`;
    },
  );
  window.addEventListener('pagehide', unsubscribe, { once: true });
}
