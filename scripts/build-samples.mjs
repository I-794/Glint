// v42.1 — the editor's sample screenshots (public/samples/*.webp).
//
//   npm run build:samples
//
// The empty editor offers "Try a sample" so a visitor with no screenshot at
// hand can see Glint work. The samples are the same fictional app UIs the site
// shots use (scripts/site-shots/sources.mjs), saved raw: no frame, no padding,
// exactly what a person would drop in. Needs no dev server.

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import * as SOURCES from './site-shots/sources.mjs';

const OUT = 'public/samples';
const QUALITY = 0.9;
// file -> [source, width, height, deviceScaleFactor]
const SAMPLES = {
  desktop: ['dashboard', 1440, 900, 1],
  phone: ['mobileToday', 390, 844, 2]
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const [file, [source, w, h, dpr]] of Object.entries(SAMPLES)) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await page.setContent(SOURCES[source]);
  await page.evaluate(() => document.fonts.ready);
  const png = (await page.screenshot()).toString('base64');
  // Playwright writes PNG or JPEG; re-encode as WebP through a canvas.
  const webp = await page.evaluate(async ({ png, q }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', q).split(',')[1];
  }, { png, q: QUALITY });
  await page.close();
  const p = path.join(OUT, `${file}.webp`);
  writeFileSync(p, Buffer.from(webp, 'base64'));
  console.log(`  ${p}  ${(Buffer.byteLength(webp, 'base64') / 1024).toFixed(0)} KB`);
}
await browser.close();
