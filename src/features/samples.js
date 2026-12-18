// v42.1 — Sample screenshots for the empty editor.
//
// A visitor with no screenshot at hand had nothing to do: the empty canvas only
// offered an upload, and a Gallery "Use this look" link applied its look to
// nothing. The two samples are the fictional app UIs the site shots use, saved
// raw by scripts/build-samples.mjs (public/samples/). A sample goes through the
// same loadImageFromSrc() path as an upload, but is not added to the asset
// library, since it is not the person's own image.

import { showNotification } from '../ui/notification.js';
import { loadImageFromSrc } from './upload.js';
import { track } from './analytics.js';

const SAMPLES = {
  desktop: { label: 'Dashboard', src: '/samples/desktop.webp' },
  phone: { label: 'Phone app', src: '/samples/phone.webp' }
};

const PHONE_FRAMES = ['iphone', 'iphone16pro', 'pixel', 'watch'];

// The sample that suits a look: a phone frame wants a tall screenshot.
export function sampleForLook(lookState) {
  const frame = lookState && lookState.deviceFrame && lookState.deviceFrame.type;
  return PHONE_FRAMES.includes(frame) ? 'phone' : 'desktop';
}

let loading = false;

// Loads a sample as the main image. Resolves to true once it is on the canvas.
// `from` only feeds analytics (which sample, and where it was picked).
export function loadSample(name = 'desktop', { from = 'empty', message } = {}) {
  const sample = Object.prototype.hasOwnProperty.call(SAMPLES, name) ? SAMPLES[name] : null;
  if (!sample || loading) return Promise.resolve(false);
  loading = true;
  setBusy(true);
  return new Promise((resolve) => {
    const done = (ok) => { loading = false; setBusy(false); resolve(ok); };
    loadImageFromSrc(sample.src, {
      label: 'Sample screenshot',
      message: message || `${sample.label} sample loaded. Drop in your own screenshot any time.`,
      onLoad: () => { track('sample_used', { sample: name, from }); done(true); },
      onError: () => { showNotification('Could not load the sample. Check your connection and try again.', 'error'); done(false); }
    });
  });
}

function setBusy(on) {
  document.querySelectorAll('.upload-sample').forEach((b) => { b.disabled = on; });
}

export function bindSamples() {
  document.querySelectorAll('.upload-sample[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => loadSample(btn.dataset.sample, { from: 'empty' }));
  });
}
