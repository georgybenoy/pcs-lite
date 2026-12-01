# PCS Lite

**PCS Lite** is a browser-based product customization studio for designing custom T-shirts, hoodies, and tote bags. Everything runs directly in your browser using React, TypeScript, the HTML Canvas API, and IndexedDB — with no backend server, database, or user accounts required.

- **Live Studio**: https://georgybenoy.github.io/pcs-lite/
- **Repository**: https://github.com/georgybenoy/pcs-lite

---

## What You Can Do

1. **Browse the Product Catalog**  
   Filter blank T-shirts, hoodies, and tote bags by category and preview fabric colorways directly on each card.
2. **Inspect Garment Specifications**  
   Check fabric weight (GSM), material, fit, printable area size (in cm), and recommended artwork resolution before opening the editor.
3. **Design Directly on the Canvas**  
   - **Upload multiple images** (`PNG`, `JPEG`, `WebP`, or `SVG`, up to `15 MB` each) via drag-and-drop or file picker.
   - **Add & style text layers** with custom text, font family, size, weight, color, and alignment.
   - **Move, resize, and rotate** any element directly on the canvas using mouse, touch, or arrow keys. Elements stay safely inside the printable area.
   - **Manage layers**: reorder layers forward/backward, hide/show, rename, or delete.
   - **Undo & Redo** (`Ctrl+Z` / `Ctrl+Y`) across colorway switches, layer edits, text updates, and canvas transforms.
4. **Save & Reopen Drafts Locally**  
   Projects and uploaded graphics are stored privately in your browser's **IndexedDB**, so refreshing or reopening a draft restores your full editable design.
5. **Export a Clean PNG**  
   Download an `800 × 960 px` PNG of the garment and visible design layers — excluding print guides and selection handles, with a transparent background outside the garment.

---

## How It Works (Zero-Backend Architecture)

| Part | Technology | Purpose |
| :--- | :--- | :--- |
| **UI & State** | React 18 + TypeScript | Modular gallery, product inspector, and studio workspace |
| **Image Compositing** | HTML Canvas API | Tints static SVG mockups, clips artwork to print zones, and renders PNG exports |
| **Local Storage** | IndexedDB (`idb`) | Persists uploaded image blobs and multi-layer project drafts in the browser |
| **Routing** | Hash URLs (`#/`) | Enables deep links and page refreshes on GitHub Pages without server rewrites |
| **Hosting** | GitHub Pages + Actions | Builds and publishes the static `dist/` bundle automatically on push to `main` |

---

## Project Layout

```text
pcs-lite/
├── .github/workflows/deploy.yml   # GitHub Actions workflow for GitHub Pages
├── public/
│   ├── .nojekyll                  # Ensures GitHub Pages serves static files directly
│   ├── favicon.svg
│   └── mockups/                   # Static SVG templates (tees, hoodies, totes)
├── scripts/
│   └── e2e-browser.mjs            # Headless Chromium end-to-end QA suite
├── src/
│   ├── components/                # Gallery, selection screen, canvas, layer & text panels
│   ├── data/products.ts           # Product catalog definitions & print-zone bounds
│   ├── services/
│   │   ├── canvasCompositor.ts    # Garment tinting, layer rendering & PNG export
│   │   ├── history.ts             # Immutable undo/redo stack & layer ordering
│   │   ├── storage.ts             # IndexedDB wrapper & file/project validation
│   │   └── transformEngine.ts     # Hit-testing, resize/rotate math & boundary clamping
│   ├── styles/                    # Design tokens & responsive layout CSS
│   ├── test/                      # Vitest unit & component tests
│   └── utils/router.ts            # Hash-based client router
├── ARCHITECTURE.md                # Technical design details
└── DEPLOYMENT.md                  # GitHub Pages setup instructions
```

---

## Running Locally

Requires **Node.js 20+** and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run test        # Vitest unit & UI tests (29 tests)
npm run build       # Production build into dist/ (/pcs-lite/ base path)
npm run preview     # Preview the production build locally
npm run test:e2e    # Real-browser Chromium QA against vite preview
```

---

## Further Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Compositing pipeline, IndexedDB schema, and future roadmap.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — How GitHub Pages and GitHub Actions deployment are configured.
