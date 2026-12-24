// Things that hang. Each one is a small pendulum: wind and hands push it, weight brings it back.
const items = new Set(), still = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0, last = 0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const level = () => window.siteTier?.level ?? 1;

/** Wind along the page, about -1 to 1: long lulls, with gusts that travel from left to right. */
export const wind = (time, x = 0) => {
  const t = time - x * .0011, gust = Math.max(0, Math.sin(t * .43) * .6 + Math.sin(t * .19 + 1.7) * .55);
  return gust * gust * (.75 + .35 * Math.sin(t * 2.1)) + Math.sin(t * .9) * .07;
};

/**
 * Hangs an element so that it swings about its own transform-origin.
 *   period  seconds for one swing        drag    how soon it settles
 *   wind    how much the wind moves it   follow  other elements that lean with it: [element, share, resting angle]
 */
export function hang(el, {period = 1.9, drag = 1.1, breeze = 1, follow = [], rest = 0, hold = el, touch = 1} = {}) {
  const item = {el, a: 0, v: 0, pull: (Math.PI * 2 / period) ** 2, drag, breeze, follow: follow.map(([node, share, base]) => ({node, share, base, a: 0})), rest, x: 0, seen: false, shown: null};
  hold.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') push(item, clamp(event.movementX, -30, 30) * 3.4 * touch); }, {passive: true});
  new IntersectionObserver(([entry]) => { item.seen = entry.isIntersecting; item.x = entry.boundingClientRect.left; wake(); }).observe(hold);
  // Things on pages that have gone are let go of. The homepage is only put aside.
  for (const i of items) if (!i.el.isConnected && !i.el.closest('[data-kept]')) items.delete(i);
  items.add(item);
  return {push: by => push(item, by)};
}
function push(item, by) { if (still.matches) return; item.v = clamp(item.v + by, -170, 170); wake(); }

function tick(now) {
  frame = 0;
  const time = now / 1000, dt = Math.min(.034, time - last); last = time;
  let busy = false;
  const calm = level() > 1;
  for (const i of items) {
    if (!i.seen) continue;
    // Degrees. Small steps, so it never gains energy from a slow frame.
    for (let n = 0; n < 2; n++) { const h = dt / 2, force = calm ? 0 : wind(time, i.x) * 95 * i.breeze; i.v += (force - Math.sin(i.a / 57.3) * 57.3 * i.pull - i.v * i.drag) * h; i.a += i.v * h; }
    const settled = calm && Math.abs(i.a) < .06 && Math.abs(i.v) < .3;
    if (!settled) busy = true; else i.a = i.v = 0;
    const angle = i.rest + i.a;
    if (i.shown === null || Math.abs(i.shown - angle) > .012) { i.shown = angle; i.el.style.rotate = angle.toFixed(2) + 'deg'; }
    for (const f of i.follow) { f.a += (i.a * f.share - f.a) * Math.min(1, dt * 7); f.node.style.rotate = (f.base + f.a).toFixed(2) + 'deg'; }
  }
  if (busy) wake();
}
function wake() { if (frame || still.matches || document.hidden) return; if (performance.now() / 1000 - last > .2) last = performance.now() / 1000; frame = requestAnimationFrame(tick); }
document.addEventListener('visibilitychange', wake);
