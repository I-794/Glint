// Lumen • preview the actual encoded still. Never resize the live document
// to fit a destination, since that would displace annotations and redactions.
import { el } from '../ui/elements.js';
import { state } from '../state/state.js';
import { renderInto } from '../render/render.js';
import { drawBackground } from '../render/background.js';
import { encodeCanvas } from './export-presets.js';
import { exportGif, exportStillMp4 } from './gif-export.js';
import { exportVideoGif, exportVideoMp4 } from './video-export.js';
import { track } from './analytics.js';
import { showNotification } from '../ui/notification.js';
import { isPhone, revealSection } from './studio-nav.js';
import { openGroup } from '../ui/mobile-studio.js';

function sizeFor(source, value, custom) {
  if (value === 'custom') return Array.from(custom.querySelectorAll('input'), field => field.valueAsNumber);
  if (value.includes('x')) return value.split('x').map(Number);
  return [source.width * Number(value), source.height * Number(value)];
}

function fitOutput(source, width, height) {
  if (source.width === width && source.height === height) return source;
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const ctx = output.getContext('2d');
  const fit = Math.min(width / source.width, height / source.height);
  const w = source.width * fit, h = source.height * fit;
  if (width - w > .5 || height - h > .5) drawBackground(ctx, output, true);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (width-w)/2, (height-h)/2, w, h);
  return output;
}

export function bindLiveExport() {
  const dialog = document.getElementById('live-export');
  const field = name => dialog.querySelector('#live-' + name);
  const format = field('format'), size = field('size'), quality = field('quality');
  const custom = field('custom'), download = field('download'), info = field('info');
  const image = dialog.querySelector('img');
  const source = document.createElement('canvas');
  let revision = 0, timer, url, extension;
  const motion = () => ['mp4','gif'].includes(format.value);

  function clearPreview() {
    revision++;
    clearTimeout(timer);
    if (url) URL.revokeObjectURL(url);
    url = null;
    image.removeAttribute('src');
    download.disabled = true;
  }

  function update() {
    clearPreview();
    const current = revision;
    const animated = motion();
    size.parentElement.hidden = animated;
    custom.hidden = animated || size.value !== 'custom';
    quality.parentElement.hidden = !['jpeg','webp'].includes(format.value);
    field('percent').textContent = quality.value + '%';
    const [w, h] = sizeFor(source, animated ? '1' : size.value, custom);
    const original = w === source.width && h === source.height;
    if (!original && (![w,h].every(n => Number.isInteger(n) && n > 0 && n <= 8192) || w*h > 33554432)) {
      info.textContent = 'Choose a size up to 8192 px per side and 32 megapixels.';
      return;
    }
    info.textContent = 'Preparing preview…';
    timer = setTimeout(async () => {
      try {
        const output = fitOutput(source, w, h);
        const { blob, ext } = await encodeCanvas(output, animated ? 'png' : format.value, Number(quality.value));
        if (revision !== current) return;
        if (!blob || (!animated && blob.type !== 'image/' + format.value)) throw new Error();
        url = URL.createObjectURL(blob);
        image.src = url;
        extension = ext;
        info.textContent = animated ? 'Still preview · Uses your motion settings' :
          w + ' × ' + h + ' px · ' + (blob.size < 1048576 ?
            (blob.size/1024).toFixed(1) + ' KB' : (blob.size/1048576).toFixed(2) + ' MB');
        download.disabled = false;
      } catch {
        if (revision === current) info.textContent = 'Preview unavailable. Try a smaller size or another format.';
      }
    }, 90);
  }

  el.exportBtn.addEventListener('click', () => {
    if (state.mode === 'board') return window.__boardExport?.();
    if (!state.image) return showNotification('Add a screenshot to export it.', 'info');
    if (state.mode === 'set') {
      source.width = el.previewCanvas.width;
      source.height = el.previewCanvas.height;
      source.getContext('2d').drawImage(el.previewCanvas, 0, 0);
    } else {
      renderInto(source, true);
    }
    format.value = state.exportSettings.format;
    quality.value = state.exportSettings.quality;
    size.value = '1';
    const [width, height] = custom.querySelectorAll('input');
    width.value = source.width;
    height.value = source.height;
    dialog.showModal();
    update();
  });
  dialog.addEventListener('input', update);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('paste', e => e.stopPropagation());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    clearPreview();
    source.width = source.height = 0;
  });
  field('close').onclick = () => dialog.close();
  field('more').onclick = () => {
    dialog.close();
    if (isPhone()) openGroup('export');
    revealSection(el.exportFormat);
    el.exportFormat.closest('.sidebar-section').scrollIntoView({ block: 'start' });
  };
  download.onclick = () => {
    if (motion()) {
      dialog.close();
      const mp4 = format.value === 'mp4';
      if (state.video.loaded) return mp4 ? exportVideoMp4() : exportVideoGif();
      return mp4 ? exportStillMp4() : exportGif();
    }
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = 'screenshot-' + Date.now() + '.' + extension;
    link.click();
    track('export', { format: format.value, mode: state.mode });
    showNotification('Exported ' + extension.toUpperCase(), 'success');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelector('.logo-icon')?.animate([
        { transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(12deg)' }, { transform: 'scale(1)' }
      ], { duration: 420, easing: 'ease-out' });
    }
    dialog.close();
  };
}
