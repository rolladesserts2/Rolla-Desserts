# Phase 1 QA Report

Executed: 24 November 2026
Environment: Windows, Node.js v24.22.0, npm 11.x, Chromium (in-app browser)

This report contains only checks that were actually run. Nothing below is
predicted or assumed.

## Automated checks

| Check | Command | Result |
| --- | --- | --- |
| Unit and page-contract tests | `npm test` | 26 passed, 0 failed |
| JavaScript syntax | `node --check` over `js/`, `tools/`, `tests/` (12 files) | 0 failures |
| CSS structure | balanced braces, parentheses, comments and strings across the 5 stylesheets | 5 / 5 ok |
| HTML conformance | W3C Nu validator (POST, `out=json`) | `index.html` 0 errors, 0 warnings; `404.html` 0 errors, 0 warnings |
| Lighthouse (home) | in-app Chromium | Accessibility 100, Best Practices 100, SEO 100, 0 failing audits |
| Lighthouse (404) | in-app Chromium | Accessibility 100, Best Practices 100, SEO 100, 0 failing audits |

The 26 tests cover:

- Locale defaults, validation, direction mapping, storage fallbacks.
- Dictionary key parity, non-empty values, required interface keys, fallback
  behaviour.
- Per page: RTL/Arabic defaults, CSS load order, boot-before-entry script order,
  translation keys that exist, no broken local `href`/`src`, one `h1`, labelled
  `main`, skip link target, resolvable `aria-controls`/`aria-labelledby`, no
  external or inline scripts.

## Local server

| Request | Result |
| --- | --- |
| `GET /` | 200, `text/html; charset=utf-8` |
| `GET /does-not-exist` | 404 status, serves `404.html` |
| `GET /css/tokens.css` | 200, `text/css; charset=utf-8` |
| `GET /js/app.js` | 200, `text/javascript; charset=utf-8` |

## Browser verification

Verified in Chromium at 360 px, 768 px and 1440 px, plus a 320–1440 px
overflow sweep.

| Behaviour | Observed result |
| --- | --- |
| Default document | `lang="ar"`, `dir="rtl"`, Arabic title |
| Switch to English | `lang="en"`, `dir="ltr"`, English title, dictionary strings swapped, `localStorage["rolla.locale"]="en"` |
| Reload after switching | English persists and is applied before first paint of content |
| Switch back to Arabic | `lang="ar"`, `dir="rtl"`, stored value `ar` |
| Root element attributes | `lang`, `dir`, `class`, `data-active-locale` only — no `aria-pressed` on `<html>` |
| Language buttons | `aria-pressed` exactly one `true`, one `false`, synchronised with the locale |
| Mobile navigation (320–480 px) | Toggle visible at 44 × 44 px, panel hidden and `inert` when closed |
| Open panel | `aria-expanded="true"`, panel visible, `main` and footer `inert`, `body.nav-open` present, focus moved to the first navigation link |
| `Escape` | Panel closes, becomes `inert` and hidden, focus returns to the toggle |
| Outside click | Panel closes; focus is not stolen from the click target |
| Desktop (≥ 768 px) | Navigation visible, toggle hidden, page never `inert` |
| Horizontal overflow | None at 320, 360, 480, 768, 1024, 1440 px |
| Header at 320 px | Brand, language switch and toggle do not overlap; 57 px clear space between wordmark and language group |
| Skip link | Visible on keyboard focus (top 12 px, 2.4 px outline), activates `#main` and moves focus to `main` |
| Console | No errors in any checked state |
| No-JavaScript fallback | Simulated by removing the `js` class: toggle hidden, navigation visible, no overflow |

### Measured contrast ratios

| Element | Ratio |
| --- | --- |
| Body text | 15.56:1 |
| Hero lead | 7.41:1 |
| Navigation link | 15.56:1 |
| Footer meta | 5.35:1 |
| 404 display numeral (large text) | 3.3:1 |

## Defects found and fixed during QA

1. `aria-pressed` was written to `<html>` because `data-locale` matched both the
   root styling hook and the language buttons. Attribute validation failed.
   Fixed by targeting `button[data-locale]` and renaming the root hook to
   `data-active-locale`.
2. Language buttons had accessible names (`العربية`, `English`) that did not
   contain their visible text (`AR`, `EN`). Fixed with `العربية (AR)` and
   `English (EN)`.
3. The 404 display numeral had 1.11:1 contrast. Fixed with the
   `--color-ink-faint` token at 3.3:1, which also removes the fake watermark
   look.
4. The first navigation link could not receive focus on open because the panel
   transitioned `visibility`. Fixed by removing `visibility` from the transition
   and forcing layout before focusing.
5. The skip link only revealed on `:focus-visible`. It now also reveals on
   `:focus`.
6. Language buttons were 40 × 36 px. Raised to 44 × 44 px to match the toggle.

Result after fixes: both pages pass every executed automated audit with zero
failures.

## Not verified

- Only Chromium was used. Firefox and Safari were not tested.
- No screen-reader session (NVDA, JAWS, VoiceOver) was performed.
- No physical mobile device was used.
- Screenshots could not be captured because the automated browser tab was not
  visible; visual review relied on computed styles and layout geometry.
- No standalone CSS parser was installed; CSS was checked structurally and
  through browser-applied computed styles.
- Performance scoring, network throttling and offline behaviour were not
  audited. Phase 1 ships no images, web fonts or service worker.
- Text zoom beyond 200% and Windows High Contrast Mode were not verified.
- The W3C validator check needs network access. Offline runs should rely on
  `npm test`, which validates page contracts locally.

## Reproduce

```powershell
npm test
npm start
# then open http://127.0.0.1:5173/ and http://127.0.0.1:5173/404.html
```
