// The floating toolbar and mobile sheet share one inspector. Existing feature
// bindings stay on the original controls as groups are revealed or collapsed.
// Explicit jumps can open an advanced tool even with the compact filter on.
const PHONE = 767;   // v23 — at/below this the Mobile Studio dock+sheet take over
const ACTIVE_KEY = 'glint_studio_group';
const COLLAPSE_KEY = 'glint_section_collapsed';

const TABS = [
  { id: 'design', label: 'Design' },
  { id: 'layers', label: 'Layers' },
  { id: 'import', label: 'Import' },
  { id: 'adjust', label: 'Adjust' },
  { id: 'background', label: 'Background' },
  { id: 'frame', label: 'Frame' },
  { id: 'markup', label: 'Markup' },
  { id: 'ai', label: 'AI' },
  { id: 'export', label: 'Export' },
  { id: 'project', label: 'Project' }
];

// Fallback only: used when a section has no data-group. Mirrors the v20.1 map.
const TITLE_GROUPS = [
  ['Image Upload', 'import'], ['Auto Layout', 'import'],
  ['Image Editing', 'adjust'], ['Color', 'adjust'], ['Smart Palette', 'adjust'], ['Design Variations', 'adjust'], ['Image Settings', 'adjust'],
  ['Background', 'background'], ['Mockup Scenes', 'background'],
  ['Device', 'frame'], ['3D Mockup', 'frame'], ['Mockup Presets', 'frame'], ['Shadow', 'frame'], ['Reflection', 'frame'], ['3D Tilt', 'frame'], ['Canvas', 'frame'],
  ['Annotations', 'markup'], ['Animation', 'markup'], ['Spotlight', 'markup'], ['Privacy', 'markup'], ['Watermark', 'markup'], ['Liquid Glass', 'markup'], ['Film Grain', 'markup'],
  ['Design Agent', 'ai'], ['AI Tools', 'ai'],
  ['Video', 'export'], ['App Store', 'export'], ['Export Settings', 'export'], ['Share', 'export'],
  ['Projects', 'project'], ['Pages', 'project'], ['Templates', 'project'], ['Brand Kit', 'project'], ['Gallery', 'project']
];

function groupForTitle(title) {
  for (const [needle, group] of TITLE_GROUPS) if (title.includes(needle)) return group;
  return 'import';
}

const norm = s => (s || '').toLowerCase().replace(/[^a-z]/g, '');

function loadCollapsed() {
  try { return JSON.parse(localStorage.getItem(COLLAPSE_KEY)) || {}; } catch (e) { return {}; }
}
function saveCollapsed(map) {
  try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(map)); } catch (e) {}
}

let active = 'design';
let sections = [];
let simpleOnly = false;
// Pro sections opened on purpose while in Simple mode (key prompts, Cmd-K).
const peeked = new Set();

function inTier(el) {
  return !simpleOnly || el.hasAttribute('data-simple') || peeked.has(el);
}

export function isPhone() { return window.innerWidth <= PHONE; }

function apply() {
  const narrow = isPhone();
  sections.forEach(({ el, group, titleEl, redundant }) => {
    el.style.display = group === active && inTier(el) ? '' : 'none';
    // Hide a panel's own title when it just repeats the group name (wide only).
    if (redundant && titleEl) {
      titleEl.style.display = narrow ? '' : 'none';
      // A title hidden as redundant can't be the collapse control, so keep that
      // section expanded on wide screens (its body must stay visible).
      if (!narrow) el.classList.remove('collapsed');
    }
  });

  document.body.dataset.panel = active;
  document.querySelectorAll('.rail-btn, .mdock-btn, #layers-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.group === active);
    b.setAttribute('aria-pressed', String(b.dataset.group === active));
  });
  const titleEl = document.getElementById('panel-title');
  if (titleEl) titleEl.textContent = (TABS.find(t => t.id === active) || {}).label || '';
  renderMoreFooter();
}

// v35 — Simple mode footer: "N more tools in Pro mode" with their names.
function renderMoreFooter() {
  const foot = document.getElementById('simple-more');
  if (!foot) return;
  const hidden = simpleOnly
    ? sections.filter(s => !inTier(s.el) && s.group === active)
    : [];
  foot.style.display = hidden.length ? '' : 'none';
  if (!hidden.length) return;
  // First text node only, so title badges ("AI", "CSV → N") stay out.
  const names = hidden.map(s => ((s.titleEl && s.titleEl.firstChild && s.titleEl.firstChild.textContent) || '')
    .replace(/[^\w&/ .-]/g, '').trim()).filter(Boolean);
  foot.querySelector('.simple-more-title').textContent =
    `${hidden.length} more tool${hidden.length === 1 ? '' : 's'}`;
  foot.querySelector('.simple-more-list').textContent = names.join(' · ');
}

export function setSimpleFilter(on) {
  simpleOnly = !!on;
  peeked.clear();
  apply();
}

// v35 — show the sidebar section holding `node` (switching tabs if needed),
// even when Simple mode would hide it. Callers scroll to it afterwards.
export function revealSection(node) {
  const sec = node && node.closest ? node.closest('.sidebar-section') : null;
  if (!sec) return;
  if (!inTier(sec)) peeked.add(sec);
  sec.classList.remove('collapsed');
  sec.querySelector('.section-title')?.setAttribute('aria-expanded', 'true');
  const group = sec.dataset.group;
  if (group && group !== active && TABS.some(t => t.id === group)) setGroup(group);
  else apply();
}

export function setGroup(id) {
  if (!TABS.some(t => t.id === id)) return;
  active = id;
  if (active === 'layers') document.dispatchEvent(new Event('glint:layers-open'));
  try { localStorage.setItem(ACTIVE_KEY, id); } catch (e) {}
  const sidebar = document.querySelector('.sidebar');
  if (sidebar) sidebar.scrollTop = 0;
  apply();
}

export function bindStudioNav() {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;

  const labelByGroup = Object.fromEntries(TABS.map(t => [t.id, t.label]));
  const collapsed = loadCollapsed();

  sections = Array.from(sidebar.querySelectorAll('.sidebar-section')).map(el => {
    const titleEl = el.querySelector('.section-title');
    const title = titleEl ? titleEl.textContent : '';
    const group = el.dataset.group || groupForTitle(title);
    el.dataset.group = group;
    const redundant = !!titleEl && norm(title) === norm(labelByGroup[group]);

    // Collapsible: the title row toggles the section body. Persist per section.
    if (titleEl) {
      const key = norm(title) || group;
      if (collapsed[key] ?? !el.hasAttribute('data-simple')) el.classList.add('collapsed');
      titleEl.setAttribute('role', 'button');
      titleEl.setAttribute('tabindex', '0');
      titleEl.setAttribute('aria-expanded', String(!el.classList.contains('collapsed')));
      const toggle = () => {
        const now = el.classList.toggle('collapsed');
        titleEl.setAttribute('aria-expanded', String(!now));
        const map = loadCollapsed();
        map[key] = now;
        saveCollapsed(map);
      };
      titleEl.addEventListener('click', toggle);
      titleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
    }
    return { el, group, titleEl, redundant };
  });

  const header = document.createElement('div');
  header.className = 'panel-header';
  header.id = 'panel-header';
  header.innerHTML = '<h2 id="panel-title">Design</h2><button id="layers-btn" data-group="layers"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>Layers</button>';
  sidebar.prepend(header);
  header.querySelector('button').onclick = () => setGroup(active === 'layers' ? 'design' : 'layers');

  const foot = document.createElement('div');
  foot.className = 'simple-more';
  foot.id = 'simple-more';
  foot.style.display = 'none';
  foot.innerHTML = '<button type="button" class="simple-more-btn">' +
    '<span class="simple-more-title"></span><span class="simple-more-list"></span>' +
    '<span class="simple-more-cta">Show more</span></button>';
  // Reveal only this group's advanced sections. The saved Simple/Pro
  // preference and the other inspector groups are left alone.
  foot.querySelector('button').addEventListener('click', () => {
    const extra = sections.filter(s => s.group === active && !inTier(s.el));
    extra.forEach(s => peeked.add(s.el));
    apply();
    extra[0]?.el.scrollIntoView({ block: 'start' });
    extra[0]?.titleEl?.focus({ preventScroll: true });
  });
  sidebar.appendChild(foot);

  document.querySelectorAll('.rail-btn').forEach(b =>
    b.addEventListener('click', () => setGroup(b.dataset.group)));

  active = (() => {
    try { return localStorage.getItem(ACTIVE_KEY) || 'design'; } catch (e) { return 'design'; }
  })();

  if (!TABS.some(t => t.id === active)) active = 'design';
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(apply, 150); });

  apply();
}
