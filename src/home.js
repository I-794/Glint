import { studioLooks, treatment } from './state/lumen.js';
import { state } from './state/state.js';
import { FRAME_INSETS } from './state/presets.js';
import { drawDeviceFrame } from './render/frames.js';
import { drawShadow } from './render/shadow.js';
import { drawBackground } from './render/background.js';

const $ = id => document.getElementById(id);
const sample = new Image();
sample.src = '/shots/lumen-sample.png';
const canvas = $('demo-canvas');
const ctx = canvas.getContext('2d');
let selected = 0;
let frame = 'macos';

function pressed(button) {
  for (const other of button.parentElement.children) other.setAttribute('aria-pressed', String(other === button));
}

function draw() {
  const look = treatment(studioLooks[selected]);
  Object.assign(state, look.state);
  state.deviceFrame.type = frame;
  const name = look.label.toLowerCase();
  $('open-glint').href = '/editor/?look=' + name + (frame ? '&frame=' + frame : '');
  if (!sample.naturalWidth) return;
  const top = FRAME_INSETS[frame]?.top || 0;
  const height = canvas.height - state.padding * 2 - top;
  const width = height * sample.width / sample.height;
  const x = (canvas.width - width) / 2;
  const y = state.padding;
  drawBackground(ctx, canvas, true);
  drawShadow(ctx, canvas, x, y, width, height + top);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height + top, state.borderRadius);
  ctx.clip();
  ctx.drawImage(sample, x, y + top, width, height);
  drawDeviceFrame(ctx, x, y, width, height + top);
  ctx.restore();
  canvas.setAttribute('aria-label', 'Dashboard · ' + look.label + ' · ' + (frame || 'no frame'));
}

studioLooks.forEach(([name, a, b, c], index) => {
  const button = document.createElement('button');
  button.title = name;
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-pressed', String(index === selected));
  button.style.background = `linear-gradient(135deg, ${a}, ${b}, ${c})`;
  button.onclick = () => { selected = index; pressed(button); draw(); };
  $('demo-looks').append(button);
});
for (const button of $('demo-frames').children) {
  button.onclick = () => { frame = button.dataset.frame; pressed(button); draw(); };
}
sample.onload = draw;
draw();

for (const button of $('agent-examples').children) {
  button.onclick = () => {
    const image = document.querySelector('#agent-demo img');
    image.src = '/shots/' + button.dataset.example + '.webp';
    image.alt = 'Example edit · ' + button.textContent;
    pressed(button);
  };
}

// Load Three only when the device approaches the viewport. Keep the still
// usable without WebGL, including on browsers that disable hardware acceleration.
const stage = $('device-stage');
const orbit = $('orbit');
const observer = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  observer.disconnect();
  startDevice().catch(useStill);
}, { rootMargin: '280px' });
observer.observe(stage);

function useStill() {
  stage.classList.add('still');
  stage.style.setProperty('--turn', orbit.value / 2 + 'deg');
}

async function startDevice() {
  await sample.decode();
  const { render3dMockup } = await import('./render/mockups-3d.js');
  const model = { device: 'macbook', material: 'silver', scene: 'studio', orbitX: 12, zoom: .68, envReflections: true };
  function paint() {
    try {
      model.orbitY = +orbit.value;
      const result = render3dMockup(model, 1200, 800, sample, paint);
      if (result && !stage.contains(result)) {
        result.setAttribute('aria-label', 'Rotatable laptop displaying a dashboard');
        result.setAttribute('role', 'img');
        stage.replaceChildren(result);
      }
    } catch {
      repaint = useStill;
      useStill();
    }
  }
  repaint = paint;
  paint();
}

let repaint = useStill;
let pointer = null;
orbit.oninput = () => repaint();
stage.onpointerdown = event => {
  if (pointer || event.button !== 0) return;
  stage.setPointerCapture(event.pointerId);
  pointer = { x: event.clientX, angle: +orbit.value, id: event.pointerId };
};
stage.onpointermove = event => {
  if (pointer?.id !== event.pointerId) return;
  orbit.value = pointer.angle + (event.clientX - pointer.x) / stage.clientWidth * 165;
  repaint();
};
stage.onlostpointercapture = () => { pointer = null; };
