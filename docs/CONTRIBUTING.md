# Contributing to Glint

For a bug report, [open an issue](https://github.com/I-794/Glint/issues/new) with the browser, steps to reproduce, and what you expected to see. If a screenshot helps, use sample data or redact private details first.

For a code change, [run Glint locally](../README.md#run-locally) and open the page you want to change. The [editor](http://localhost:5173/editor/) and the [home page](http://localhost:5173/) have separate entry points.

## Find your way around

| Area | Where to start |
| --- | --- |
| Editor | [Editor markup](../editor/index.html) and [startup code](../src/main.js) |
| Controls | [Feature modules](../src/features/) and [UI bindings](../src/ui/) |
| Canvas | [Shared state](../src/state/state.js) and [rendering pipeline](../src/render/render.js) |
| Public pages | [Page entries](../vite.config.js), [shared HTML](../site/partials/), [site styles](../public/site.css), and [design guide](../.stitch/DESIGN.md) |
| Gallery | [Looks](../src/state/site-looks.js) and [screenshot recipes](../scripts/build-site-shots.mjs) |
| Glint Capture | [Chrome extension](../chrome-extension/) |
| Online features | [API functions](../api/), [share viewer](../src/share/), and [backend setup](BACKEND.md) |

## Change the editor

A feature typically exports a `bind…()` function that [the entry point](../src/main.js) calls at startup. Its event handlers update `state` and call `render()`. The preview and file export share `renderInto()`, so compare both when changing how a scene looks.

For a new setting, check [undo history](../src/state/history.js) and [project serialization](../src/state/serialize.js). Each has its own list of fields to keep. Test undo, redo, save, and reopen. See the [architecture notes](../CLAUDE.md#architecture) for the details.

## Update a gallery example

Edit the shared look or its recipe. With `npm run dev` running, use `npm run build:shots` in a second terminal to render the examples through the editor. This regenerates the whole set. Review the images and commit only the ones you meant to change.

## Check a change

Run `npm run check` for the full [CI sequence](../.github/workflows/ci.yml). To run a single step, use the commands below.

| Command | What it checks |
| --- | --- |
| `npm run lint` | Unused imports and variables |
| `npm run knip` | Unused files and dependencies |
| `npm test` | [Node regression tests](../scripts/regression-tests.mjs) |
| `npm run build` | Production build in `dist/` |

For UI changes, try the affected flow in a browser. When opening a pull request, describe what changed and how you tested it. Before and after screenshots help reviewers compare visual changes.
