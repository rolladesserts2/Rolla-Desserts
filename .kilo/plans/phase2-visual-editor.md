# Phase 2: Odoo-Style In-Place Visual Editor

## Objective
Build an in-place visual editor that appears when an authenticated owner visits any public page. The editor provides a left sidebar with three tabs (Blocks, Customize, Theme) and allows drag-and-drop page building, inline editing, and design customization — all without leaving the current page.

## Scope Boundaries
- **Do not change** the approved public design (colors, fonts, layout, components).
- **Only owners** (adminUsers role `owner`, `active: true`) see the Edit button and can enter edit mode.
- Changes are **draft-only** until explicit Publish; visitors always see published content.
- Use existing stack: vanilla JS modules, Tailwind via CDN, Firestore for content, existing CSS.
- No new frameworks (no React, Vue, Alpine, etc.).

## Architecture Overview

### New Modules (under `js/ui/editor/`)
```
js/ui/editor/
├── editorShell.js        # Entry point, initializes sidebar, tabs, mode toggle
├── blocksPanel.js        # Blocks tab: tile grid, drag source, drop zones
├── customizePanel.js     # Customize tab: contextual property editors
├── themePanel.js         # Theme tab: colors, fonts, layout, languages
├── mediaDialog.js        # Media picker: Upload / URL / Library tabs
├── selectionOverlay.js   # Element outline, mini toolbar, drag handles
├── history.js            # Undo/redo stack (session only)
├── autosave.js           # 30s debounced draft save to Firestore
└── utils.js              # Shared helpers (DOM, data-edit attributes, i18n)
```

### Content Store Updates (`js/store/content.js`)
- `loadDraftContent()` / `saveDraft()` / `publishContent()` already exist.
- Add `getEditableContent()` returning a normalized, editable tree with `data-edit-id` and `data-edit-type` on every node.
- Ensure empty database initializes from bundled default content (`js/rolla-data.js`).

### Security (Firestore Rules)
- `storeSettings/site` — public read, owner write (publish).
- `storeSettings/siteDraft` — owner read/write only.
- Rules already defined in `docs/firebase-setup.md`; do not weaken.

### HTML Markup
- Add `data-edit-id="..."` and `data-edit-type="section|column|text|image|button|product|hero|featured|..."` to every editable node in `index.html`, `ar.html`, `menu.html`, `menu-ar.html`, `available.html`, `available-ar.html`.
- Edit button: floating pencil (already exists as `#ownerEditButton`); repurpose to toggle edit mode instead of linking to `owner.html`.

## Detailed Spec

### 1. Editor Shell (`editorShell.js`)
- **Trigger**: Owner clicks floating Edit button → `document.body.classList.add('edit-mode')`.
- **Layout**:
  - Left sidebar: fixed, 270px, dark (`bg-zinc-950`), z-index 200.
  - Right content: `margin-left: 270px`, full height, scrollable.
  - Arabic: sidebar stays left (not RTL-flipped).
- **Top bar**: Save (green, dropdown with Publish), Discard, Undo, Redo, Preview toggle (mobile/desktop iframe).
- **Tabs**: Blocks | Customize | Theme (horizontal pills).
- **State**: `editMode: boolean`, `selectedElement: HTMLElement|null`, `dirty: boolean`.
- **Events**: `editor:modechange`, `editor:selectionchange`, `editor:save`, `editor:publish`, `editor:discard`.

### 2. Blocks Panel (`blocksPanel.js`)
- **Sections**:
  - Layout: Columns (1/2/3/4), Grid, Container.
  - Content: Hero/Intro, Text, Image, Video, Divider, Spacer, Button, Icon, Badge, Alert, Card, Accordion, Blockquote, Progress bar, Rating, Share, Social links, Countdown, Map, Newsletter.
  - Dynamic: Featured Products, Products Grid, Category Tabs, Reviews, Team, Gallery, FAQ, Banner, Events, Contact Form, Social Feed.
- **Tile**: icon (SVG), label, `data-block-type`.
- **Drag**: HTML5 Drag API. On `dragstart`, set `dataTransfer.setData('application/x-rolla-block', type)`.
- **Drop zones**: Highlight sections/columns with `drop-zone-active` class on `dragover`. Insert at cursor position.
- **Inner content**: Droppable into columns only.

### 3. Customize Panel (`customizePanel.js`)
- **Selection**: Click any `[data-edit-id]` → outline (2px solid brand), floating mini toolbar (duplicate, delete, move up/down, settings).
- **Sidebar content** (contextual):
  - **Section**: Background (color picker, image picker via mediaDialog, gradient), Padding (T/R/B/L), Width (boxed/full), Alignment, Visibility (desktop/tablet/mobile checkboxes), Duplicate, Delete, Move up/down.
  - **Column**: Size (flex basis), Background, Border (width, color, radius), Shadow, Animation (fade, slide, none).
  - **Text**: Inline `contenteditable="true"` on the page. Floating toolbar: Font size, Bold, Italic, Underline, Color, Link (page picker + URL), Alignment.
  - **Button**: Type (primary/ghost/amber), Size (sm/md/lg), Shape (rounded/pill/square), Animation, Label, Link (page picker + URL), Icon.
  - **Image**: Click → mediaDialog. Options: Alt text, Size (auto/cover/contain), Shape (rounded/square/circle), Filter (grayscale/sepia/none), Link.
  - **Featured Products**: Product picker (searchable multi-select from catalog), drag to reorder, save to `featuredProductIds` array only.
  - **Product Card**: Visibility toggle, quick edit link to product manager.

### 4. Theme Panel (`themePanel.js`)
- **Colors**: Primary, Secondary, Accent, Background, Surface, Text, Border — live preview, saved to `ui.{en,ar}.theme.colors`.
- **Fonts**: Heading font, Body font, Button font — Google Fonts picker + system fallback.
- **Buttons**: Default style (rounded/pill), default size, hover animation.
- **Layout**: Boxed (max-width) vs Full width, container padding.
- **Background**: Solid, gradient, pattern (subtle), image.
- **Languages**: Enable/disable EN/AR, default language.

### 5. Media Dialog (`mediaDialog.js`)
- **Tabs**: Upload | URL | Library.
- **Upload**: Drag-and-drop zone, multiple files, client-side compression (max 1920px, 85% quality), upload to Firebase Storage (or Cloudinary — owner decides). Show progress, on success return download URL.
- **URL**: Input + preview, validate image MIME via `HEAD` or `fetch`.
- **Library**: Grid of previously uploaded assets (from Firestore `media` collection or Storage list). Click to select.
- **Return**: `{ url, alt, width, height }` to caller.

### 6. Selection Overlay (`selectionOverlay.js`)
- **Outline**: `::before` pseudo-element on selected node (2px solid `var(--brand)`, border-radius inherited).
- **Mini toolbar**: Fixed to top-right of selected element (duplicate, delete, move up/down, settings → opens Customize tab).
- **Drag handle**: 6-dot grip on left edge of sections/columns for reordering.
- **Keyboard**: Escape to clear selection, Arrow keys to navigate siblings.

### 7. History (`history.js`)
- **Stack**: Array of content snapshots (JSON). Max 50 entries.
- **Push**: On any mutable action (block add, property change, text edit, reorder, delete).
- **Undo/Redo**: Buttons in top bar, `Ctrl+Z` / `Ctrl+Shift+Z`.
- **Session only**: Cleared on page reload or mode exit.

### 8. Autosave (`autosave.js`)
- **Interval**: 30 seconds debounced.
- **Condition**: `dirty === true && editMode === true`.
- **Action**: `saveDraft(content, user)` → update `dirty = false`, show toast "Draft auto-saved".
- **Error**: Toast "Autosave failed", retry next interval.

### 9. Content Initialization
- If `storeSettings/site` and `siteDraft` are empty → initialize from `js/rolla-data.js` (categories, dishes, heroSlides, ui) + default `featuredProductIds: []`.
- `normalizeContent()` already handles this; ensure `featuredProductIds` default is `[]`.

### 10. Edit Button Repurpose
- `#ownerEditButton` (floating pencil) currently links to `owner.html#editor`.
- Change: `href="#"`, `onclick="toggleEditMode()"`.
- Only visible when `isOwner === true` (already handled by `owner-button.js`).

## Implementation Steps

### Step 1: Plan & Scaffold
- [ ] Create this plan file.
- [ ] Scaffold `js/ui/editor/` directory with empty module files.
- [ ] Update `css/rolla.css` with edit-mode styles (sidebar, outline, drop zones, toolbar).

### Step 2: Editor Shell & Mode Toggle
- [ ] `editorShell.js`: init, mode toggle, sidebar DOM, tab switching, top bar actions.
- [ ] Wire Edit button to `editorShell.toggle()`.
- [ ] Add `data-edit-id`/`data-edit-type` to all editable nodes in HTML templates.

### Step 3: Blocks Panel
- [ ] Tile grid with categories.
- [ ] Drag source + drop zone highlighting.
- [ ] Insert block HTML templates (sections, columns, inner blocks).
- [ ] Each inserted node gets unique `data-edit-id` and `data-edit-type`.

### Step 4: Selection & Customize Panel
- [ ] Click to select → outline + mini toolbar.
- [ ] Contextual property forms in sidebar.
- [ ] Inline text editing with floating toolbar.
- [ ] Section/column/image/button/featured-products editors.

### Step 5: Media Dialog
- [ ] Three tabs: Upload, URL, Library.
- [ ] Firebase Storage upload (or Cloudinary config).
- [ ] Return URL to caller.

### Step 6: Theme Panel
- [ ] Color pickers, font selectors, layout toggles.
- [ ] Live preview on page (CSS custom properties).

### Step 7: History & Autosave
- [ ] Undo/redo stack.
- [ ] 30s autosave to Firestore draft.

### Step 8: Save / Publish / Discard
- [ ] Save → `saveDraft()`.
- [ ] Publish → `publishContent()`.
- [ ] Discard → reload from latest draft/published.

### Step 9: Content Initialization & Empty DB Handling
- [ ] Ensure `normalizeContent` provides defaults.
- [ ] Seed script or first-load logic.

### Step 10: Testing & Polish
- [ ] Test EN/AR pages.
- [ ] Test drag-drop, inline edit, image upload, featured products.
- [ ] Verify Firestore rules block non-owners.
- [ ] Run `node --check` on all new modules.
- [ ] Lint if available.

## File Inventory (New)
```
js/ui/editor/
├── editorShell.js
├── blocksPanel.js
├── customizePanel.js
├── themePanel.js
├── mediaDialog.js
├── selectionOverlay.js
├── history.js
├── autosave.js
└── utils.js
```

## File Inventory (Modified)
```
index.html, ar.html, menu.html, menu-ar.html, available.html, available-ar.html
  → add data-edit-id / data-edit-type attributes
js/store/content.js
  → ensure featuredProductIds default, getEditableContent()
js/ui/ownerPage.js
  → maybe deprecate in favor of in-place editor (keep for now)
css/rolla.css
  → edit-mode styles
```

## Acceptance Criteria
1. Owner visits any page → floating Edit button visible.
2. Click Edit → sidebar opens, page usable on right.
3. Blocks tab → drag Hero, Text, Image, Featured Products onto page → inserts correctly.
4. Click any element → outline + mini toolbar → Customize tab shows relevant options.
5. Edit text inline → changes reflect immediately.
6. Click image → media dialog → upload/URL/library → image replaces.
7. Featured Products block → pick products, reorder, save → `featuredProductIds` updated.
8. Theme tab → change primary color → live preview → save → persists in draft.
9. Save → draft written to Firestore. Publish → live site updated. Discard → reverts.
10. Autosave every 30s when dirty.
11. Undo/Redo works within session.
12. Non-owner never sees Edit button or edit mode.
13. Empty DB initializes from bundled data without crash.
14. All new JS passes `node --check`.
15. No changes to approved public design when edit mode is off.

## Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| Drag-and-drop conflicts with existing click handlers | Use `data-edit-mode` guard; disable page links in edit mode. |
| Large content trees cause slow autosave | Debounce 30s, only save dirty flag, batch writes. |
| Image upload fails (Storage not configured) | Fallback to URL-only mode; show warning in media dialog. |
| RTL layout breaks sidebar | Force sidebar `left: 0` via CSS `!important` in edit mode. |
| Concurrent edits (multiple owners) | Last-write-wins on draft; show conflict toast if `updatedAt` changed. |

## Timeline Estimate
- Scaffold + Shell: 2-3 hours
- Blocks + Drop zones: 3-4 hours
- Selection + Customize: 4-5 hours
- Media Dialog: 2-3 hours
- Theme Panel: 2-3 hours
- History + Autosave + Save/Publish: 2-3 hours
- HTML markup + Testing: 3-4 hours
**Total: ~20-25 hours**

---

**Next Action**: Create scaffold files and begin Step 1 implementation.