/**
 * ROLLA DESSERTS — shared footer behaviour.
 * Keeps the copyright year current without a build step.
 */

export function initFooter() {
  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach((element) => {
    element.textContent = year;
  });
}
