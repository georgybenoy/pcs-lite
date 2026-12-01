# PCS Lite

PCS Lite is a completely client-side Product Customization System built with React, TypeScript, Vite, the HTML Canvas API, and IndexedDB. It runs entirely inside the browser with no backend server, database service, or external API dependencies, and is configured for static deployment on GitHub Pages.

## Phase 1 Scope

- **Product Gallery**: Filterable catalog featuring sample T-shirts, hoodies, and tote bags with live colorway swatch previews.
- **Product Selection Screen**: Detailed garment specifications (fabric weight, material, fit, print area dimensions, recommended artwork resolution) and colorway inspection prior to entering the workspace.
- **Customization Workspace**: Large HTML `<canvas>` product mockup preview, client-side artwork upload control, and a basic editor toolbar (colorway switcher, scale adjustment, print boundary guide toggle, IndexedDB draft saving, and PNG preview export).
- **Client-Side Persistence**: Uploaded artwork binaries and saved project drafts are stored locally in the browser using IndexedDB via `idb`.
- **Static Deployment Readiness**: Hash-based routing (`#/`), `.nojekyll`, Vite `base: '/pcs-lite/'` build configuration, and a GitHub Actions Pages workflow.

## Technology Stack

- React 18 + TypeScript (strict mode)
- Vite + Vitest + Testing Library
- HTML Canvas API (`2D` offscreen tinting & compositing)
- IndexedDB (`idb`)
- Plain CSS with design tokens (`src/styles/tokens.css`, `src/styles/global.css`)

## Local Development

```bash
npm install
npm run dev
```

## Verification Scripts

```bash
npm run typecheck
npm run test
npm run build
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Client-side module layout, Canvas compositing pipeline, IndexedDB schema, and Phase 2+ roadmap.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — GitHub Pages configuration and GitHub Actions deployment guide.
