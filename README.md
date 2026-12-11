<p align="center">
  <a href="https://snapshotpro.xyz"><img src="public/og.png" alt="Glint" width="720"></a>
</p>

<h1 align="center">Glint</h1>

<p align="center">
  The browser screenshot studio. Turn a raw screen grab into a polished, on-brand shot in seconds.
  <br>Free, open source, and private. No account, no install, nothing uploaded.
</p>

<p align="center">
  <a href="https://snapshotpro.xyz/editor/"><b>Open the studio →</b></a>
  &nbsp;·&nbsp;
  <a href="https://snapshotpro.xyz/tools/">Tools</a>
  &nbsp;·&nbsp;
  <a href="https://snapshotpro.xyz/features/">Features</a>
  &nbsp;·&nbsp;
  <a href="https://snapshotpro.xyz/changelog/">Changelog</a>
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-4f7cff.svg">
  <img alt="No signup" src="https://img.shields.io/badge/no%20signup-free%20forever-4f7cff">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable%2C%20offline-5a3cff">
  <img alt="Runs in the browser" src="https://img.shields.io/badge/runs-in%20your%20browser-2348ff">
</p>

---

## What it is

Glint is a full screenshot and mockup studio that runs entirely in your browser.
Drop in a screen, and it is already framed and padded. From there you can add device
mockups, backgrounds, annotations, color grading, motion, and AI, then export anywhere it
needs to go. Everything renders locally on your machine and bakes into the export, so what
you see is exactly what you download.

**[Open the studio →](https://snapshotpro.xyz/editor/)**

## Lumen workspace

Choose **Try a sample** in the empty editor, or drop or paste your own screenshot.
In **Design**, hover over a Glint Look to preview it and click to apply. Smart Canvas
suggests three treatments by sampling the screenshot locally. **Show more** reveals
advanced tools for the current group. The menu in the title bar keeps the full
Simple and Pro preferences, theme, shortcuts, reset and tour.

Use **F** for focus mode, **Esc** to return and **Cmd/Ctrl + K** for Glint Command.
Live Export previews the encoded PNG, JPEG or WebP. **Fit artwork** preserves the
composition at a new resolution. **Reflow canvas** recalculates the layout.
The Export inspector still has the specialized formats and saved presets.

## Why people use it

- **Free and open source.** The whole studio is free, and the source is right here.
- **No account, no install.** Open a tab and start. Nothing is uploaded unless you choose a cloud feature.
- **Private by default.** Editing, background removal, and OCR all run on your device.
- **One canvas, every output.** Stills, social sizes, store sets, GIFs, and video all come from the same scene.
- **Installable PWA.** Works fully offline after the first load.

## Features

- **Device mockups** — iPhone, iPad, Pixel, MacBook, Apple Watch, Studio Display, plus browser and OS window frames. Flat, tilted, or real WebGL 3D you can orbit, light, and spin-export.
- **Backgrounds** — solid, gradient, mesh, pattern, image, or transparent.
- **Color engine** — filters, custom palettes with harmony generation, cinematic grades, duotone, and color mapping.
- **Effects** — drop shadows, reflections, perspective tilt, liquid glass, film grain, and spotlight.
- **Annotation and redaction** — arrows, shapes, numbered markers, text, and blur or pixelate to hide private data.
- **Text and brand** — rich text overlays, watermark, logo, and a reusable brand kit.
- **AI (optional)** — a design agent that composes a look from a sentence, background generation, subject isolation, OCR, vision, outpaint, and magic eraser.
- **Motion** — Ken Burns, per-element animation, a timeline, in-browser screen recording, and GIF or MP4 export.
- **Output** — PNG, JPEG, WebP, GIF, MP4, multi-page PDF decks, and ZIP for batches and App Store sets at every store size.
- **Projects** — save and version history, kept in your browser. A Cmd-K command palette ties it together.

See the full list at [snapshotpro.xyz/features](https://snapshotpro.xyz/features/).

## Develop

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build to dist/
npm run preview  # serve the built dist/
npm run check    # lint, unused code, regressions and production build
# With the development server running and Playwright Chromium installed
node scripts/lumen-smoke.mjs http://localhost:5173
```

Vanilla JavaScript and Vite, no framework. The editor lives at `/editor/`; the marketing and
info pages are separate Vite inputs (see `rollupOptions.input` in `vite.config.js`). 3D mockups
use three.js, optional AI runs through Vercel serverless functions in `api/`, and optional
sign-in (Clerk) with a small Postgres database (Neon) counts hosted AI credits. Architecture notes are in [`CLAUDE.md`](CLAUDE.md); deployment is in
[`DEPLOY.md`](DEPLOY.md).

## Contributing

Issues and pull requests are welcome. If you are adding a feature, a good place to start is the
`bind*` pattern in `src/features/` and the single `render()` pipeline described in `CLAUDE.md`.
Found a bug or have an idea? [Open an issue](https://github.com/I-794/Glint/issues).

## License

[MIT](LICENSE) © Charlie L.
