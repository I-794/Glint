// v42.1 — Leak check: look for private info in a screenshot before it goes out.
//
// Reads the screenshot's text with the local OCR engine (ocr.js, nothing is
// uploaded), runs the detectors in render/leak-core.js over it (API keys and
// tokens, card numbers, emails, phone numbers, IP addresses) and lists what it
// found in Markup > Privacy Tools, each with a small crop of the pixels. "Hide
// selected" covers the chosen places in the image itself, so the cover holds
// under every frame, 3D mockup and surface, and in every export.
//
// The same scan runs before a share link is created (share-links.js calls
// checkBeforeShare), because a link is public. OCR misses text, so the wording
// everywhere is "check", never "safe".
//
// The image is not part of undo (history.js never snapshots it), so hiding
// keeps the previous image here and the toast's Undo puts it back.

import { state, imageRegistry } from '../state/state.js';
import { render } from '../render/render.js';
import { showNotification } from '../ui/notification.js';
import { askConfirm } from '../ui/dialog.js';
import { findLeaks, scaleLeaks, summarizeLeaks, LEAK_KINDS } from '../render/leak-core.js';
import { rollSources } from '../render/roll-core.js';
import { getCompareImage, ensureCompareImage } from '../render/compare.js';
import { imageToDataUrl } from '../state/serialize.js';
import { LIMITS } from '../share/share-core.js';
import { recognizeWords } from './ocr.js';
import { getPageMeta, activePageId, notifyDocumentChange } from './pages.js';
import { revealSection } from './studio-nav.js';
import { track } from './analytics.js';

const SHARE_PREF = 'glint_leak_check_share';   // '0' turns the check before a link off
const MAX_EDGE = 4200;                          // longest OCR canvas edge
const $ = (id) => document.getElementById(id);

const byImage = new WeakMap();   // decoded image -> findings
const bySrc = new Map();         // a page's dataURL -> findings
const SRC_CACHE_MAX = 60;

let shown = null;      // { image, leaks } listed in the panel now
let lastHide = null;   // { before, after, crop, shotId, shotSrc } for the toast's Undo
let busy = false;

const sizeOf = (img) => ({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
const videoLoaded = () => !!(state.video && state.video.loaded);

function canvasOf(img, scale = 1) {
  const { w, h } = sizeOf(img);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// OCR one image and return its findings in the image's own pixels. Interface
// text is small, so anything but a large screenshot is read at twice its size.
async function scan(img, onProgress) {
  const hit = byImage.get(img);
  if (hit) return hit;
  const { w, h } = sizeOf(img);
  const edge = Math.max(w, h);
  if (!edge) return [];
  const scale = Math.min(edge < 2200 ? 2 : 1, MAX_EDGE / edge);
  const words = await recognizeWords(canvasOf(img, scale), { onProgress });
  const leaks = scaleLeaks(findLeaks(words), 1 / scale);
  byImage.set(img, leaks);
  return leaks;
}

function decode(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function scanSrc(src, onProgress) {
  if (bySrc.has(src)) return bySrc.get(src);
  const img = await decode(src);
  const leaks = img ? await scan(img, onProgress) : [];
  bySrc.set(src, leaks);
  if (bySrc.size > SRC_CACHE_MAX) bySrc.delete(bySrc.keys().next().value);
  return leaks;
}

// ── the panel ────────────────────────────────────────────────────────────────

function setStatus(text) {
  const node = $('leak-status');
  if (node) node.textContent = text || '';
}

function setBusy(on) {
  busy = on;
  const btn = $('leak-check-btn');
  if (btn) { btn.disabled = on; btn.textContent = on ? 'Checking…' : 'Check for private info'; }
}

// A small crop of the screenshot around a finding, so the person sees what it is.
function cropOf(img, box) {
  const pad = Math.round(box.h * 0.35);
  const sx = Math.max(0, box.x - pad), sy = Math.max(0, box.y - pad);
  const { w, h } = sizeOf(img);
  const sw = Math.min(w - sx, box.w + pad * 2), sh = Math.min(h - sy, box.h + pad * 2);
  const c = document.createElement('canvas');
  const scale = Math.min(2, 52 / sh, 440 / sw);   // drawn at 2x for sharp text
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  c.style.width = `${Math.round(c.width / 2)}px`;
  c.style.height = `${Math.round(c.height / 2)}px`;
  c.className = 'leak-crop';
  return c;
}

function renderList() {
  const list = $('leak-list'), hide = $('leak-hide-btn');
  if (!list || !hide) return;
  list.textContent = '';
  const live = shown && shown.image === state.image ? shown.leaks : [];
  list.hidden = hide.hidden = !live.length;
  live.forEach((leak, i) => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox'; box.checked = true; box.dataset.leak = String(i);
    const kind = document.createElement('span');
    kind.className = 'leak-kind';
    const name = LEAK_KINDS[leak.kind][0];
    kind.textContent = name[0].toUpperCase() + name.slice(1);
    label.append(box, kind, cropOf(shown.image, leak.box));
    li.appendChild(label);
    list.appendChild(li);
  });
  syncHideButton();
}

function chosen() {
  if (!shown) return [];
  return [...document.querySelectorAll('#leak-list input[data-leak]')]
    .filter((b) => b.checked).map((b) => shown.leaks[Number(b.dataset.leak)]).filter(Boolean);
}

function syncHideButton() {
  const hide = $('leak-hide-btn');
  if (!hide) return;
  const n = chosen().length;
  hide.disabled = !n;
  hide.textContent = n ? `Hide ${n} selected` : 'Hide selected';
}

function openPanel() {
  const section = $('leak-check');
  if (section) { revealSection(section); section.scrollIntoView({ block: 'nearest' }); }
}

function progressText(status, fraction) {
  if (/recogniz/i.test(status || '')) return `Reading the text… ${Math.round((fraction || 0) * 100)}%`;
  return 'Loading the text reader (about 5 MB the first time)…';
}

// Check the screenshot on the canvas and list what turns up. `from` only feeds analytics.
export async function runLeakCheck({ from = 'panel' } = {}) {
  openPanel();
  if (busy) return null;
  if (videoLoaded()) { showNotification('The check reads still screenshots, not video.', 'error'); return null; }
  const img = state.image;
  if (!img) { showNotification('Load a screenshot first.', 'error'); return null; }
  setBusy(true);
  setStatus('Loading the text reader…');
  try {
    const leaks = await scan(img, (s, p) => setStatus(progressText(s, p)));
    if (state.image !== img) { setStatus(''); return null; }   // the image changed while reading
    shown = { image: img, leaks };
    renderList();
    setStatus(leaks.length
      ? `Found ${summarizeLeaks(leaks)}. Untick anything that is fine to show.`
      : 'Nothing found. The reader can miss text, so have a look yourself too.');
    track('leak_check', { from, found: leaks.length ? 'yes' : 'no' });
    return leaks;
  } catch (e) {
    console.error('[leak-check]', e);
    setStatus('The text reader could not load. Check your connection and try again.');
    return null;
  } finally {
    setBusy(false);
  }
}

// ── hiding ───────────────────────────────────────────────────────────────────

// Cover a box with a mosaic built from one number only: the box's average
// color. A real pixelation keeps a blurred copy of the text, which can be read
// back for short strings; this pattern depends on position alone.
function cover(ctx, box) {
  const pad = Math.max(2, Math.round(box.h * 0.18));
  const x = Math.max(0, Math.floor(box.x - pad)), y = Math.max(0, Math.floor(box.y - pad));
  const w = Math.min(ctx.canvas.width - x, Math.ceil(box.w + pad * 2));
  const h = Math.min(ctx.canvas.height - y, Math.ceil(box.h + pad * 2));
  if (w < 1 || h < 1) return;
  const px = ctx.getImageData(x, y, w, h).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
  const n = px.length / 4;
  r /= n; g /= n; b /= n;
  // Step away from the nearer end of the range so the blocks show on white and on black.
  const dir = (r + g + b) / 3 > 127 ? -1 : 1;
  const cell = Math.max(4, Math.round(h / 3));
  for (let cy = 0; cy * cell < h; cy++) {
    for (let cx = 0; cx * cell < w; cx++) {
      const step = ((cx * 7 + cy * 13) % 5) * 9 * dir;
      const tone = (v) => Math.max(0, Math.min(255, Math.round(v + step)));
      ctx.fillStyle = `rgb(${tone(r)}, ${tone(g)}, ${tone(b)})`;
      ctx.fillRect(x + cx * cell, y + cy * cell, Math.min(cell, w - cx * cell), Math.min(cell, h - cy * cell));
    }
  }
}

// Swap the main image, and the open Roll shot's stored copy with it, so the
// change survives a shot switch and a save.
function setMainImage(img, shotId, shotSrc) {
  state.image = img;
  if (shotId != null && imageRegistry[shotId]) {
    imageRegistry[shotId] = img;
    if (shotSrc) rollSources[shotId] = shotSrc;
  }
}

function undoHide() {
  const h = lastHide;
  if (!h || state.image !== h.after) {
    showNotification('The screenshot changed since then, so there is nothing to put back.', 'error');
    return;
  }
  lastHide = null;
  state.imageCrop = h.crop;
  setMainImage(h.before, h.shotId, h.shotSrc);
  shown = null;
  renderList();
  setStatus('Put back. Nothing is hidden.');
  render();
  notifyDocumentChange();
}

// Cover `leaks` in the main image. Resolves to how many were covered.
async function hideLeaks(leaks) {
  const before = state.image;
  if (!before || !leaks.length) return 0;
  const canvas = canvasOf(before);
  const ctx = canvas.getContext('2d');
  leaks.forEach((l) => cover(ctx, l.box));
  const after = await decode(canvas.toDataURL('image/png'));
  if (!after || state.image !== before) return 0;

  const shotId = state.roll && state.roll.activeShot != null ? state.roll.activeShot : null;
  lastHide = { before, after, crop: state.imageCrop, shotId, shotSrc: shotId != null ? rollSources[shotId] : null };
  setMainImage(after, shotId, shotId != null ? imageToDataUrl(after, 3000, 'image/webp', 0.92) : null);

  // What was left unticked is still there, at the same place in the new image.
  const rest = (byImage.get(before) || []).filter((l) => !leaks.includes(l));
  byImage.set(after, rest);
  shown = { image: after, leaks: rest };
  renderList();
  render();
  notifyDocumentChange();   // the image is not an undo step, so ask for the autosave here
  return leaks.length;
}

async function hideSelected() {
  const picks = chosen();
  if (!picks.length || busy) return;
  if (!shown || shown.image !== state.image) { runLeakCheck(); return; }
  const n = await hideLeaks(picks);
  if (!n) return;
  setStatus(`Hid ${n} ${n === 1 ? 'place' : 'places'} in the screenshot itself, so every export has it.`);
  showNotification(`Hid ${n} ${n === 1 ? 'place' : 'places'}.`, 'success', { action: { label: 'Undo', run: undoHide } });
}

// ── before a share link ──────────────────────────────────────────────────────

export function shareCheckEnabled() {
  try { return localStorage.getItem(SHARE_PREF) !== '0'; } catch (e) { return true; }
}

function setShareCheckEnabled(on) {
  try { localStorage.setItem(SHARE_PREF, on ? '1' : '0'); } catch (e) { /* the choice lasts this visit */ }
}

// The screenshots a share of `kind` publishes: [{ label, image } | { label, src }].
function shareSources(kind) {
  const out = [];
  if (kind === 'tour') {
    const active = activePageId();
    getPageMeta().forEach((p, i) => {
      const label = `page ${i + 1}`;
      if (p.id === active) { if (state.image) out.push({ label, image: state.image }); }
      else if (p.payload && typeof p.payload.image === 'string' && p.payload.image) out.push({ label, src: p.payload.image });
    });
    return out.slice(0, LIMITS.steps);
  }
  if (kind === 'roll') {
    const shots = (state.roll && Array.isArray(state.roll.shots)) ? state.roll.shots : [];
    shots.forEach((s, i) => { if (imageRegistry[s.id]) out.push({ label: `shot ${i + 1}`, image: imageRegistry[s.id] }); });
    return out.slice(0, LIMITS.items);
  }
  if (state.image) out.push({ label: 'this screenshot', image: state.image });
  if (kind === 'compare' && state.compare && state.compare.beforeSrc) out.push({ label: 'the Before image', src: state.compare.beforeSrc });
  return out;
}

const listOf = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

// Runs before a link is created. Resolves to 'go' or 'stop'; a reader that
// cannot load never blocks a share.
export async function checkBeforeShare(kind, { signal, onStatus } = {}) {
  if (!shareCheckEnabled() || videoLoaded()) return 'go';
  const sources = shareSources(kind);
  if (!sources.length) return 'go';
  const hits = [];
  try {
    for (let i = 0; i < sources.length; i++) {
      if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      onStatus && onStatus(sources.length > 1 ? `Checking for private info, ${i + 1} of ${sources.length}…` : 'Checking for private info…');
      const s = sources[i];
      let leaks;
      if (s.image) leaks = await scan(s.image);
      else if (kind === 'compare') { await ensureCompareImage(s.src); const img = getCompareImage(s.src); leaks = img ? await scan(img) : []; }
      else leaks = await scanSrc(s.src);
      if (leaks.length) hits.push({ ...s, leaks });
    }
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    console.error('[leak-check] before share', e);
    return 'go';
  }
  if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError');
  const all = hits.flatMap((h) => h.leaks);
  track('leak_check', { from: 'share', found: all.length ? 'yes' : 'no' });
  if (!all.length) return 'go';

  const where = sources.length === 1 ? hits[0].label : listOf(hits.map((h) => h.label));
  const share = await askConfirm('This may show private info', {
    message: `Found ${summarizeLeaks(all)} in ${where}. A link is public: anyone who has it can read this.`,
    okLabel: 'Share anyway',
    cancelLabel: 'Review',
    danger: true,
  });
  if (share) return 'go';

  // Review: list the findings for the screenshot on the canvas, if it has any.
  openPanel();
  const here = hits.find((h) => h.image && h.image === state.image);
  shown = here ? { image: here.image, leaks: here.leaks } : null;
  renderList();
  const elsewhere = hits.filter((h) => h !== here).map((h) => h.label);
  setStatus([
    here ? `Found ${summarizeLeaks(here.leaks)} here. Untick anything that is fine to show.` : '',
    elsewhere.length ? `Also check ${listOf(elsewhere)}: open it, then run the check there.` : '',
  ].filter(Boolean).join(' '));
  return 'stop';
}

export function bindLeakCheck() {
  $('leak-check-btn')?.addEventListener('click', () => runLeakCheck());
  $('leak-hide-btn')?.addEventListener('click', hideSelected);
  $('leak-list')?.addEventListener('change', syncHideButton);

  const toggle = $('share-leak-check');
  if (toggle) {
    toggle.checked = shareCheckEnabled();
    toggle.addEventListener('change', () => setShareCheckEnabled(toggle.checked));
  }

  // A list belongs to one image; drop it when the canvas shows another.
  if (typeof window !== 'undefined') {
    window.__leakCheckImageCheck = () => {
      if (shown && shown.image !== state.image) { shown = null; renderList(); setStatus(''); }
    };
  }
}
