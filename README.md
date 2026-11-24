# ROLLA DESSERTS

A clean rebuild of the ROLLA DESSERTS website using **HTML5, CSS3, and Vanilla
JavaScript (ES modules)** only. No framework, no bundler, no CSS framework, and
no runtime dependencies.

> **Current status: Phase 1 — foundation only.**
> This repository is not a finished storefront. It contains the shared layout,
> language foundation, accessible design tokens, Home, and 404 pages. Catalog,
> cart, checkout, authentication, admin, and Firebase are intentionally absent.

## Requirements

- Node.js 20 or newer (tested on Node.js 24).
- A modern browser with ES modules support.

No `npm install` is required. There are no packages to download.

## Run locally

```powershell
npm start
```

Then open <http://127.0.0.1:5173>.

Alternatively:

```powershell
node tools/dev-server.js
```

The server uses only Node.js built-ins and serves the project root. It returns
`404.html` with an HTTP 404 status for unknown paths. To use a different port:

```powershell
$env:PORT = 8080
npm start
```

The project must be served over HTTP. Opening the HTML files with `file://` will
break native ES module loading.

## Tests

```powershell
npm test
```

This runs Node's built-in test runner for the pure locale and dictionary
modules, plus static contract tests for both HTML pages (translation keys,
asset references, CSS order, script order, headings, ARIA targets). Browser
checks are documented in `docs/phase-1-qa.md`.

## Phase 1 structure

```text
.
├─ index.html                 # Home (Phase 1 foundation)
├─ 404.html                   # Not-found page
├─ css/
│  ├─ tokens.css              # PROVISIONAL design tokens
│  ├─ base.css                # Reset, typography, focus, accessibility
│  ├─ layout.css              # Header, navigation, hero, footer, error page
│  ├─ components.css          # Buttons, language switch, status panel
│  └─ rtl.css                 # Arabic typography and RTL exceptions
├─ js/
│  ├─ boot.js                 # Early progressive-enhancement flag
│  ├─ app.js                  # Shared entry point
│  ├─ core/
│  │  ├─ locale.js            # Pure locale helpers
│  │  └─ i18n.js              # Translation runtime and language switching
│  ├─ i18n/
│  │  ├─ ar.js                # Arabic UI strings
│  │  └─ en.js                # English UI strings
│  └─ ui/
│     ├─ header.js            # Mobile navigation and header behaviour
│     └─ footer.js            # Copyright year
├─ assets/                    # Reserved for approved brand assets
├─ docs/
│  ├─ architecture.md
│  └─ phase-1-qa.md
├─ tests/unit/                # Node built-in test runner
└─ tools/dev-server.js        # Dependency-free local server
```

Future Phase 3+ paths (`js/services/`, `js/data/`, `js/pages/`, `admin/`,
`rules/`) are deliberately not created yet. Empty placeholders would suggest
functionality that does not exist.

## Languages and direction

- Arabic is the default and initial language.
- English is available from the AR/EN control in the header.
- The active locale is stored under `rolla.locale` in `localStorage`.
- `<html lang>` and `<html dir>` are updated together (`ar` → `rtl`,
  `en` → `ltr`).
- All layout spacing uses logical properties, so one stylesheet serves both
  directions.
- If JavaScript is unavailable, the Arabic content and navigation still work;
  language switching does not.

To reset the language choice, clear the site's local storage or run this in the
browser console:

```js
localStorage.removeItem('rolla.locale');
```

## Provisional assets and content

No logo, brand palette, typeface, photography, product, price, or business
detail has been invented. Values marked `PROVISIONAL` in `css/tokens.css` are
neutral placeholders and must be replaced when the approved brand assets arrive.
The text lockups currently shown are typographic placeholders, not final logos.

## What is intentionally not included

- Firebase (no SDK, no configuration, no connection).
- Products, categories, prices, or sample business information.
- Cart, checkout, orders, authentication, account, admin, or CRUD.
- Analytics, marketing pixels, or third-party embeds.
- Service workers or offline caching.
- Deployment configuration.

## Security notes

- No secrets or credentials are present.
- `package.json` has zero dependencies.
- A restrictive Content Security Policy is set in both HTML pages.
- External links and third-party scripts are not used.
- Git ignores environment files, service-account files, and Firebase local
  state.

## Git

The repository is initialised locally. The initial commit contains only the
reviewed Phase 1 foundation.
