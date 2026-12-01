# Architecture — PCS Lite (Phase 1)

## Design Constraints

PCS Lite executes 100% inside the user's browser:
- No backend runtime, database server, job queue, or external REST/GraphQL APIs.
- No user accounts or authentication flows.
- Static garment mockups are bundled under `public/mockups/*.svg` and loaded relative to Vite's `import.meta.env.BASE_URL`.
- User-uploaded artwork and saved project drafts live exclusively in browser IndexedDB.

## Directory Structure

```text
pcs-lite/
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD build & deploy workflow
├── public/
│   ├── .nojekyll                  # Prevents Jekyll processing on GitHub Pages
│   └── mockups/                   # Static SVG garment & carryall templates
├── src/
│   ├── components/
│   │   ├── CustomizationWorkspace.tsx
│   │   ├── EditorToolbar.tsx
│   │   ├── Header.tsx
│   │   ├── ImageUploadControl.tsx
│   │   ├── ProductCanvas.tsx
│   │   ├── ProductCard.tsx
│   │   ├── ProductGallery.tsx
│   │   ├── ProductSelectionScreen.tsx
│   │   └── ProductThumbnail.tsx
│   ├── data/
│   │   └── products.ts            # Static catalog metadata & print-zone geometry
│   ├── services/
│   │   ├── canvasCompositor.ts    # Offscreen garment tinting, print clipping & PNG export
│   │   └── storage.ts             # IndexedDB wrapper (idb) for artworks & projects
│   ├── styles/
│   │   ├── tokens.css             # Neutral palette, spacing, typography variables
│   │   └── global.css             # Responsive layouts & component styles
│   ├── test/
│   │   ├── App.test.tsx
│   │   ├── canvasCompositor.test.ts
│   │   ├── catalog.test.ts
│   │   ├── setup.ts
│   │   └── storage.test.ts
│   ├── types/
│   │   ├── customization.ts       # StoredArtwork, SavedProject, AppRoute
│   │   └── product.ts             # Product, ProductColorway, PrintArea
│   ├── utils/
│   │   └── router.ts              # Hash-based router (#/, #/product/:id, #/studio/:id)
│   ├── App.tsx
│   └── main.tsx
├── ARCHITECTURE.md
├── DEPLOYMENT.md
├── README.md
├── index.html
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Canvas Compositing Pipeline

`src/services/canvasCompositor.ts` renders product previews onto an HTML `<canvas>` element without server-side image processing:

1. **Background Fill**: Paints the studio mat (`#F4F4F1`) onto the target canvas.
2. **Garment Colorway Tinting (Offscreen Canvas)**:
   - Draws the neutral white static mockup SVG onto an offscreen canvas.
   - Uses `globalCompositeOperation = 'source-in'` with the selected colorway hex to mask the fabric silhouette.
   - Uses `globalCompositeOperation = 'multiply'` with the mockup SVG again so seams, collars, hoods, and shading modulate the colorway naturally.
3. **Print Zone Clipping & Artwork Placement**:
   - Converts normalized `PrintArea` coordinates (`0..1`) into canvas pixel coordinates via `computePrintRect`.
   - Fits the uploaded artwork inside the print box proportionally using `computeArtworkRect` and the user's `artworkScale` factor, clipped cleanly to the printable boundary.
4. **Registration Guide & Export**:
   - Optionally overlays dashed registration boundaries and physical centimeter dimensions (`showPrintArea`).
   - Exports the composed canvas as a downloadable PNG via `canvas.toBlob(..., 'image/png')`.

## IndexedDB Persistence Schema

Managed by `src/services/storage.ts` using `idb` (`pcs-lite-db`, version `1`):

- **`artworks` store** (`keyPath: 'id'`, index `by-createdAt`):
  Stores uploaded `Blob` binaries alongside validated metadata (`name`, `mimeType`, `sizeBytes`, `width`, `height`, `createdAt`).
- **`projects` store** (`keyPath: 'id'`, index `by-updatedAt`):
  Stores lightweight project drafts (`productId`, `colorwayId`, `artworkId`, `artworkScale`, `showPrintArea`, `updatedAt`).

## Client-Side Routing

`src/utils/router.ts` uses hash URLs (`#/`, `#/?category=hoodies`, `#/product/classic-crew-tee`, `#/studio/classic-crew-tee?color=slate-navy`) so deep links and page reloads work on GitHub Pages with zero server-side rewrite rules.

## Planned Future Phases (Remaining Work)

Phase 1 intentionally establishes the foundation, catalog, selection flow, storage layer, and basic workspace without prematurely building the full vector/layer editor. Future phases can build on this foundation:
- **Phase 2**: Interactive drag-to-reposition, corner resize handles, rotation, and alignment snapping on the canvas.
- **Phase 3**: Multi-layer stack (multiple graphics + custom text layers with font/color/spacing controls) and undo/redo command history.
- **Phase 4**: Front/back product view switching and print-ready artwork-only export sheets.
