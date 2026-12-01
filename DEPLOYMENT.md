# Deployment — GitHub Pages

PCS Lite is designed to deploy directly to GitHub Pages as a static bundle with no backend infrastructure.

## Configuration Summary

1. **Vite Base Path (`vite.config.ts`)**:
   Production builds automatically set `base` to `/pcs-lite/` (or `process.env.VITE_BASE_PATH` if overridden). All static mockup assets under `public/mockups/` are resolved via `import.meta.env.BASE_URL`.
2. **Jekyll Bypass (`public/.nojekyll`)**:
   Vite copies `public/.nojekyll` directly into `dist/.nojekyll` during `npm run build` so GitHub Pages serves all static files without Jekyll interference.
3. **Zero-Rewrite Hash Routing (`src/utils/router.ts`)**:
   Navigation uses `window.location.hash` (`#/`, `#/product/:id`, `#/studio/:id`) so refreshing any view on GitHub Pages never triggers a 404.
4. **GitHub Actions Workflow (`.github/workflows/deploy.yml`)**:
   On pushes to `main` (or manual `workflow_dispatch`), the workflow runs `npm ci`, `npm run typecheck`, `npm run test`, `npm run build`, and publishes `./dist` via `actions/deploy-pages`.

## Manual Steps to Publish

1. Push the repository to GitHub under a repository named `pcs-lite` (if you use a different repository name, update `VITE_BASE_PATH` in `.github/workflows/deploy.yml` and `vite.config.ts`).
2. In the GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` or trigger the **Deploy PCS Lite to GitHub Pages** workflow from the **Actions** tab.
5. Access the deployed studio at `https://<your-username>.github.io/pcs-lite/`.

## Local Production Preview

```bash
npm run build
npm run preview
```

Vite Preview will serve the built `/pcs-lite/` bundle locally for final verification before pushing.
