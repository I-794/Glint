import { studioLooks, treatment } from '../state/lumen.js';
// v39.5 Amplified — open the editor with a Gallery look applied.
//
// The site's Gallery links each card to /editor/?look=<name>. On load we apply
// that look (state/site-looks.js) on top of the fresh editor state, as one undo
// step, and strip the parameter so a refresh starts clean. Unknown names are
// ignored. Runs last in init() so its toast replaces the "Glint loaded" one.

import { state } from '../state/state.js';
import { saveStateToHistory } from '../state/history.js';
import { render } from '../render/render.js';
import { showNotification } from '../ui/notification.js';
import { LOOKS, mergeLook } from '../state/site-looks.js';

export function bindLookLink() {
  const params = new URLSearchParams(location.search);
  const frame = params.get('frame');
  const name = params.get('look');
  if (!name) return;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  const studio = studioLooks.find(([label]) => label.toLowerCase() === name);
  const look = studio ? treatment(studio) : Object.prototype.hasOwnProperty.call(LOOKS, name) ? LOOKS[name] : null;
  if (!look) return;

  saveStateToHistory();
  mergeLook(state, look.state);
  if (studio && ['macos', 'chrome'].includes(frame)) state.deviceFrame.type = frame;
  window.__updateUIFromState && window.__updateUIFromState();
  render();
  showNotification(`${look.label} is ready. Drop in a screenshot to use it.`, 'success');
}
