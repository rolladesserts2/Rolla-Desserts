# Phase 1 Plan: Public Website Page Restructure

## Current State Analysis

### Existing Architecture
- **Two bilingual homepages**: `index.html` (EN, dark/Tailwind) + `ar.html` (AR, RTL/different CSS)
- **Shared menu data**: `js/rolla-data.js` — 30 dishes across 5 categories (Rolls, Pancakes, Crepes, Waffles, Shakes)
- **Owner dashboard**: `owner.html` with product CRUD, orders, draft/publish content editor
- **Firebase**: Auth, Firestore (users, products, categories, orders, storeSettings)
- **Cart**: localStorage-based, shared across pages

### Key Data Structures
```javascript
// js/rolla-data.js (bundled defaults, also synced from Firestore storeSettings/site)
ROLLA_DATA = {
  categories: [{ id, emoji, name: {en, ar}, tagline: {en, ar} }], // 5 categories
  dishes: [{ id, category, price, img, img2, name: {en, ar}, desc: {en, ar}, ingredients: {en, ar} }], // 30 dishes
  heroSlides: [{ dishId, tag: {en, ar}, desc: {en, ar} }], // 4 slides
  ui: { en: {...}, ar: {...} } // all UI strings
}
```

### Current Problems for Phase 1
1. **Full menu embedded in homepage** — both `index.html` and `ar.html` render all categories/dishes in `#menu` section
2. **No separate Menu page** — catalog should be on its own page
3. **No "Available Now" page** — need products filtered by availability
4. **No "Featured Products" section on homepage** — owner should select subset of products
5. **Products.html exists but uses different CSS/JS stack** — `products.html` uses `js/app.js` + `css/tokens.css` etc., not the ROLLA stack

---

## Phase 1 Goals

1. **Create `menu.html` / `menu-ar.html`** — full catalog page with category tabs, search, filter, product modal
2. **Create `available.html` / `available-ar.html`** — shows only products with `available: true`
3. **Refactor homepage** — remove full menu, add **Featured Products** section (owner-selectable subset)
4. **Unify product data** — single source of truth via `ROLLA_DATA` + Firestore `storeSettings/site.content.dishes`
5. **Preserve bilingual support** — both EN and AR versions of each new page
6. **Maintain cart/checkout flow** — no breaking changes to `cart.html`, `checkout.html`

---

## Data Model Changes

### Product Record (extends existing)
```javascript
{
  id: "lotus-bomb-roll",
  category: "rolls",
  price: 195,
  img: "assets/images/rolla/rolls-lotus-bomb.jpg",
  img2: "assets/images/rolla/rolls-kinder-bueno.jpg",
  name: { en: "Lotus Bomb Roll", ar: "لوتس بومب رول" },
  desc: { en: "...", ar: "..." },
  ingredients: { en: "...", ar: "..." },
  // NEW fields for Phase 1:
  available: true,      // "Available Now" page filter
  visible: true,        // general catalog visibility
  featured: false,      // homepage Featured Products section
  featuredOrder: 0,     // sort order within featured
  sku: "ROLL-001"       // optional internal identifier
}
```

### Category Record (extends existing)
```javascript
{
  id: "rolls",
  emoji: "🍥",
  name: { en: "Rolls", ar: "رول" },
  tagline: { en: "...", ar: "..." },
  // NEW:
  description: { en: "", ar: "" },    // category page description
  image: "assets/images/categories/...", // category hero image
  sortOrder: 0,                        // tab order
  visible: true                        // show in navigation
}
```

### Homepage Content (storeSettings/site.content)
```javascript
{
  heroSlides: [...],
  featuredProductIds: ["lotus-bomb-roll", "pistachio-kunafa-crepe", ...], // refs to dishes
  featuredTitle: { en: "Chef's Picks", ar: "اختيارات الشيف" },
  featuredSubtitle: { en: "...", ar: "..." },
  ui: { en: {...}, ar: {...} }
}
```

### Firestore Collections (no new collections in Phase 1)
- `storeSettings/site` — published content (includes `featuredProductIds`)
- `storeSettings/siteDraft` — draft content
- Products remain in `ROLLA_DATA` + synced to `storeSettings/site.content.dishes`

---

## Implementation Steps

### Step 1: Create Shared Product Data Module
**File:** `js/data/catalog.js` (new)
- Single source of truth for product/category data
- Reads from `window.ROLLA_DATA` (bundled) + Firestore `storeSettings/site` (published)
- Exports: `getAllProducts()`, `getAvailableProducts()`, `getFeaturedProducts()`, `getCategories()`, `getProduct(id)`, `filterProducts({category, query, availableOnly, featuredOnly})`, `sortProducts(items, sortBy)`

### Step 2: Create `menu.html` (English) and `menu-ar.html` (Arabic)
**Structure:**
- Hero section with page title
- Search input + category filter dropdown + sort dropdown
- Category tabs (sticky, scroll-spy)
- Product grid per category (responsive)
- Product detail modal (reuses existing modal markup from index.html)
- Footer

**JS:** `js/pages/menuPage.js` (new module)
- Uses `catalog.js` for data
- Renders category tabs + product grids
- Handles search/filter/sort
- Opens product modal → add to cart

### Step 3: Create `available.html` / `available-ar.html`
**Structure:**
- Simpler: no category tabs, just filtered grid of available products
- Same search/filter/sort controls
- Product modal reuse
- "Available Now" badge on each card

**JS:** `js/pages/availablePage.js` (new)

### Step 4: Refactor Homepage (`index.html` + `ar.html`)
**Changes:**
- Remove `#menu` section (full catalog) entirely
- Add `#featured` section after hero:
  - Section title/subtitle (editable via owner dashboard)
  - Product grid of `featuredProductIds` (max configurable, default 6)
  - "View Full Menu" CTA → links to `menu.html`
- Keep `#order` (contact) section
- Update nav: Home | Menu | Available Now | Contact | Account

### Step 5: Update Owner Dashboard (`owner.html` + `js/ui/ownerPage.js`)
**New capabilities in Website Editor tab:**
- **Homepage editor section**: manage `featuredProductIds` (multi-select from product list), edit featured title/subtitle, toggle section visibility
- **Menu page editor**: category management (already exists), product management (already exists)
- **Available Now**: no separate editor needed (uses product `available` flag)

### Step 6: Update Navigation & Routing
- Add "Menu" and "Available Now" links to all page headers (index, ar, menu, available, cart, account, owner)
- Ensure language switching works between EN/AR counterparts

### Step 7: Testing & Validation
- Run `npm test` (existing unit tests + new page contract tests)
- `node --check` on all JS files
- W3C HTML validation on new pages
- Lighthouse accessibility/SEO on new pages
- Verify cart flow: menu → modal → cart → checkout still works
- Verify owner dashboard draft/publish still works

---

## Files to Create

| File | Purpose |
|------|---------|
| `js/data/catalog.js` | Shared product/category data API |
| `js/pages/menuPage.js` | Menu page controller |
| `js/pages/availablePage.js` | Available Now page controller |
| `menu.html` | English full menu page |
| `menu-ar.html` | Arabic full menu page |
| `available.html` | English Available Now page |
| `available-ar.html` | Arabic Available Now page |

## Files to Modify

| File | Changes |
|------|---------|
| `index.html` | Remove menu section, add featured section, update nav |
| `ar.html` | Same as index.html |
| `js/rolla-data.js` | Add `available`, `visible`, `featured`, `featuredOrder`, `sku` to each dish |
| `js/ui/ownerPage.js` | Add featured products management in editor |
| `js/store/content.js` | Normalize `featuredProductIds` in content |
| `css/rolla.css` | Add featured section styles, ensure menu/available page styles work |

---

## Migration Strategy

1. **Backward compatible**: Existing `ROLLA_DATA` dishes get new fields with sensible defaults (`available: true`, `visible: true`, `featured: false`)
2. **No data loss**: All 30 existing dishes preserved
3. **Owner dashboard**: After deploy, owner edits `featuredProductIds` in Website Editor → Save Draft → Publish
4. **Firestore rules**: No changes needed in Phase 1 (uses existing `storeSettings`)

---

## Validation Checklist (Phase 1 Complete When)

- [ ] `menu.html` and `menu-ar.html` load, show all 5 categories with 6 products each
- [ ] Search, category filter, and sort work on menu page
- [ ] Product modal opens, shows correct data, "Add to Cart" works
- [ ] `available.html` shows only products with `available: true`
- [ ] Homepage shows Featured Products section with owner-selected products
- [ ] Owner can manage featured products in Website Editor (select, reorder, edit title)
- [ ] Draft/Publish workflow works for featured products
- [ ] Cart and checkout flow unchanged
- [ ] All existing tests pass (`npm test`)
- [ ] No JS syntax errors (`node --check js/**/*.js`)
- [ ] New pages pass HTML validation
- [ ] Arabic RTL and English LTR both work correctly

---

## Out of Scope for Phase 1

- Visual/inline editor (Phase 3+)
- Media library / image upload (Phase 5)
- Product variations/options (Phase 4)
- Global design tokens / style system (Phase 5)
- Version history / undo-redo (Phase 5)
- Password-protected pages (requires backend)
- New Firestore collections or security rules changes