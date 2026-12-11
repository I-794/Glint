// Run against a local Vite dev or preview server, e.g.
// CHROMIUM_PATH=/usr/bin/chromium GLINT_URL=http://localhost:3000 node scripts/test-lumen.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseURL = process.env.GLINT_URL || 'http://localhost:5173';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const errors = [];
async function open(width, height, path) {
  const page = await browser.newPage({ baseURL, viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  return page;
}

async function checkGroups(page, dock) {
  const tools = page.locator(dock);
  assert.equal(await tools.count(), 8);
  for (const tool of await tools.all()) {
    const group = await tool.getAttribute('data-group');
    await tool.click();
    assert.equal(await tool.getAttribute('aria-pressed'), 'true', group);
    assert.ok(await page.locator('.sidebar-section[data-group="' + group + '"]:visible').count(), group);
  }
}

async function checkFile(page, format, size, dimensions) {
  await page.click('#export-btn');
  await page.selectOption('#live-format', format);
  await page.selectOption('#live-size', size);
  await page.waitForSelector('#live-download:enabled');
  const preview = await page.locator('.live-picture img').evaluate(async img => {
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight, data: await new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      fetch(img.src).then(res => res.blob()).then(blob => reader.readAsDataURL(blob));
    }) };
  });
  assert.deepEqual([preview.width, preview.height], dimensions);
  assert.ok(preview.data.startsWith('data:image/' + format));
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#live-download')]);
  assert.ok((await readFile(await download.path())).equals(Buffer.from(preview.data.split(',')[1], 'base64')));
}

try {
  const page = await open(1440, 900, '/');
  await page.click('#tab-dev');
  if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) {
    await page.waitForSelector('#look-stage canvas');
    await page.locator('#sample-orbit').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.inputValue('#sample-orbit'), '-21');
  }
  await page.click('#tab-agent');
  assert.match(await page.textContent('#look-desc'), /Design Agent/);
  await page.click('.swatches [title="Iris"]');
  await page.selectOption('.sample-dock select', 'light');
  await page.click('.sample-dock a');
  await page.waitForSelector('#preview-canvas:visible');
  const look = page.locator('.l-look[aria-pressed="true"]');
  assert.equal(await look.textContent(), 'Iris');
  assert.equal(await page.inputValue('#device-frame-color'), 'light');
  const live = page.locator('#preview-canvas');
  const snapshot = () => live.evaluate(c => c.toDataURL());
  const before = await snapshot();
  const other = page.getByRole('button', { name: 'Lagoon', exact: true });
  await other.hover();
  assert.ok(await page.isVisible('.l-preview'));
  assert.ok(await snapshot() === before, 'hover must leave the live canvas unchanged');
  await other.click();
  assert.equal(await look.textContent(), 'Lagoon');
  await page.click('#undo-btn');
  assert.equal(await look.textContent(), 'Iris');
  await page.click('#redo-btn');
  assert.equal(await look.textContent(), 'Lagoon');
  await page.keyboard.press('f');
  assert.ok(await page.isHidden('.sidebar'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('.sidebar'));
  await page.click('#l-layers');
  assert.ok(await page.isVisible('#layers-panel'));
  await page.click('#layers-toggle-btn');
  await page.click('#l-more');
  await page.click('[data-mode="pro"]');
  await page.click('#theme-toggle-btn');
  assert.equal(await page.getAttribute('html', 'data-theme'), 'light');
  await checkGroups(page, '.rail-btn');
  await page.click('.rail-btn[data-group="markup"]');
  await page.click('[data-tool="arrow"]');
  const rect = await live.boundingBox();
  await page.mouse.move(rect.x + 90, rect.y + 100);
  await page.mouse.down();
  await page.mouse.move(rect.x + 245, rect.y + 145, { steps: 5 });
  await page.mouse.up();
  await page.click('#l-select');
  assert.ok(await page.isHidden('#l-select'));
  await page.click('#l-share');
  assert.ok(await page.isVisible('#share-section'));
  await page.click('#l-search');
  await page.fill('#palette-input', 'Toggle Board view');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.canvas-viewport.board-mode');
  await page.click('.board-back');
  await page.waitForSelector('#preview-canvas:visible');
  console.log('ok • demo handoff, hover, undo/redo, focus, themes, Pro, markup and board');
  await checkFile(page, 'png', '1', [1200,675]);
  await checkFile(page, 'jpeg', '1080x1080', [1080,1080]);
  await checkFile(page, 'webp', '2', [2400,1350]);
  console.log('ok • PNG, square JPEG and 2× WebP downloads match encoded previews');
  // A fresh sample must have a different project id. The previous design,
  // including the chosen palette, should reopen from the browser's store.
  await page.click('#l-project');
  await page.waitForSelector('.project-card.active [data-open]');
  const original = await page.getAttribute('.project-card.active [data-open]', 'data-open');
  await page.goto('/editor/?sample=weather');
  await page.waitForSelector('#preview-canvas:visible');
  await page.click('#l-project');
  await page.waitForSelector('.project-card:nth-child(2)');
  assert.notEqual(await page.getAttribute('.project-card.active [data-open]', 'data-open'), original);
  await page.click('[data-open="' + original + '"]');
  await page.click('.rail-btn[data-group="adjust"]');
  await page.waitForFunction(() => document.querySelector('.l-look[aria-pressed=true]')?.textContent === 'Lagoon');
  await page.click('.rail-btn[data-group="export"]');
  await page.click('[data-app-mode="set"]');
  await page.waitForSelector('#set-controls:visible');
  await page.click('[data-app-mode="single"]');
  await page.click('.rail-btn[data-group="project"]');
  await page.click('#deck-duplicate-btn');
  await page.waitForSelector('.page-tile[data-idx="1"]');
  console.log('ok • project isolation, persistence, App Store sets and pages');
  await page.close();

  for (const width of [820, 390]) {
    const p = await open(width, 844, '/editor/');
    await p.waitForSelector('.l-look');
    await p.setInputFiles('#file-input','public/shots/compare-raw.webp');
    await p.waitForSelector('#preview-canvas:visible');
    assert.ok(await p.isHidden('#minimap'));
    const dock = width > 767 ? '.rail-btn' : '.mdock-btn';
    await checkGroups(p, dock);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (width < 768) {
      await p.click('.sheet-handle');
      await p.waitForSelector('.sidebar[data-detent="full"]');
      await p.click('.sheet-handle');
      await p.waitForSelector('.sidebar[data-detent="peek"]');
      await checkFile(p, 'png', '1', [1200,675]);
    }
    await p.close();
    console.log('ok • import, navigation, responsive layout at', width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
