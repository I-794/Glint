<h1 align="center">
  <a href="https://snapshotpro.xyz/"><img src=".github/glint.svg" width="100%" alt="Glint"></a>
</h1>

<p align="center">
  <strong>A free, open-source screenshot and mockup studio for your browser.</strong><br>
  Paste a screenshot, add a frame, and export it without creating an account.
</p>

<p align="center">
  <a href="https://snapshotpro.xyz/editor/"><strong>Open studio →</strong></a> &nbsp;·&nbsp;
  <a href="https://snapshotpro.xyz/gallery/">Gallery</a> &nbsp;·&nbsp;
  <a href="https://snapshotpro.xyz/changelog/">Changelog</a>
</p>

## Try a look

Pick a preview to open that style in Glint, then drop in your own screenshot.

<p align="center">
  <a href="https://snapshotpro.xyz/editor/?look=amber-flare"><img width="32%" src="public/shots/amber-flare.webp" alt="Try Amber flare, a dashboard in a dark browser frame with amber lighting"></a>
  <a href="https://snapshotpro.xyz/editor/?look=device-mockup"><img width="32%" src="public/shots/device-mockup.webp" alt="Try Device mockup, a phone with a reflection on a blue background"></a>
  <a href="https://snapshotpro.xyz/editor/?look=warm-gradient"><img width="32%" src="public/shots/warm-gradient.webp" alt="Try Warm gradient, a task board with a soft shadow on a coral background"></a>
</p>

## What you can make

- **Product screenshots.** Put a screenshot in a browser or 3D device frame. Adjust the lighting and export a PNG, JPEG, or WebP.
- **Walkthroughs.** Mark up a screen with arrows and numbered steps, blur private details, or connect screens into a branching tour.
- **Store listings.** Style a batch of screenshots once and download every size in a ZIP. For localized sets, Merge Studio can generate a version per CSV row.
- **Demos and handouts.** Animate a scene as a GIF or MP4, share an interactive before-and-after slider, or export a print PDF with bleed and crop marks.

[Features](https://snapshotpro.xyz/features/) · [Tools](https://snapshotpro.xyz/tools/) · [Chrome extension](https://snapshotpro.xyz/extension/)

**Privacy.** Editing, background removal, text recognition, and file exports run locally. Share links upload rendered images, titles, and tour text. Anyone with the link can view them. Online AI tools send relevant prompts and images to the provider. [Read the privacy guide](https://snapshotpro.xyz/privacy/).

## Run locally

Use Node.js 22 and npm, the same setup as [CI](.github/workflows/ci.yml).

```sh
git clone https://github.com/I-794/Glint.git
cd Glint
npm ci
npm run dev
```

Open [the local editor](http://localhost:5173/editor/). The core studio works without API keys. Vite serves the frontend only, so share links and hosted AI need the [optional backend](docs/BACKEND.md).

## Contribute

Glint uses vanilla JavaScript, Canvas, and Vite. Start with the [contributor guide](docs/CONTRIBUTING.md) for a map of the code and testing tips. Run `npm run check` to lint, check for unused code, run regression tests, and build.

[Report a bug](https://github.com/I-794/Glint/issues/new) · [Documentation](docs/) · [Deploy Glint](docs/DEPLOY.md)

[MIT license](LICENSE) © Charlie Lichterman
