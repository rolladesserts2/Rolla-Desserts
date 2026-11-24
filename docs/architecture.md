# Phase 1 Architecture

## Scope

Phase 1 establishes a stable, accessible, bilingual foundation. It deliberately
stops before catalog, commerce, accounts, admin, and Firebase.

Authorised in this phase:

- Project scaffold and Git repository.
- CSS token, base, layout, component, and RTL layers.
- Shared header, primary navigation, footer, and page container.
- Arabic-first internationalisation with English switching.
- Home and 404 pages.
- Dependency-free local development server.
- Unit tests for pure locale and dictionary logic.

Explicitly excluded:

- Firebase SDK, configuration, Auth, Firestore, Storage, Hosting, and rules.
- Products, categories, prices, orders, cart, checkout, customers, messages, or
  admin functionality.
- Any content, logo, colour, font, or photograph attributed to the final brand.
- Any deployment or publication.

## CSS layers

Styles are loaded in this order:

1. `tokens.css` — colours, typography, spacing, radii, depth, motion, layers.
2. `base.css` — reset, document defaults, focus, reduced motion, utilities.
3. `layout.css` — containers, header, navigation, hero, footer, error page.
4. `components.css` — reusable buttons, language switch, status panel.
5. `rtl.css` — Arabic typography and genuine RTL exceptions only.

All normal layout uses CSS logical properties. `rtl.css` does not duplicate the
layout; it contains only direction-specific corrections.

### Provisional values

Every value in `tokens.css` is neutral and provisional. The file is the single
place to update when the approved brand palette, logo, and typography arrive.
No web font is downloaded, and no brand colour is claimed.

## JavaScript architecture

Phase 1 uses five small modules with a clear dependency direction:

```text
boot.js  → adds the `js` class before paint (classic script, no imports)

app.js
├─ core/i18n.js       → translation runtime, language switching
│  ├─ core/locale.js  → pure locale helpers
│  ├─ i18n/ar.js
│  └─ i18n/en.js
├─ ui/header.js       → mobile navigation, focus and scroll behaviour
└─ ui/footer.js       → dynamic year
```

Rules:

- No module outside a page entry touches Firebase. Phase 1 has no Firebase.
- Pure helpers stay DOM-free so they can be tested in Node.
- The mobile menu is progressive enhancement: without JavaScript, the nav stays
  visible and the toggle is hidden.
- The language switch updates `<html lang>`, `<html dir>`, all `data-i18n`
  text, translated attributes, and the document title in one operation.
- A `localechange` custom event keeps independent components in sync.

### Translation contract

- Keys are dot-separated paths in nested dictionaries (`nav.home`).
- Arabic is the fallback locale. Unknown keys render the key itself so missing
  translations are visible during development rather than silently empty.
- Text nodes use `textContent`, never `innerHTML`.
- Supported translated attributes: `data-i18n-content`,
  `data-i18n-aria-label`, `data-i18n-title`, `data-i18n-placeholder`.
- Both dictionaries must have identical key sets; a unit test enforces this.

## Accessibility

- Skip link to `#main`.
- Visible `:focus-visible` outlines.
- Mobile navigation manages `aria-expanded`, `inert`, Escape, focus return, and
  body scroll locking.
- `prefers-reduced-motion` disables non-essential transitions.
- Language control uses a labelled group with `aria-pressed`.
- No reliance on colour alone for state.
- Arabic and English have correct `lang` and `dir` attributes.

## Progressive enhancement

| Feature | Without JavaScript | With JavaScript |
| --- | --- | --- |
| Header and footer | Visible | Visible |
| Arabic content | Visible | Visible |
| Navigation | Visible, wrapped on mobile | Dismissible mobile panel |
| Language switch | Not functional | Functional |
| Mobile menu toggle | Hidden | Visible |

## Future integration guardrails

When Phase 3 begins, the following remain binding:

- Reuse the existing ROLLA Firebase project; never create a new one.
- Do not initialise Firebase or change production settings/rules without
  written authorisation.
- Keep raw Firestore documents behind a mapping layer.
- Treat client-side validation as UX only; never as an order-security control.
- Keep orders in `pending_review` until an administrator recomputes totals.
- Draft, emulate, and review Security Rules before any production deployment.

## Reserved paths (not created in Phase 1)

```text
admin/          guarded administration pages
js/config/      public Firebase configuration (Phase 3+)
js/data/        schema adapters and view models
js/pages/       page controllers
js/services/    catalog, orders, auth, messages, settings
rules/          draft Firestore/Storage rules and emulator tests
```

They are documented here so the transition to Phase 2/3 is predictable without
shipping empty placeholder files.
