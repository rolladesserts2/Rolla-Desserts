/**
 * Early progressive-enhancement flag.
 *
 * Loaded synchronously before styles so that JavaScript-only UI (such as the
 * mobile navigation toggle) never flashes for users with JavaScript disabled.
 * This file must stay tiny and dependency-free.
 */
document.documentElement.classList.add('js');
