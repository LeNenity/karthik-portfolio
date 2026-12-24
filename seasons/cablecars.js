// The end of every page: two hills with a station on each, and cable cars gliding over the valley between them.
import {cloud, LEAF, plant, seeded, shrub} from './scenery.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, color, width, ...p) => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const LAND = {autumn: ['#d9a27a', '#c98d55', '#b9a04c', '#a08e40'], summer: ['#a9c3a0', '#8fb578', '#83b05c', '#6c9c4b'], spring: ['#d8c3cc', '#a9c68e', '#9cc673', '#84b25d'], night: ['#4d4380', '#5d5390', '#8d85ae', '#a29ac2']};
const PAINT = ['#d9503f', '#f0b13c', '#3f8f9a', '#f6efe0', '#6f8fc9', '#7fae62'];

// A cabin hangs from (0, 0), about 46 wide and 74 tall.
const cabin = (color, scale, night) => {
  const el = document.createElement('canvas'), c = el.getContext('2d'); el.width = Math.ceil(64 * scale); el.height = Math.ceil(92 * scale); c.scale(scale, scale); c.translate(32, 6);
  box(c, -9, -4, 18, 7, 3, '#4b4a55'); line(c, '#4b4a55', 3.4, 0, 0, 0, 14, -7, 22); line(c, '#4b4a55', 3.4, 0, 14, 7, 22);
  box(c, -21, 21, 42, 6, 3, '#4b4a55'); box(c, -24, 25, 48, 47, 11, color); c.save(); c.beginPath(); c.roundRect(-24, 25, 48, 47, 11); c.clip(); c.fillStyle = 'rgba(40,20,30,.16)'; c.fillRect(13, 25, 12, 47); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-24, 56, 48, 3.5); c.restore();
  const g = night ? '#ffe39a' : '#d6eef4'; box(c, -19, 31, 17, 21, 4, g); box(c, 2, 31, 17, 21, 4, g); if (!night) { c.fillStyle = 'rgba(255,255,255,.6)'; for (const x of [-17, 4]) { c.beginPath(); c.moveTo(x, 47); c.lineTo(x + 8, 33); c.lineTo(x + 12, 33); c.lineTo(x + 4, 47); c.fill(); } }
  line(c, 'rgba(40,20,30,.35)', 1.4, 0, 30, 0, 70); box(c, -15, 71, 30, 4, 2, '#4b4a55'); return el;
};

export function startCableCars(still, signal) {
  const holder = document.querySelector('.ropeway');
  if (!holder) return;
  const [ground, sheet] = holder.querySelectorAll('canvas'), g = ground.getContext('2d'), c = sheet.getContext('2d'), site = window.siteTier;
  const night = document.body.dataset.page === 'outpost-07', season = night ? 'night' : document.documentElement.dataset.season || 'autumn', tones = LAND[season], leaf = LEAF[season];
  let W, H, k, ratio, art, ends, cars = [], turn = 0, seen = false, frame = 0, last = 0, time = 0, half = false, near = false, px = -1e4, py = 0, push = 0;
  // Two wires, one each way. Between the stations they sag like a real rope.
  const wire = (x, lane) => { const t = (x - ends[0]) / (ends[1] - ends[0]); return mix(ends[2], ends[3], t) + ends[4] * 4 * t * (1 - t) + lane * 15 * k; };

  // The ground: a flat top under each station, then one slope down to the valley. Everything that stands on it asks here.
  const FLAT = 152, RX = 25, valley = x => H - (34 - Math.sin(x * .006 + 2) * -9 - Math.sin(x * .017) * -3) * k;
  const hill = (x, end) => { const way = end ? -1 : 1, d = way * (x - ends[end]) / k, top = ends[2 + end] + FLAT * k, t = clamp((d - 62) / (W < 768 ? 190 : 330)); return mix(top + Math.max(0, -d - 40) * .05 * k, H + 6, t * t * (3 - 2 * t)); };
  const land = x => Math.min(hill(x, 0), hill(x, 1), valley(x));
  // Drawn around the wheel that turns the rope: (0, 0) is where the front wire meets it.
  const station = end => {
    const way = end ? -1 : 1, X = ends[end], Y = ends[2 + end] + 15 * k; g.save(); g.translate(X, Y); g.scale(way * k, k);
    for (const x of [-66, 26]) { const deep = (hill(X + way * x * k, end) - Y) / k; box(g, x, 88, 12, deep - 82, 1, '#8c7c74'); }
    box(g, -36, -26, 78, 112, 0, night ? '#6f68a0' : '#e4d3bb'); box(g, -84, -30, 50, 116, 2, night ? '#8f88b8' : '#f7ecd8'); box(g, -75, -8, 32, 34, 2, night ? '#ffe39a' : '#9cc4d2'); line(g, night ? '#8f88b8' : '#f7ecd8', 2.4, -59, -8, -59, 26); box(g, -84, 44, 50, 6, 0, '#d9503f');
    box(g, 36, -28, 7, 116, 1, '#8c7c74'); box(g, -92, 84, 146, 12, 2, '#a5948a');
    g.fillStyle = '#b8472f'; g.beginPath(); g.moveTo(-100, -28); g.lineTo(-76, -58); g.lineTo(36, -58); g.lineTo(60, -28); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,235,210,.22)'; g.beginPath(); g.moveTo(-100, -28); g.lineTo(-76, -58); g.lineTo(-60, -58); g.lineTo(-80, -28); g.fill(); box(g, -96, -30, 152, 6, 2, '#8f3423');
    box(g, -3, -26, 6, 19, 1, '#4b4a55'); g.restore();
  };
  // A pine keeps its green whatever the season.
  const hue = (kind, i) => leaf[kind !== 'pine' || night ? i % leaf.length : season === 'autumn' ? 3 : i % 2 * 2 + 1];
  function scenery() {
    const r = seeded(41), small = W < 768;
    const range = (base, high, color, q, shift) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 16; x += 16) g.lineTo(x, base - (Math.sin(x * .0032 * q + shift) * .6 + Math.sin(x * .0083 * q + shift * 2) * .4) * high); g.lineTo(W, H); g.fill(); };
    if (!night) for (const [a, b, z, kind] of [[.27, 74, .62, 1], [.52, 52, .5, 3], [.77, 88, .66, 5]]) { g.globalAlpha = .75; cloud(g, a * W, b * k, z * k, kind, '#fffaf4', '#fff'); } g.globalAlpha = 1;
    range(H - 118 * k, 26 * k, tones[0], 1, 1.4); range(H - 78 * k, 18 * k, tones[1], 1.4, 4);
    for (let i = 0; i < W / 62; i++) { const x = (i + r() * .9) * 62; if (Math.sin(x * .011) + r() < .35) continue; const kind = night ? 'pine' : ['round', 'pine', 'tall', 'wide'][Math.floor(r() * 4)]; plant(g, kind, x, H - 66 * k + r() * 8, (.5 + r() * .22) * k * 1.1, hue(kind, Math.floor(r() * leaf.length)), i + 3); }
    for (const end of [0, 1]) { g.fillStyle = tones[2]; g.beginPath(); g.moveTo(0, H + 8); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, hill(x, end)); g.lineTo(W, H + 8); g.fill(); }
    g.fillStyle = tones[3]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, valley(x)); g.lineTo(W, H); g.fill();
    station(0); station(1);
    const [x0, x1] = ends, kinds = night ? ['pine', 'bare', 'pine'] : ['wide', 'pine', 'birch', 'round', 'tall'], spots = [[x0 - 128 * k, .95], [x0 + 120 * k, .72], [x0 + 236 * k, .95], [x1 + 126 * k, .9], [x1 - 132 * k, .8], [x1 - 250 * k, 1.05], ...(small ? [] : [[W * .37, .92], [W * .41, .7], [W * .63, .98]])];
    spots.forEach(([x, z], i) => plant(g, kinds[i % kinds.length], x, land(x) + (x > x0 + 330 * k && x < x1 - 330 * k ? 12 : 3) * k, z * k, hue(kinds[i % kinds.length], i * 2), i + 20)); for (let i = 0; i < W / 120; i++) shrub(g, r() * W, H - 6 - r() * 10, (.7 + r() * .4) * k, leaf[i % leaf.length][0], leaf[i % leaf.length][1], i);
    if (!night) for (let i = 0; i < W / 46; i++) { const x = r() * W, y = H - 5 - r() * 16 * k; g.fillStyle = ['#fff6e2', '#f6c24d', '#ee8a6a'][i % 3]; g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); }
  }
  const size = () => {
    const w = holder.clientWidth, h = holder.clientHeight; if (!w || w === W && h === H && ratio === site.ratio(1.75)) return;
    W = w; H = h; k = w < 768 ? .74 : 1; ratio = site.ratio(1.75);
    const small = w < 768, inset = small ? 46 : Math.max(104, W * .062), top = small ? 62 : 116; ends = [inset, W - inset, top + 14 * k, top, (small ? 24 : 40) * k];
    for (const el of [ground, sheet]) { el.width = W * ratio; el.height = H * ratio; } g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H); scenery();
    art = PAINT.map(color => cabin(color, k * ratio, night));
    const n = small ? 3 : W > 1500 ? 6 : 5; cars = Array.from({length: n}, (_, i) => cars[i] || {at: (i + .12) / n, a: 0, v: 0}); cars.length = n;
    paint(); wake();
  };
  // `at` goes once round: along the front wire, round the far wheel, back along the other, round the near one.
  const place = q => {
    const long = ends[1] - ends[0], half = Math.PI * RX * .8 * k, whole = 2 * (long + half); let d = q.at * whole;
    if (d < long) { const x = ends[0] + d; return {x, y: wire(x, 1), z: 1}; } d -= long;
    if (d < half) { const a = d / half * Math.PI; return {x: ends[1] + Math.sin(a) * RX * k, y: ends[3] + (7.5 + Math.cos(a) * 7.5) * k, z: .92 + Math.cos(a) * .08}; } d -= half;
    if (d < long) { const x = ends[1] - d; return {x, y: wire(x, 0), z: .84}; } d -= long;
    const a = d / half * Math.PI; return {x: ends[0] - Math.sin(a) * RX * k, y: ends[2] + (7.5 - Math.cos(a) * 7.5) * k, z: .92 - Math.cos(a) * .08};
  };
  function paint() {
    if (!art) return;
    c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H);
    const steel = night ? '#c9c3e6' : '#5b5563';
    for (const end of [0, 1]) { c.save(); c.translate(ends[end], ends[2 + end] + 7.5 * k); c.scale(1, .3); c.strokeStyle = steel; c.lineWidth = 5 * k; c.beginPath(); c.arc(0, 0, RX * k, 0, TAU); c.stroke(); c.rotate(-turn); c.lineWidth = 3 * k; for (let i = 0; i < 3; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(-RX * k, 0); c.lineTo(RX * k, 0); c.stroke(); } c.restore(); }
    for (const lane of [0, 1]) { c.strokeStyle = steel; c.lineWidth = lane ? 2.2 : 1.6; c.beginPath(); for (let i = 0; i <= 90; i++) { const x = mix(ends[0], ends[1], i / 90); c.lineTo(x, wire(x, lane)); } c.stroke(); }
    cars.map((q, i) => ({...place(q), a: q.a, img: art[i % 6]})).sort((a, b) => a.z - b.z).forEach(({x, y, z, a, img}) => { c.save(); c.translate(x, y); c.rotate(a); c.drawImage(img, -32 * k * z, -6 * k * z, 64 * k * z, 92 * k * z); c.restore(); });
  }
  function step(dt) {
    time += dt; turn += dt * 30 / (RX * k); push *= Math.exp(-dt * 6);
    cars.forEach((q, i) => {
      q.at = (q.at + dt * 30 / (ends[1] - ends[0]) / 2) % 1; const {x, y} = place(q);
      if (near && Math.abs(px - x) < 34 * k && py > y - 8 && py < y + 84 * k) q.v += clamp(push, -40, 40) * dt * -.9;
      q.v += (-(q.a - Math.sin(time * 1.1 + i * 2.1) * .022) * 9 - q.v * 1.1) * dt; q.a = clamp(q.a + q.v * dt, -.42, .42);
    });
  }
  const tick = now => { frame = 0; if (site.level > 1 && (half = !half)) return wake(); const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); paint(); wake(); };
  const wake = () => { if (frame || !art || !seen || signal?.aborted || document.hidden || still.matches) return; if (performance.now() - last > 300) last = performance.now(); frame = requestAnimationFrame(tick); };
  holder.addEventListener('pointermove', e => { const b = holder.getBoundingClientRect(), x = e.clientX - b.left; if (near) push += clamp(x - px, -30, 30); px = x; py = e.clientY - b.top; near = true; }, {passive: true});
  holder.addEventListener('pointerleave', () => { near = false; });
  // Nothing is drawn, or even prepared, until the end of the page is getting close.
  new IntersectionObserver(([e], self) => { if (!e.isIntersecting) return; self.disconnect(); new ResizeObserver(size).observe(holder); }, {rootMargin: '700px'}).observe(holder);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(holder);
  document.addEventListener('visibilitychange', wake, {signal}); document.addEventListener('tier-change', size, {signal}); still.addEventListener('change', wake, {signal});
}
