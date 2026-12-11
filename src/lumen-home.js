import { finishes, drawLumen, finishPatch } from './state/lumen.js';

const sample = document.querySelector('.lumen-demo');
const canvas = sample.querySelector('canvas');
const frame = sample.querySelector('select');
const edit = sample.querySelector('a');
const swatches = sample.querySelector('.swatches');
let finish = 'Glow';

function updateSample() {
  const colors = finishes[finish];
  drawLumen(canvas.getContext('2d'), canvas, finishPatch(colors).gradient);
  sample.dataset.frame = frame.value;
  sample.style.setProperty('--light', colors[1]);
  edit.href = '/editor/?sample=weather&finish=' + finish + '&frame=' + frame.value;
  for (const btn of swatches.children) btn.setAttribute('aria-pressed', String(btn.title === finish));
}

for (const [name, colors] of Object.entries(finishes)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = name;
  btn.setAttribute('aria-label', name);
  btn.style.setProperty('--swatch', 'linear-gradient(145deg,' + colors.join(',') + ')');
  btn.addEventListener('click', () => {
    finish = name;
    updateSample();
  });
  swatches.append(btn);
}
frame.addEventListener('change', updateSample);
updateSample();

// Load the same 3D renderer used by the editor only after the device tab opens.
// Its original static shot remains usable when WebGL isn't available.
const stage = document.getElementById('look-stage');
const orbit = document.getElementById('sample-orbit');
const screen = document.querySelector('#rvg img');
const model = { device: 'macbook', material: 'graphite', scene: 'studio', orbitX: 8, zoom: .63 };
let drawDevice;
function drawOrbit() {
  if (stage.getAttribute('aria-labelledby') !== 'tab-dev') return;
  model.orbitY = Number(orbit.value);
  try {
    const surface = drawDevice(model, 1120, 630, screen, drawOrbit);
    if (!surface || surface.parentNode) return;
    surface.setAttribute('aria-label', 'Laptop displaying a dashboard');
    stage.append(surface);
    orbit.hidden = false;
  } catch {
    orbit.hidden = true;
    stage.querySelector('canvas')?.remove();
  }
}
orbit.addEventListener('input', drawOrbit);
new MutationObserver(async () => {
  if (stage.getAttribute('aria-labelledby') !== 'tab-dev') return;
  try {
    const module = await import('./render/mockups-3d.js');
    await screen.decode();
    drawDevice = module.render3dMockup;
    drawOrbit();
  } catch { /* keep the static device */ }
}).observe(stage, { attributes: true, attributeFilter: ['aria-labelledby'] });
