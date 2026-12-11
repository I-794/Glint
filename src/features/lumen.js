// Lumen • workspace controls, screenshot-derived palettes and Look previews.
import { state } from '../state/state.js';
import { commitStep } from '../state/history.js';
import { drawLumen, finishes, finishPatch } from '../state/lumen.js';
import { render, renderInto } from '../render/render.js';
import { el } from '../ui/elements.js';
import { openGroup } from '../ui/mobile-studio.js';
import { showNotification } from '../ui/notification.js';
import { extractPalette } from './palette-extract.js';
import { loadImageFromSrc } from './upload.js';
import { openPalette } from './palette.js';
import { toggleLayersPanel } from './layers.js';
import { startSampleProject } from './projects.js';
import { isPhone, revealSection, setGroup } from './studio-nav.js';

const byId = id => document.getElementById(id);
let sample;
let lastSource;
let lastMatch;
let preview;

function inspect(node) {
  const section = node.closest('.sidebar-section');
  if (isPhone()) openGroup(section.dataset.group);
  revealSection(node);
  section.scrollIntoView({ block: 'start' });
}

function focusMode(on) {
  document.body.classList.toggle('in-focus', on);
  byId(on ? 'l-exit' : 'l-focus').focus();
}

function openExample(params) {
  const finish = params.get('finish');
  const colors = Object.hasOwn(finishes, finish) ? finishes[finish] : finishes.Glow;
  const frame = params.get('frame');
  startSampleProject();
  Object.assign(state, finishPatch(colors));
  Object.assign(state.deviceFrame, {
    type: frame === 'none' ? null : 'macos',
    color: frame === 'light' ? 'light' : 'dark', title: 'Weather'
  });
  setGroup('adjust');
  window.__updateUIFromState();
  // A data URL keeps the example portable when the document is saved offline.
  loadImageFromSrc(sample.src);
}

function suggest(source) {
  // Ignore unreadable, transparent or single-colour captures.
  let colors;
  try { colors = extractPalette(source); } catch { return {}; }
  if (new Set(colors).size < 2) return {};
  const [a,b,c] = colors;
  return {
    Echo: ['#f4f6ff', a, b, '#252339'],
    Haze: ['#fff5e7', c || b, a, '#5b4659'],
    Dusk: [b, a, '#363955', '#10101c']
  };
}

function lookForScene(colors) {
  const patch = finishPatch(colors);
  // Existing marks use canvas coordinates. Keep the image under them.
  if (state.annotations.length || state.redactions.length || state.spotlight?.regions?.length) {
    patch.padding = state.padding;
  } else {
    patch.padding = Math.min(patch.padding, Math.floor(Math.min(state.canvas.width, state.canvas.height) / 5));
  }
  return patch;
}

// A preview is a separate surface. Exports, project saves and history still
// see the committed scene, even if the cursor rests on a Look.
function showPreview(colors) {
  if (!state.image || state.mode !== 'single' || state.animation?.playing || state.video.loaded) return;
  const restore = { lastImageRect: state.lastImageRect };
  const patch = lookForScene(colors);
  for (const key of Object.keys(patch)) restore[key] = state[key];
  try {
    Object.assign(state, patch);
    renderInto(preview, true);
    preview.hidden = false;
  } finally {
    Object.assign(state, restore);
  }
}

function fillStrip(container, presets, source) {
  container.replaceChildren();
  for (const [name, colors] of Object.entries(presets)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'l-look';
    button.dataset.colors = colors.join();
    const thumb = document.createElement('canvas');
    thumb.width = 176;
    thumb.height = 108;
    const ctx = thumb.getContext('2d');
    drawLumen(ctx, thumb, finishPatch(colors).gradient);
    if (source?.width && source.height) {
      const scale = Math.min(128 / source.width, 74 / source.height);
      const w = source.width * scale, h = source.height * scale;
      ctx.beginPath();
      ctx.roundRect((176-w)/2, (108-h)/2, w, h, 5);
      ctx.clip();
      ctx.drawImage(source, (176-w)/2, (108-h)/2, w, h);
    }
    button.append(thumb, name);
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') showPreview(colors);
    });
    button.addEventListener('pointerleave', () => { preview.hidden = true; });
    button.addEventListener('click', () => {
      preview.hidden = true;
      commitStep('Look · ' + name, () => Object.assign(state, lookForScene(colors)));
      window.__updateUIFromState();
      render();
    });
    container.append(button);
  }
}

function refreshLooks() {
  preview.hidden = true;
  const source = state.image;
  // Don't reveal the unedited image of a redacted capture in the inspector.
  const safe = !state.redactions?.length && !state.video.loaded ? source : null;
  const thumb = source ? safe : sample;
  if (thumb !== lastSource || !byId('l-looks').childElementCount) {
    lastSource = thumb;
    lastMatch = null;
    fillStrip(byId('l-looks'), finishes, thumb);
    const suggestions = safe ? suggest(safe) : {};
    byId('l-smart').hidden = !Object.keys(suggestions).length;
    fillStrip(byId('l-matches'), suggestions, safe);
  }
  const match = state.bgMode === 'gradient' && state.gradient.type === 'lumen' ? state.gradient.colors.join() : '';
  if (match !== lastMatch) {
    lastMatch = match;
    document.querySelectorAll('.l-look').forEach(btn =>
      btn.setAttribute('aria-pressed', String(btn.dataset.colors === match)));
  }
}

export function bindLumen() {
  byId('l-focus').onclick = () => focusMode(true);
  byId('l-exit').onclick = () => focusMode(false);
  byId('l-search').onclick = openPalette;
  byId('l-tour').onclick = () => window.__openWelcome();
  byId('l-layers').onclick = toggleLayersPanel;
  if (!state.ui.layersCollapsed) toggleLayersPanel();
  byId('l-project').onclick = () => inspect(byId('projects-current-name'));
  byId('l-share').onclick = () => inspect(byId('share-section'));
  byId('studio-settings').addEventListener('click', e => {
    if (e.target.closest('button') && !e.target.closest('#ui-mode-toggle')) byId('studio-settings').hidePopover();
  });
  // Selecting an existing object should expose its controls without opening a
  // sheet over the canvas while the user is dragging on a phone.
  el.previewCanvas.addEventListener('pointerup', () => {
    if (document.body.classList.contains('in-focus') || isPhone() || state.tool !== 'select' || state.canvasSelection.length !== 1) return;
    const id = { annotation: 'drawing-section', text: 'text-controls', redaction: 'redact-type',
      spotlight: 'spotlight-enabled', extraImage: 'extra-images-list' }[state.canvasSelection[0].kind];
    if (id) inspect(byId(id));
  });
  preview = document.createElement('canvas');
  preview.className = 'l-preview';
  preview.hidden = true;
  el.previewCanvas.after(preview);
  window.__refreshLumen = refreshLooks;
  refreshLooks();
  const params = new URLSearchParams(location.search);
  const demo = params.get('sample') === 'weather';
  const button = byId('l-example');
  button.disabled = true;
  sample = new Image();
  sample.onload = () => {
    button.disabled = false;
    button.onclick = () => openExample(new URLSearchParams());
    refreshLooks();
    if (demo && !state.image && state.mode === 'single') {
      openExample(params);
      window.history.replaceState(null, '', location.pathname);
    }
  };
  sample.onerror = () => {
    button.hidden = true;
    refreshLooks();
    if (demo) showNotification('Could not load the sample.', 'error');
  };
  fetch('/shots/weather.webp').then(response => response.blob()).then(blob => {
    const reader = new FileReader();
    reader.onerror = sample.onerror;
    reader.onload = () => { sample.src = reader.result; };
    reader.readAsDataURL(blob);
  }).catch(() => sample.onerror());
}
