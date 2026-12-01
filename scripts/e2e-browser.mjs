import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

async function loadPlaywright() {
  const candidates = [
    'playwright',
    path.join(
      process.env.APPDATA || '',
      'npm',
      'node_modules',
      '@playwright',
      'cli',
      'node_modules',
      'playwright'
    ),
    path.join(
      process.env.LOCALAPPDATA || '',
      'npm-cache',
      '_npx',
      'e41f203b7505f1fb',
      'node_modules',
      'playwright'
    ),
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      return require(candidate);
    } catch {
      // try next candidate
    }
  }
  throw new Error('Playwright runtime could not be located on this machine.');
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server not listening yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms at ${url}`);
}

async function launchBrowser(playwright) {
  const msPlaywrightDir = path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright'
  );
  try {
    const entries = await fs.readdir(msPlaywrightDir);
    const chromiumDir = entries
      .filter((name) => name.startsWith('chromium-'))
      .sort()
      .pop();
    if (chromiumDir) {
      const exePath = path.join(
        msPlaywrightDir,
        chromiumDir,
        'chrome-win64',
        'chrome.exe'
      );
      await fs.access(exePath);
      return await playwright.chromium.launch({
        headless: true,
        executablePath: exePath,
      });
    }
  } catch {
    // Fallback to installed browser channels below
  }

  for (const channel of ['chrome', 'msedge']) {
    try {
      return await playwright.chromium.launch({ headless: true, channel });
    } catch {
      // try next channel
    }
  }

  return await playwright.chromium.launch({ headless: true });
}

async function run() {
  const playwright = await loadPlaywright();
  const port = 4179;
  const baseUrl = `http://127.0.0.1:${port}/pcs-lite/`;

  const previewProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    }
  );

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pcs-lite-e2e-'));
  let browser;

  try {
    await waitForServer(baseUrl);
    browser = await launchBrowser(playwright);

    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    const pageErrors = [];
    const consoleErrors = [];
    const failedResponses = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Open product gallery
    console.log('1. Opening product gallery...');
    const response = await page.goto(baseUrl, { waitUntil: 'networkidle' });
    console.log('HTTP status:', response?.status(), 'URL:', page.url());
    if (pageErrors.length || consoleErrors.length) {
      console.log('Early errors:', { pageErrors, consoleErrors });
    }
    try {
      await page.getByRole('heading', { name: 'Product Catalog' }).waitFor({ timeout: 8000 });
    } catch (err) {
      console.log('Body HTML:', await page.locator('body').innerHTML());
      console.log('Page errors:', pageErrors);
      console.log('Console errors:', consoleErrors);
      throw err;
    }
    const cardCount = await page.locator('.product-card').count();
    assert.equal(cardCount, 6, 'Expected 6 products in gallery');

    // Verify gallery canvas thumbnail actually painted garment pixels
    await page.waitForTimeout(300);
    const thumbNonUniform = await page.evaluate(() => {
      const canvas = document.querySelector('.product-thumb-canvas');
      if (!(canvas instanceof HTMLCanvasElement)) return false;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      const corner = ctx.getImageData(4, 4, 1, 1).data;
      const center = ctx.getImageData(240, 280, 1, 1).data;
      return corner[3] === 255 && center[3] === 255;
    });
    assert.equal(thumbNonUniform, true, 'Gallery thumbnail canvas should render');

    // 2. Filter products
    console.log('2. Filtering products by category...');
    await page.getByRole('tab', { name: /Hoodies/i }).click();
    assert.equal(await page.locator('.product-card').count(), 2);
    await page.getByRole('tab', { name: /Tote Bags/i }).click();
    assert.equal(await page.locator('.product-card').count(), 2);
    await page.getByRole('tab', { name: /All Products/i }).click();
    assert.equal(await page.locator('.product-card').count(), 6);

    // 3. Select product and enter editor
    console.log('3. Inspecting Classic Crewneck Tee and entering workspace...');
    await page.getByRole('button', { name: 'Inspect specs' }).first().click();
    await page.getByRole('heading', { name: 'Classic Crewneck Tee' }).waitFor();
    await page.getByRole('button', { name: 'Slate Navy' }).click();
    await page.getByRole('button', { name: 'Open Customization Workspace' }).click();
    await page.getByRole('heading', { name: 'Add Elements' }).waitFor();

    // Create a valid 160x160 bright orange PNG and an invalid .txt file in tmpDir
    const testPngPath = path.join(tmpDir, 'badge.png');
    const badTxtPath = path.join(tmpDir, 'notes.txt');
    await fs.writeFile(badTxtPath, 'not an image');

    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(0, 0, 160, 160);
      return c.toDataURL('image/png').split(',')[1];
    });
    await fs.writeFile(testPngPath, Buffer.from(pngBase64, 'base64'));

    // 4a. Test unsupported file rejection
    console.log('4a. Testing unsupported file rejection...');
    const fileInput = page.locator('#artwork-upload-input');
    await fileInput.setInputFiles(badTxtPath);
    await page.getByRole('alert').filter({ hasText: /Unsupported file format/i }).waitFor();

    // 4b. Upload valid image
    console.log('4b. Uploading valid PNG artwork...');
    await fileInput.setInputFiles(testPngPath);
    await page.locator('.layer-row').filter({ hasText: 'badge.png' }).waitFor();

    // Wait for canvas render
    await page.waitForTimeout(250);

    // 5. Drag, resize, and rotate artwork directly on canvas
    console.log('5. Testing direct canvas drag, corner resize, and rotation...');
    const canvasLocator = page.locator('.workspace-canvas');
    const box = await canvasLocator.boundingBox();
    assert.ok(box, 'Canvas bounding box must exist');

    const toClient = (cx, cy) => ({
      x: box.x + (cx / 800) * box.width,
      y: box.y + (cy / 960) * box.height,
    });

    const beforeReadout = await page.locator('.transform-readout').textContent();

    // Drag center of print area (400, 413) to (435, 440)
    const dragStart = toClient(400, 413);
    const dragEnd = toClient(435, 440);
    await page.mouse.move(dragStart.x, dragStart.y);
    await page.mouse.down();
    await page.mouse.move(dragEnd.x, dragEnd.y, { steps: 6 });
    await page.mouse.up();

    const afterDragReadout = await page.locator('.transform-readout').textContent();
    assert.notEqual(afterDragReadout, beforeReadout, 'Canvas drag must update layer position');

    // Parse current center & size from readout: "... · W × H px · Pos (X, Y)"
    const parseReadout = (text) => {
      const sizeMatch = text.match(/(\d+)\s*×\s*(\d+)\s*px/);
      const posMatch = text.match(/Pos\s*\((\d+),\s*(\d+)\)/);
      return {
        w: Number(sizeMatch[1]),
        h: Number(sizeMatch[2]),
        x: Number(posMatch[1]),
        y: Number(posMatch[2]),
      };
    };

    const draggedDims = parseReadout(afterDragReadout);

    // Resize using SE corner handle
    const seHandle = toClient(
      draggedDims.x + draggedDims.w / 2,
      draggedDims.y + draggedDims.h / 2
    );
    const seTarget = toClient(
      draggedDims.x + draggedDims.w / 2 - 24,
      draggedDims.y + draggedDims.h / 2 - 24
    );
    await page.mouse.move(seHandle.x, seHandle.y);
    await page.mouse.down();
    await page.mouse.move(seTarget.x, seTarget.y, { steps: 5 });
    await page.mouse.up();

    const afterResizeReadout = await page.locator('.transform-readout').textContent();
    const resizedDims = parseReadout(afterResizeReadout);
    assert.ok(resizedDims.w < draggedDims.w, 'Corner resize should shrink artwork width');

    // Rotate using top rotation handle (28px above top edge)
    const rotHandle = toClient(
      resizedDims.x,
      resizedDims.y - resizedDims.h / 2 - 28
    );
    const rotTarget = toClient(resizedDims.x + 60, resizedDims.y - resizedDims.h / 2);
    await page.mouse.move(rotHandle.x, rotHandle.y);
    await page.mouse.down();
    await page.mouse.move(rotTarget.x, rotTarget.y, { steps: 5 });
    await page.mouse.up();

    const angleText = await page.locator('.panel-section .mono-caption').last().textContent();
    assert.notEqual(angleText?.trim(), '0°', 'Rotation handle drag must rotate artwork');

    // 6. Add and edit text
    console.log('6. Adding and editing text layer...');
    await page.getByRole('button', { name: '+ Add text layer' }).click();
    const textArea = page.getByLabel('Text content');
    await textArea.fill('PHASE 3 QA');
    await page.getByLabel('Font family').selectOption({ label: 'Editorial Serif' });
    await page.getByRole('button', { name: 'Right' }).click();

    // 7. Reorder, hide, rename, and delete layers
    console.log('7. Testing layer reorder, visibility, rename, and delete...');
    await page.getByRole('button', { name: 'Move Text 1 backward' }).click();
    await page.getByRole('button', { name: 'Hide Text 1' }).click();
    await page.getByRole('button', { name: 'Show Text 1' }).waitFor();

    await page.getByRole('button', { name: 'Start renaming Text 1' }).click();
    const renameInput = page.getByLabel('Rename Text 1');
    await renameInput.fill('Subtitle');
    await renameInput.press('Enter');
    await page.locator('.layer-row').filter({ hasText: 'Subtitle' }).waitFor();

    // Show Subtitle again so it's visible, and add + delete an extra layer
    await page.getByRole('button', { name: 'Show Subtitle' }).click();
    await page.getByRole('button', { name: '+ Add text layer' }).click();
    await page.getByRole('button', { name: 'Delete Text 2' }).click();
    assert.equal(await page.locator('.layer-row').count(), 2);

    // 8. Undo and Redo
    console.log('8. Testing Undo and Redo...');
    await page.getByRole('button', { name: 'Undo' }).click();
    assert.equal(await page.locator('.layer-row').count(), 3, 'Undo should restore deleted layer');
    await page.getByRole('button', { name: 'Redo' }).click();
    assert.equal(await page.locator('.layer-row').count(), 2, 'Redo should re-apply delete');

    // 9. Save project
    console.log('9. Saving project to IndexedDB...');
    const projectNameInput = page.getByLabel('Project name');
    await projectNameInput.fill('QA Navy Tee');
    await page.getByRole('button', { name: 'Save draft to browser' }).click();
    await page.getByText('Draft saved to IndexedDB.').waitFor();

    // 10. Refresh page and verify project restores; also reopen from gallery
    console.log('10. Refreshing page and reopening saved project...');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.layer-row').filter({ hasText: 'Subtitle' }).waitFor();
    await page.locator('.layer-row').filter({ hasText: 'badge.png' }).waitFor();
    assert.equal(await page.getByLabel('Project name').inputValue(), 'QA Navy Tee');

    await page.getByRole('button', { name: '← Catalog' }).click();
    await page.getByRole('heading', { name: 'Saved Browser Drafts' }).waitFor();
    await page.locator('.draft-card').filter({ hasText: 'QA Navy Tee' }).getByRole('button', { name: 'Open' }).click();
    await page.locator('.layer-row').filter({ hasText: 'badge.png' }).waitFor();

    // 11. Export PNG and verify pixels
    console.log('11. Exporting PNG and verifying pixel transparency & layer rendering...');
    // Hide Subtitle before export to verify hidden layers are excluded from export
    await page.getByRole('button', { name: 'Hide Subtitle' }).click();
    await page.waitForTimeout(200);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export PNG preview' }).click();
    const download = await downloadPromise;
    const exportPath = path.join(tmpDir, download.suggestedFilename());
    await download.saveAs(exportPath);

    const exportBytes = await fs.readFile(exportPath);
    const exportBase64 = exportBytes.toString('base64');

    const pixelCheck = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const topLeft = Array.from(ctx.getImageData(4, 4, 1, 1).data);
      const bottomRight = Array.from(ctx.getImageData(795, 955, 1, 1).data);
      const garmentChest = Array.from(ctx.getImageData(255, 420, 1, 1).data);
      // Scan print area (272..528, 240..585) for bright orange artwork pixels (#EA580C -> R>200, G~88, B<40)
      const printData = ctx.getImageData(272, 240, 256, 345).data;
      let orangePixels = 0;
      let guideBluePixels = 0;
      for (let i = 0; i < printData.length; i += 4) {
        const r = printData[i];
        const g = printData[i + 1];
        const b = printData[i + 2];
        const a = printData[i + 3];
        if (a > 200 && r > 190 && g > 50 && g < 130 && b < 45) {
          orangePixels += 1;
        }
        if (a > 200 && r < 60 && g > 80 && g < 130 && b > 200) {
          guideBluePixels += 1;
        }
      }

      return {
        width: img.width,
        height: img.height,
        topLeft,
        bottomRight,
        garmentChest,
        orangePixels,
        guideBluePixels,
      };
    }, exportBase64);

    assert.equal(pixelCheck.width, 800, 'Export PNG width must be 800');
    assert.equal(pixelCheck.height, 960, 'Export PNG height must be 960');
    assert.equal(pixelCheck.topLeft[3], 0, 'Outer corner top-left must be transparent');
    assert.equal(pixelCheck.bottomRight[3], 0, 'Outer corner bottom-right must be transparent');
    assert.ok(pixelCheck.garmentChest[3] > 200, 'Garment body must be opaque');
    assert.ok(pixelCheck.orangePixels > 500, 'Uploaded orange artwork must be rendered in print zone');
    assert.equal(pixelCheck.guideBluePixels, 0, 'Selection outlines and print-area guides must be excluded');

    // 12. Mobile responsive layout check
    console.log('12. Checking mobile viewport responsiveness (390x844)...');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const mobileOverflowWorkspace = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(mobileOverflowWorkspace, false, 'Workspace must have zero horizontal overflow on mobile');

    await page.getByRole('button', { name: '← Catalog' }).click();
    await page.getByRole('heading', { name: 'Product Catalog' }).waitFor();
    const mobileOverflowGallery = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(mobileOverflowGallery, false, 'Gallery must have zero horizontal overflow on mobile');

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(failedResponses, [], `Unexpected HTTP >=400 responses: ${failedResponses.join('; ')}`);

    console.log('All 12 real-browser Playwright QA checks passed!');
  } finally {
    if (browser) {
      await browser.close();
    }
    if (previewProc.pid) {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(previewProc.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
      } else {
        previewProc.kill('SIGTERM');
      }
    }
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('Browser QA failed:', err);
  process.exit(1);
});
