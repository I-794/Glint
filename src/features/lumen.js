import { state } from '../state/state.js';
import { studioLooks, smartLooks, treatment, destinations } from '../state/lumen.js';
import { commitStep } from '../state/history.js';
import { render, renderInto } from '../render/render.js';
import { setGroup, revealSection, isPhone } from './studio-nav.js';
import { openGroup } from '../ui/mobile-studio.js';
import { activeProjectName, startSampleProject } from './projects.js';
import { loadImageFromSrc } from './upload.js';
import { showNotification } from '../ui/notification.js';

const $ = id => document.getElementById(id);
function jump(group, id) {
  if (isPhone()) openGroup(group);
  else setGroup(group);
  if (id) {
    revealSection($(id));
    $(id).closest('.sidebar-section').scrollIntoView({ block: 'start' });
  }
}

function apply(label, patch) {
  commitStep(label, () => Object.assign(state, structuredClone(patch)));
  window.__updateUIFromState();
  render();
}

export function studioCommands() {
  return [
    { id: 'focus', label: 'Toggle focus mode', keys: 'F', icon: '⛶', run: () => $('focus-btn').click() },
    { id: 'live-export', label: 'Live Export', icon: '↗', run: () => $('export-btn').click() },
    ...studioLooks.map(treatment).map(look => ({
      id: 'design-' + look.label, label: 'Apply Glint Look · ' + look.label, icon: '✦',
      run: () => apply(look.label, look.state)
    })),
    ...destinations.map(([name, width, height]) => ({
      id: 'canvas-' + width + '-' + height, label: `Resize canvas · ${name} · ${width} × ${height}`, icon: '▭',
      run: () => apply('Resize canvas', { canvas: { width, height } }), when: () => state.mode === 'single'
    }))
  ];
}

function suggestions(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, 32, 32);
  return smartLooks(ctx.getImageData(0, 0, 32, 32).data);
}

// Only the offscreen preview sees the proposed design. Preserve hit testing,
// history, autosave and all export paths, including while hovering a Look.
function preview(patch, overlay) {
  if (!state.image || state.mode !== 'single' || state.video.loaded) return;
  const saved = { lastImageRect: state.lastImageRect };
  for (const key of Object.keys(patch)) saved[key] = state[key];
  try {
    Object.assign(state, patch);
    renderInto(overlay, true);
    overlay.hidden = false;
  } finally {
    Object.assign(state, saved);
  }
}

function bindLooks() {
  const overlay = document.createElement('canvas');
  overlay.id = 'look-preview';
  overlay.hidden = true;
  $('canvas-wrapper').append(overlay);
  const clear = () => { overlay.hidden = true; };
  window.addEventListener('blur', clear);
  const swatches = $('lumen-swatches');
  const strip = $('glint-looks');
  const smart = $('smart-looks');
  const treatments = new Map();
  function addLook(parent, recipe) {
    const { label, state: patch } = treatment(recipe);
    const button = document.createElement('button');
    button.title = label;
    button.setAttribute('aria-label', label);
    const colors = patch.gradient.colors;
    button.style.setProperty('--sample', `linear-gradient(135deg, ${colors.join(',')})`);
    if (parent === swatches) {
      button.onclick = () => apply('Background · ' + label, { bgMode: 'gradient', gradient: patch.gradient });
    } else {
      const frame = document.createElement('span');
      const thumb = document.createElement('canvas');
      thumb.width = 192;
      thumb.height = 126;
      frame.append(thumb);
      button.append(frame, label);
      button.onpointerenter = e => { if (e.pointerType === 'mouse') preview(patch, overlay); };
      button.onpointerleave = clear;
      button.onfocus = () => { if (button.matches(':focus-visible')) preview(patch, overlay); };
      button.onblur = clear;
      button.onclick = () => { clear(); apply(label, patch); };
    }
    parent.append(button);
    treatments.set(button, patch);
  }
  studioLooks.forEach(recipe => {
    addLook(swatches, recipe);
    addLook(strip, recipe);
  });
  const sample = new Image();
  let current, lastStyle;
  function thumbnails() {
    const image = state.image || sample;
    if (!image?.width || !image.height || (image instanceof HTMLImageElement && !image.naturalWidth)) return;
    for (const [button, patch] of treatments) {
      const canvas = button.querySelector('canvas');
      if (!canvas) continue;
      const ctx = canvas.getContext('2d');
      const factor = 1 - patch.padding / 300;
      const scale = factor * Math.min(canvas.width / image.width, canvas.height / image.height);
      const w = image.width * scale, h = image.height * scale;
      const x = (canvas.width - w) / 2, y = (canvas.height - h) / 2;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, patch.borderRadius / 3);
      ctx.shadowColor = `rgba(0,0,0,${patch.shadow.opacity / 100})`;
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.clip();
      ctx.drawImage(image, x, y, w, h);
      ctx.restore();
    }
  }
  sample.onload = thumbnails;
  sample.src = '/shots/lumen-sample.png';
  return () => {
    clear();
    if (current !== state.image) {
      current = state.image;
      for (const button of smart.children) treatments.delete(button);
      smart.replaceChildren();
      if (current && !state.video.loaded) {
        try { suggestions(current).forEach(recipe => addLook(smart, recipe)); }
        catch { /* Cross-origin pixels may not be readable. */ }
      }
      $('smart-canvas').hidden = !smart.childElementCount;
      thumbnails();
      lastStyle = null;
    }
    const signature = JSON.stringify([state.bgMode, state.gradient, state.padding, state.borderRadius, state.shadow]);
    if (signature === lastStyle) return;
    lastStyle = signature;
    for (const [button, patch] of treatments) {
      const match = state.bgMode === 'gradient' && state.gradient.type === 'linear' &&
        state.gradient.angle === patch.gradient.angle && String(state.gradient.positions) === String(patch.gradient.positions) &&
        String(state.gradient.colors) === String(patch.gradient.colors);
      button.setAttribute('aria-pressed', String(match && (button.parentNode === swatches ||
        (state.padding === patch.padding && state.borderRadius === patch.borderRadius && Object.keys(patch.shadow).every(k => state.shadow[k] === patch.shadow[k])))));
    }
  };
}

function bindSliders() {
  const controls = [
    ['padding', 'Padding', () => state.padding, 'px'],
    ['border-radius', 'Radius', () => state.borderRadius, 'px'],
    ['shadow-opacity', 'Shadow', () => state.shadow.opacity, '%']
  ].map(([id, name, read, unit]) => {
    const source = $(id);
    const row = document.createElement('label');
    const slider = source.cloneNode(false);
    slider.id = 'quick-' + id;
    slider.setAttribute('aria-label', name);
    const value = document.createElement('output');
    row.append(name, slider, value);
    $('quick-sliders').append(row);
    for (const type of ['input', 'change']) slider.addEventListener(type, () => {
      source.value = slider.value;
      source.dispatchEvent(new Event(type, { bubbles: true }));
    });
    return () => {
      slider.value = read();
      if (value.value !== read() + unit) value.value = read() + unit;
      slider.style.setProperty('--fill', 100 * read() / slider.max + '%');
    };
  });
  return () => controls.forEach(sync => sync());
}

export function bindStudio(openPalette) {
  const syncLooks = bindLooks();
  const syncSliders = bindSliders();
  const title = $('projects-current-name');
  const syncTitle = () => {
    $('project-title').firstElementChild.textContent = activeProjectName() || 'Untitled';
  };
  new MutationObserver(syncTitle).observe(title, { childList: true, characterData: true, subtree: true });
  syncTitle();
  $('project-title').onclick = () => jump('project', 'projects-current-name');
  $('command-btn').onclick = openPalette;
  $('share-btn').onclick = () => jump('export', 'share-section');
  $('welcome-btn').onclick = () => window.__openWelcome();
  $('studio-options').addEventListener('click', e => {
    if (e.target.closest('button')) $('studio-options').hidePopover();
  });
  $('focus-btn').onclick = () => {
    if (!state.image) return showNotification('Add an image to enter focus mode.', 'info');
    const active = document.body.classList.toggle('focused');
    if (active) showNotification(isPhone() ? 'Double-tap to return to the studio.' : 'Press F or Esc to return to the studio.', 'info', { duration: 1800 });
  };
  $('drop-zone').addEventListener('dblclick', () => document.body.classList.remove('focused'));
  $('try-sample').onclick = e => {
    e.stopPropagation();
    loadImageFromSrc('/shots/lumen-sample.png', startSampleProject);
  };
  $('canvas-size').onclick = () => jump('frame', 'canvas-width');
  $('grade-looks').onclick = () => jump('adjust', 'color-tools-section');
  document.querySelector('[data-jump]').onclick = () => jump('background');
  document.addEventListener('glint:image-loaded', () => {
    if (state.mode === 'single' && ['design','import'].includes(document.body.dataset.panel)) setGroup('design');
  });
  let selection = '', dimensions;
  window.__syncStudio = () => {
    syncLooks();
    syncSliders();
    const size = state.canvas.width + ' × ' + state.canvas.height;
    if (dimensions !== size) $('canvas-size').textContent = dimensions = size;
    const objects = state.canvasSelection;
    const key = objects.map(ref => ref.kind + ':' + ref.id).join(',');
    if (key === selection || isPhone() || state.mode !== 'single') return;
    selection = key;
    const kind = objects[0]?.kind;
    if (objects.length > 1 || kind === 'extraImage' || kind === 'annotation') {
      const prefix = { annotation: 'ann', extraImage: 'extra', redaction: 'redact' };
      state.selection.layerIds = objects.map(ref => prefix[ref.kind]
        ? 'L:' + prefix[ref.kind] + ':' + ref.id
        : 'L:' + ref.kind);
      setGroup('layers');
    } else if (kind) {
      jump('markup', ({ redaction: 'redact-type', spotlight: 'spotlight-enabled' })[kind] || 'add-text-btn');
    } else if (state.tool === 'select') setGroup('design');
  };
  window.__syncStudio();
}
