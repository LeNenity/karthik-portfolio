// The scroll bar on long pages is one thin bar: it shows how far down you are, and can be dragged. The homepage has none.
export function startScrollBar(signal) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const root = document.documentElement, bar = document.createElement('div'); let room = 0, limit = 0, held = null, frame = 0, rest = 0;
  bar.className = 'scroll-bar'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>'; document.body.append(bar);
  const move = () => { frame = 0; bar.style.transform = `translateY(${(limit ? scrollY / limit * room : 0).toFixed(1)}px)`; };
  const busy = () => { bar.classList.add('is-moving'); clearTimeout(rest); rest = setTimeout(() => bar.classList.remove('is-moving'), 900); };
  const measure = () => { const all = root.scrollHeight, view = innerHeight, high = Math.max(64, Math.min(170, view * view / all)); limit = all - view; room = view - high - 20; bar.style.height = high + 'px'; bar.hidden = limit < view * .8; move(); };
  addEventListener('scroll', () => { busy(); frame ||= requestAnimationFrame(move); }, {passive: true, signal});
  addEventListener('resize', measure, {signal}); new ResizeObserver(measure).observe(document.body); measure();
  bar.addEventListener('pointerdown', e => { held = {y: e.clientY, from: scrollY}; bar.setPointerCapture(e.pointerId); bar.classList.add('is-held'); e.preventDefault(); });
  bar.addEventListener('pointermove', e => { if (held) scrollTo({top: held.from + (e.clientY - held.y) / room * limit, behavior: 'instant'}); });
  for (const type of ['pointerup', 'pointercancel']) bar.addEventListener(type, () => { held = null; bar.classList.remove('is-held'); });
}
