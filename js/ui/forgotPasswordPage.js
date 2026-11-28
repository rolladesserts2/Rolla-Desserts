import { requestPasswordReset } from '../core/auth.js';

export function initForgotPasswordPage() {
  const form = document.getElementById('forgotForm');
  const emailInput = document.getElementById('email');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();
    if (!email) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري الإرسال...';

    try {
      await requestPasswordReset(email);
      submitBtn.textContent = 'تم إرسال رابط إعادة التعيين';
      submitBtn.style.backgroundColor = 'var(--color-success)';
    } catch (error) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'إرسال رابط إعادة التعيين';
      alert('فشل إرسال رابط إعادة التعيين. يرجى المحاولة مرة أخرى.');
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initForgotPasswordPage);
} else {
  initForgotPasswordPage();
}
