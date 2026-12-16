// Hero logo -> navbar "docking" animation, rewritten to avoid the jitter of the current site.
//
// Why the current one jitters (Polar-Flows.github.io assets/js/main.js ~880-1030):
//  - 3 scroll listeners (2 throttled + 1 raw) run the handler several times per frame, the throttled
//    trailing calls land late with stale values.
//  - The scroll range is derived from window.innerHeight / hero offsetHeight on every event; on iOS the
//    URL bar collapsing changes innerHeight mid-scroll, so progress jumps (abrupt moves / size jumps).
//  - Resize events fired by the toolbar pause the animation, then a separate code path repositions it.
//  - It animates top/left/width (layout every frame) instead of transform.
//
// This version: one passive listener + rAF, geometry measured once (and only re-measured when the
// *width* changes), transform-only, progress clamped to [0,1] so overscroll can never oversize it.
// The logo simply travels with the page and shrinks until it docks; during iOS rubber-band at the top it
// follows the bounce instead of growing. Without JS the static hero logo + navbar logo are shown.
(() => {
  const start = document.querySelector('[data-logo-start]'); // static <img> in the hero
  const slot = document.querySelector('[data-logo-slot]');   // fixed-size box in the navbar
  if (!start || !slot) return;
  const root = document.documentElement;
  let onScroll = () => {};

  // Mobile menu: dock the logo while it is open (the fly logo must never cover the panel),
  // and close the menu after a link is tapped. Works with or without the animation.
  const menu = document.querySelector('details.menu');
  if (menu) {
    menu.addEventListener('toggle', () => { root.classList.toggle('menu-open', menu.open); onScroll(); });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }

  // Reduced motion: no flight. Static hero logo and navbar logo are both shown (CSS default).
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('js-logo');

  const fly = start.cloneNode();
  fly.removeAttribute('data-logo-start');
  fly.alt = '';
  fly.setAttribute('aria-hidden', 'true');
  fly.className = 'logo-fly';
  document.body.appendChild(fly);

  let g = null;
  let lastWidth = 0;
  let queued = false;

  const measure = () => {
    const y = window.scrollY;
    const s = start.getBoundingClientRect();
    const e = slot.getBoundingClientRect(); // navbar is position:fixed, so viewport coords are final
    g = {
      x0: s.left, y0: s.top + y, w0: s.width,
      x1: e.left, y1: e.top + (e.height - s.height * (e.width / s.width)) / 2, w1: e.width,
    };
    // Longer, calmer flight: the logo drifts up a little slower than the page (factor dist/range),
    // so the shrink plays out over ~1.6x the distance (capped at 260px). Because it also shrinks,
    // its bottom edge still rises faster than the headline below it, so they never overlap.
    g.dist = Math.max(1, g.y0 - g.y1);
    g.range = Math.max(g.dist, Math.min(260, g.dist * 1.6));
    fly.style.width = `${g.w0}px`;
    lastWidth = document.documentElement.clientWidth;
  };

  const update = () => {
    queued = false;
    if (!g) measure();
    const sy = window.scrollY;
    const menuOpen = root.classList.contains('menu-open');
    const p = menuOpen ? 1 : Math.min(1, Math.max(0, sy / g.range));
    const e = 1 - (1 - p) * (1 - p);              // ease-out for size and x: shrinks early, settles softly
    const x = g.x0 + (g.x1 - g.x0) * e;
    const y = p < 1 ? g.y0 - sy * (g.dist / g.range) : g.y1; // drifts with content (incl. iOS bounce), then docks
    const s = 1 + (g.w1 / g.w0 - 1) * e;
    fly.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    root.classList.toggle('logo-docked', p >= 1);
    root.classList.add('logo-ready'); // CSS keeps the fly logo hidden until it has a real position
  };

  onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  const onResize = () => {
    // Ignore height-only resizes (mobile toolbar show/hide); re-measure only on width change.
    if (document.documentElement.clientWidth === lastWidth) return;
    measure();
    update();
  };

  // Geometry is in document coordinates, so this works for deep links / reloads mid-page
  // (no forced scrollTo(0,0) like the current site).
  // Position right away (the script runs at the end of <body>, and the <img> has width/height,
  // so layout is known), then re-measure once web fonts and images have settled.
  const init = () => { measure(); update(); };
  init();
  window.addEventListener('load', init);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(init);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
})();
