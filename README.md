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

## Lumen preview

Run `npm ci` and `npm run dev`. Try the interactive example on the homepage or open `/editor/?sample=weather` directly. The sample saves as a separate local project.

- Pick a tool in the dock to open its inspector. On phones, drag or tap the sheet handle to resize it.
- Open **Adjust** for Lumen Looks and palettes sampled from your screenshot. Hover to preview a Look and click to apply it.
- Press **F** for focus mode and **Esc** to return. Find Simple and Pro modes, the theme switcher and the tour in the **…** menu.
- **Export** previews the encoded image. Destination presets fit the complete composition inside the selected dimensions. **More options** opens the existing export tools. **Cmd/Ctrl+S** still exports directly.

Run `npm run check` for the repository checks. With a local server running, use `node scripts/test-lumen.mjs` for the Chromium smoke tests. Set `GLINT_URL` for a different server or `CHROMIUM_PATH` for a system Chromium binary.

## What it is

Glint is a full screenshot and mockup studio that runs entirely in your browser.
Drop in a screen, and it is already framed and padded. From there you can add device
mockups, backgrounds, annotations, color grading, motion, and AI, then export anywhere it
needs to go. Everything renders locally on your machine and bakes into the export, so what
you see is exactly what you download.

**[Open the studio →](https://snapshotpro.xyz/editor/)**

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
