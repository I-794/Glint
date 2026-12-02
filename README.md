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

The current release is **v42 Junction**: branching tours, gallery share links, print-ready
PDFs, and tilt-shift. Every release is in the [changelog](https://snapshotpro.xyz/changelog/).

**[Open the studio →](https://snapshotpro.xyz/editor/)**

## Why people use it

- **Free and open source.** The whole studio is free, and the source is right here.
- **No account, no install.** Open a tab and start. Nothing leaves your device unless you make a share link or use hosted AI.
- **Private by default.** Editing, background removal, and OCR all run on your device.
- **One canvas, every output.** Stills, social sizes, store sets, GIFs, video, tours, and print PDFs all come from the same scene.
- **Installable PWA.** Works fully offline after the first load.

## Features

**Frame it**

- **Device mockups.** iPhone, iPad, Pixel, MacBook, Apple Watch, Studio Display, plus browser and OS window frames. Flat, tilted, or real WebGL 3D you can orbit, light, and spin-export.
- **Product mockups.** Surface Studio puts a design on mugs, apparel, and print with warp and shading.
- **Backgrounds.** Solid, gradient, mesh, pattern, image, or transparent.
- **Code screenshots.** Paste code and get a themed code shot on the canvas.

**Grade it**

- **Color engine.** Filters, custom palettes with harmony generation, cinematic grades, duotone, and color mapping.
- **Curves, Levels, and Looks.** Per-channel curves and levels, saved as Looks you can share as a file or a code.
- **Light / Dark.** Flip a screenshot between light and dark mode, and match the scene around it.
- **Lens effects.** Subject Bokeh, tilt-shift with a focus pull, multi-region spotlight, drop shadows, reflections, perspective tilt, liquid glass, and film grain.
- **Crop and straighten.** Non-destructive, so the original is always there.

**Mark it up**

- **Annotation and redaction.** Arrows, shapes, numbered markers, text, and blur or pixelate to hide private data.
- **Text and brand.** Rich text overlays, watermark, logo, and a reusable brand kit.
- **Before / After.** A draggable compare of two versions, as an image or an interactive slider page.

**Make many**

- **The Roll.** Drop in a batch of screenshots, style them once, and develop every size (and light and dark) into one ZIP.
- **Merge Studio.** A CSV in, one design per row out.
- **Open Canvas.** Every page as a card on an infinite board, seeded from a URL if you like.
- **App Store sets and campaigns.** Every store and social size from one scene.

**Move it**

- **Motion Studio.** Ken Burns, per-element animation, 3D turntables, and focus pulls on one timeline, exported as GIF or MP4.
- **Interactive tours.** Click-through product tours with hotspots that can branch to any step.

**Ship it**

- **Export.** PNG, JPEG, WebP, GIF, MP4, multi-page PDF decks, ZIP batches, and print PDFs with bleed and crop marks.
- **Share links.** A public link for a design, a tour, a before / after, or a gallery of shots, with no account and an optional expiry.
- **History and Pins.** Every undo step named with a thumbnail, and pins you can come back to.
- **Projects.** Saved in your browser, with a project timeline. A Cmd-K command palette ties it together.

**AI (optional)**

- A design agent that composes a look from a sentence, background generation, subject isolation, OCR, vision, outpaint, magic eraser, and a screenshot editor. Bring your own key, or sign in for hosted credits where the deployment offers them.

There is also a Chrome extension, **Glint Capture**, in [`chrome-extension/`](chrome-extension/): capture a page, a full scroll, or a region and send it to the studio.

See the full list at [snapshotpro.xyz/features](https://snapshotpro.xyz/features/).

## Develop

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build to dist/
npm run preview  # serve the built dist/
npm run check    # lint, knip, tests, and build (what CI runs)
```

Vanilla JavaScript and Vite, no framework. The editor lives at `/editor/`; the marketing and
info pages are separate Vite inputs (see `rollupOptions.input` in `vite.config.js`). 3D mockups
use three.js. The backend is optional and lives in `api/` as Vercel serverless functions:
hosted AI, share links on Vercel Blob, and sign-in (Clerk) with a small Postgres database (Neon)
that counts hosted AI credits. Without any of it the studio still works, and under plain
`npm run dev` there is no `/api`, so share links and hosted AI are off. Architecture notes are in
[`CLAUDE.md`](CLAUDE.md); deployment is in [`DEPLOY.md`](DEPLOY.md) and
[`docs/BACKEND.md`](docs/BACKEND.md).

## Contributing

Issues and pull requests are welcome. If you are adding a feature, a good place to start is the
`bind*` pattern in `src/features/` and the single `render()` pipeline described in `CLAUDE.md`.
Found a bug or have an idea? [Open an issue](https://github.com/I-794/Glint/issues).

## License

[MIT](LICENSE) © Charlie L.
