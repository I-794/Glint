import { state } from '../state/state.js';
import { destinations } from '../state/lumen.js';
import { drawBackground } from '../render/background.js';
import { renderInto, renderAtSize } from '../render/render.js';
import { exportImage } from './export.js';
import { encodeCanvas } from './export-presets.js';
import { track } from './analytics.js';
import { revealSection, isPhone } from './studio-nav.js';
import { openGroup } from '../ui/mobile-studio.js';
import { showNotification } from '../ui/notification.js';

// Fit keeps the positions of annotations, redactions and mockups relative
// to the artwork. Render the extended backdrop first, then composite over
// its center using the original project coordinates.
function compose(width, height, layout) {
  const out = document.createElement('canvas');
  const original = state.canvas;
  const rect = state.lastImageRect;
  try {
    if (width === original.width && height === original.height) {
      renderInto(out, true);
    } else if (layout === 'reflow') {
      renderAtSize(out, { width, height });
    } else {
      out.width = width;
      out.height = height;
      const ctx = out.getContext('2d');
      drawBackground(ctx, out, true);
      const scale = Math.min(width / original.width, height / original.height);
      const w = original.width * scale, h = original.height * scale;
      const x = (width - w) / 2, y = (height - h) / 2;
      const scene = document.createElement('canvas');
      renderInto(scene, true, { canvas: out, x, y, w, h });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(scene, x, y, w, h);
    }
    return out;
  } finally {
    state.lastImageRect = rect;
  }
}

export function openLiveExport() {
  if (state.mode === 'board') return window.__boardExport?.();
  if (!state.image || state.mode !== 'single' || state.exportSettings.format === 'gif') return exportImage();
  const dialog = document.createElement('dialog');
  dialog.id = 'live-export';
  dialog.setAttribute('aria-labelledby', 'live-title');
  dialog.innerHTML = `
    <header><h2 id="live-title">Live Export</h2><button aria-label="Close" class="studio-action">×</button></header>
    <div class="live-layout">
      <figure><img alt="Export preview" hidden><figcaption aria-live="polite"></figcaption></figure>
      <form>
        <label>Destination<select class="control-input" name="preset">
          <option>Current canvas</option>${destinations.map(([name]) => '<option>' + name + '</option>').join('')}
          <option>Custom</option>
        </select></label>
        <div class="live-dims">
          <label>Width<input class="control-input" type="number" min="1" max="8192" name="width" required></label>
          <label>Height<input class="control-input" type="number" min="1" max="8192" name="height" required></label>
        </div>
        <label hidden>Layout<select class="control-input" name="layout">
          <option value="fit">Fit artwork</option><option value="reflow">Reflow canvas</option>
        </select></label>
        <label>Format<select class="control-input" name="format">
          <option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option>
        </select></label>
        <label>Quality <output></output><input type="range" class="range-input" name="quality" min="1" max="100"></label>
        <button class="btn btn-primary" type="submit" disabled>Download</button>
        <button class="btn btn-secondary" type="button">More export tools</button>
      </form>
    </div>`;
  const form = dialog.querySelector('form');
  const { preset, width, height, format, quality, layout } = form.elements;
  const img = dialog.querySelector('img');
  const info = dialog.querySelector('figcaption');
  const download = form.querySelector('[type=submit]');
  width.value = state.canvas.width;
  height.value = state.canvas.height;
  format.value = state.exportSettings.format;
  quality.value = state.exportSettings.quality;
  let timer, revision = 0, url, extension, canvas, lastLayout;
  function update(event) {
    if (event?.target === preset) {
      const size = destinations[preset.selectedIndex - 1];
      if (!preset.selectedIndex || size) {
        width.value = size ? size[1] : state.canvas.width;
        height.value = size ? size[2] : state.canvas.height;
      }
    } else if (event?.target === width || event?.target === height) preset.selectedIndex = preset.length - 1;
    layout.parentNode.hidden = +width.value === state.canvas.width && +height.value === state.canvas.height;
    quality.parentNode.hidden = format.value === 'png';
    form.querySelector('output').value = quality.value + '%';
    const id = ++revision;
    clearTimeout(timer);
    download.disabled = true;
    if (layout.value === 'reflow' && !layout.parentNode.hidden && state.redactions?.length) {
      img.hidden = true;
      info.textContent = 'Use Fit artwork to preserve redaction positions.';
      return;
    }
    if (!form.checkValidity() || width.value * height.value > 32000000) {
      img.hidden = true;
      info.textContent = 'Use 1–8192 px per side and up to 32 megapixels.';
      return;
    }
    info.textContent = 'Rendering…';
    timer = setTimeout(async () => {
      try {
        const key = [width.value, height.value, layout.value].join('/');
        if (key !== lastLayout) {
          canvas = compose(+width.value, +height.value, layout.value);
          lastLayout = key;
        }
        const { blob, ext } = await encodeCanvas(canvas, format.value, +quality.value);
        if (revision !== id) return;
        if (!blob || blob.type !== 'image/' + format.value) throw new Error();
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        extension = ext;
        img.src = url;
        img.hidden = false;
        const size = blob.size >= 1000000 ? (blob.size / 1000000).toFixed(2) + ' MB' : Math.ceil(blob.size / 1000) + ' KB';
        info.textContent = `${canvas.width} × ${canvas.height} px · ${size}`;
        download.disabled = false;
      } catch {
        if (revision !== id) return;
        img.hidden = true;
        info.textContent = 'Cannot encode this image. Try a smaller size or PNG.';
      }
    }, 120);
  }
  dialog.querySelector('header button').onclick = () => dialog.close();
  form.oninput = update;
  form.querySelector('[type=button]').onclick = () => {
    dialog.close();
    if (isPhone()) openGroup('export');
    const target = document.getElementById('export-format');
    revealSection(target);
    target.closest('.sidebar-section').scrollIntoView({ block: 'start' });
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (download.disabled) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = 'screenshot-' + Date.now() + '.' + extension;
    link.click();
    state.exportSettings.format = format.value;
    state.exportSettings.quality = +quality.value;
    window.__updateUIFromState();
    track('export', { format: format.value, mode: state.mode });
    dialog.close();
    showNotification('Exported as ' + extension.toUpperCase(), 'success');
    document.querySelector('.notification-icon').textContent = '✦';
  };
  dialog.onclose = () => {
    revision++;
    clearTimeout(timer);
    if (url) URL.revokeObjectURL(url);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  update();
}
