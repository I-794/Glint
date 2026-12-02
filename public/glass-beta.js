// Beta: the homepage nav as a floating glass pill, drawn with plain CSS
// (backdrop-filter, styles in glass-beta.css). An earlier spike drew it with
// liquidGL (WebGL); it looked almost the same, cost about 300 KB plus a long
// main-thread stall on load, and showed grain where the pill crossed the amber
// section, so it was dropped for this.
//
// This file loads in <head> so html.glass-on is set before first paint and the
// nav does not jump from bar to pill. Phones and tablets keep the normal nav and
// its full-screen menu. Add ?glass=0 to see the page without it.
(function () {
  if (new URLSearchParams(location.search).get('glass') === '0') return;
  if (!window.matchMedia) return;
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  var wide = window.matchMedia('(min-width: 981px)');
  var root = document.documentElement;
  var sync = function () { root.classList.toggle('glass-on', wide.matches); };
  if (wide.addEventListener) wide.addEventListener('change', sync);
  sync();
})();
