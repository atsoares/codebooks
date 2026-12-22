# Design System — Editorial Study & Publication UI

> **Canonical CSS Primitives:** `src/styles/design-system.css` (imported in `src/main.tsx` right after `tokens.css`).  
> **Rule:** Every new screen, modal, drawer, form, button, badge, or link MUST use these primitives. Never render unstyled native `<button>`, `<input>`, `<textarea>`, or `<dl>` elements.

---

## 1. Visual Identity & Surfaces

The product blends two deliberate atmospheres:
1. **The Study (Bookshelf):** Deep architectural forest-green (`#131c15` / `#233629`), warm walnut wood (`#5c3c24`), and brushed brass accents (`#e6d3ad` / `#c99738`).
2. **The Editorial Desk (Cover, Reader, Modals, Drawers):** Warm archival parchment (`#f4efe4` / `#faf6ee`), crisp book paper (`#fdfaf3`), rich espresso ink (`#221c15`), muted sepia secondary ink (`#6b5e4e`), and fine hairline rules (`rgba(58, 45, 28, 0.14)`).

---

## 2. Typography Tokens

- `--font-editorial` — Serif display & book prose (headings, book titles, chapter openings, forewords).
- `--font-body` — Clean sans-serif for controls, buttons, forms, and dense UI copy.
- `--font-mono` — Technical monospace for eyebrows, metadata, Git SHAs, repo slugs, and `.storybook.json` snippets.

---

## 3. Editorial Four-Pillar Accent Palette

Used consistently in the 4-Part Table of Contents and chapter eyebrows:
- **Part I · Architecture & Concepts:** `#1d4e89` (Archival Navy)
- **Part II · Features & Evolution:** `#246a49` (Botanical Emerald)
- **Part III · Decisions & Trade-Offs:** `#9a5b13` (Burnished Ochre)
- **Part IV · Gotchas & Lessons:** `#8c2f39` (Oxblood Crimson)

---

## 4. Canonical UI Primitives (`src/styles/design-system.css`)

| Primitive Class | Usage |
|---|---|
| `.ds-btn` + `.ds-btn-primary` | Primary high-contrast dark espresso action button (`#221c15` bg, `#faf6ee` ink). |
| `.ds-btn` + `.ds-btn-secondary` | Outlined warm-paper secondary button (`#fffdf9` bg, `#2b241c` ink, subtle border). |
| `.ds-btn` + `.ds-btn-ghost` | Low-emphasis transparent button with hover wash. |
| `.ds-btn-link` | Inline editorial text action (underlined serif/sans, zero box chrome). |
| `.ds-icon-btn` | Circular/square close (`✕`) or icon-only control with visible border on hover. |
| `.ds-pill` / `.ds-pill.is-active` | Choice chip / segmented toggle option (e.g. linen/leather/matte, font style). |
| `.ds-field` + `.ds-input` / `.ds-textarea` | Labeled form controls with focus ring (`rgba(180, 125, 30, 0.35)`). |
| `.ds-checkbox` | Aligned checkbox + editorial label row. |
| `.ds-stat-strip` | Clean horizontal metadata `<dl>` strip (zero browser default indentation). |
| `.ds-modal-backdrop` + `.ds-modal` | Accessible centered editorial dialog with header, scrollable body, and sticky footer. |
| `.ds-code-block` | Dark code container with wrapped text (`pre-wrap` / `break-word`) — zero horizontal overflow. |

---

## 5. Layout & Accessibility Invariants

- **Zero Horizontal Overflow:** Modals and code blocks must never cause horizontal scrollbars (`overflow-x: hidden`, `white-space: pre-wrap`, `overflow-wrap: anywhere`).
- **Sequential Book Numbering:** Chapters are ALWAYS sorted by Editorial Part (`I → II → III → IV`) **before** assigning chapter numbers (`01, 02, ...`) and page numbers.
- **Role-Gated Author Actions:** `.storybook.json` customization (`Customize Cover`) is displayed **only** when the authenticated user is the repository owner or a listed contributor/co-author.
