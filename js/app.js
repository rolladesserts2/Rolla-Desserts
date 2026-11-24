/**
 * ROLLA DESSERTS — shared application entry point.
 *
 * Phase 1 initialises the language system and shared layout only.
 * Page-specific modules and Firebase are intentionally absent.
 */

import { initI18n } from './core/i18n.js';
import { initFooter } from './ui/footer.js';
import { initHeader } from './ui/header.js';

function start() {
  initI18n();
  initHeader();
  initFooter();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
