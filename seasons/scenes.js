// The moving picture at the top of each page. Every page has its own, and each one shows what the project
// does. You play with the things in it, not with buttons. They are drawings: only numbers stated on the page are real.
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const spring = t => t >= 1 ? 1 : t <= 0 ? 0 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 7.5);   // arrives, overshoots a little, settles
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, color, width, ...p) => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
// Every glow is one small picture per colour, stretched to size: far cheaper than a new gradient each frame.
const halos = new Map();
const glow = (c, x, y, r, color, a = 1) => {
  if (r <= 0 || a <= 0) return;
  let halo = halos.get(color);
  if (!halo) { halo = document.createElement('canvas'); halo.width = halo.height = 128; const h = halo.getContext('2d'), g = h.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, color); g.addColorStop(1, color[0] === '#' ? color + '00' : color.replace(/[\d.]+\)$/, '0)')); h.fillStyle = g; h.fillRect(0, 0, 128, 128); halos.set(color, halo); }
  const was = c.globalAlpha; c.globalAlpha = Math.min(1, was * a); c.drawImage(halo, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
};
const hills = (c, s, base, height, color, k = 1, shift = 0) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, s.h); for (let x = 0; x <= s.w + 20; x += 20) c.lineTo(x, base - (Math.sin(x * .004 * k + shift) * .6 + Math.sin(x * .011 * k + shift * 2) * .4) * height); c.lineTo(s.w, s.h); c.fill(); };
const puff = (c, x, y, k, color) => { c.fillStyle = color; c.beginPath(); for (const [a, b, r] of [[-62, 4, 28], [-28, -16, 38], [18, -22, 44], [58, -2, 31]]) { c.moveTo(x + (a + r) * k, y + b * k); c.arc(x + a * k, y + b * k, r * k, 0, TAU); } c.roundRect(x - 90 * k, y + 1 * k, 179 * k, 31 * k, 16 * k); c.fill(); };
// A scrap of paper with typed words on it, kept inside the picture.
const tag = (c, s, x, y, text, {color = '#4a3220', paper = '#fff6e0', size = 16, k = 1, turn = -.03} = {}) => {
  if (k <= .02) return;
  c.save(); c.font = `700 ${size}px "Courier Prime", monospace`; const w = c.measureText(text).width + 24;
  c.translate(clamp(x, w / 2 + 6, s.w - w / 2 - 6), y); c.rotate(turn); c.scale(k, k);
  c.shadowColor = 'rgba(30,14,4,.35)'; c.shadowBlur = 9; c.shadowOffsetY = 3; box(c, -w / 2, -size * .95, w, size * 1.9, 3, paper); c.shadowColor = 'transparent';
  c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, 0, size * .32); c.restore();
};
const sound = (() => {
  let audio, out;
  return play => { try { if (!audio) { audio = new AudioContext(); out = audio.createDynamicsCompressor(); out.connect(audio.destination); } audio.resume(); play(audio, out, audio.currentTime); } catch {} };
})();

// ---- Outpost 07: tap the sun and a flare is on its way; tap the base to raise its shield before it lands
// Scenery that never moves is painted once and kept.
const kept = new Map();
const backdrop = (c, s, key, paint) => {
  let b = kept.get(key); if (!b || b.w !== s.w || b.h !== s.h) { const r = Math.min(devicePixelRatio || 1, 1.5), el = document.createElement('canvas'), g = el.getContext('2d'); el.width = Math.ceil(s.w * r); el.height = Math.ceil(s.h * r); g.scale(r, r); paint(g); kept.set(key, b = {w: s.w, h: s.h, el}); }
  c.drawImage(b.el, 0, 0, s.w, s.h);
};
const tree = (c, x, y, z, a = '#5f9a4a', b = '#74b058', d = '#8cc46a') => { line(c, '#80573a', 7 * z, x, y, x, y - 34 * z); dot(c, x - 17 * z, y - 42 * z, 19 * z, a); dot(c, x + 17 * z, y - 44 * z, 20 * z, b); dot(c, x, y - 58 * z, 24 * z, b); dot(c, x - 6 * z, y - 64 * z, 13 * z, d); };
const bush = (c, x, y, z, a = '#5b9447', b = '#73ad57') => { dot(c, x - 18 * z, y - 9 * z, 14 * z, a); dot(c, x + 18 * z, y - 9 * z, 15 * z, a); dot(c, x, y - 15 * z, 19 * z, b); };
const bloom = (c, x, y, color, z = 1) => { line(c, '#5b8f3e', 1.8 * z, x, y, x, y - 13 * z); for (let i = 0; i < 5; i++) dot(c, x + Math.cos(i * 1.257) * 3.4 * z, y - 14 * z + Math.sin(i * 1.257) * 3.4 * z, 2.6 * z, color); dot(c, x, y - 14 * z, 2 * z, '#fff3b0'); };
// Flats, the way they look from a roof in Singapore.
const flats = (c, base, wide, seed, tall = 1) => { const r = seeded(seed), BAND = ['#e2694a', '#3f8fb0', '#e0a53a', '#6aa35c', '#c96a92']; for (let x = -30, n = 0; x < wide; n++) { const w = 130 + r() * 90, h = (120 + r() * 130) * tall, y = base - h; box(c, x, y, w, h, 2, n % 2 ? '#f1ead9' : '#e6e2d8'); c.fillStyle = BAND[n % 5]; c.fillRect(x, y, 17, h); c.fillRect(x, y, w, 7); for (let j = 0; j < h / 23 - 1; j++) { c.fillStyle = 'rgba(70,92,118,.5)'; c.fillRect(x + 25, y + 18 + j * 23, w - 33, 10); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x + 25, y + 28 + j * 23, w - 33, 3); for (let i = 0; i < (w - 40) / 20; i++) if (r() > .82) { c.fillStyle = '#ffe3a0'; c.fillRect(x + 29 + i * 20, y + 19 + j * 23, 9, 8); } } x += w + 12 + r() * 46; } };
function outpost() {
  const r = seeded(7), stars = Array.from({length: 130}, () => [r(), r() * .8, r() * 1.4 + .4, r() * 9]), wind = Array.from({length: 190}, () => [r(), r(), r()]);
  const CLASSES = [['C', 16, .4], ['M', 12, .7], ['X', 8, 1]];
  let next = 1, rest = 9, storm = null, shield = 0, held = 0, dark = 0, saved = 0, bases = {};
  const flare = () => { if (!storm) { storm = {kind: CLASSES[next], count: CLASSES[next][1], hit: 0}; next = (next + 1) % 3; } };
  const raise = () => { held = 3.4; };
  return {
    keys: [{name: 'Send a solar flare', press: flare}, {name: 'Raise the shield', press: raise}],
    hot: s => { const u = clamp(s.bw / 470, .6, 1.1); return [{x: s.x + s.bw * .13, y: s.y + s.bh * .17, r: 40 * u, press: flare}, {x: s.x + s.bw * .5, y: s.h - 134, r: 120 * u, press: raise, tall: .62}]; },
    demo(s) { if (!storm) { if (++rest > 11) { rest = 0; flare(); } } else if (storm.count < 1.2 && held <= 0) raise(); }, every: .4, after: 3,
    draw(c, s) {
      const {t, dt} = s, gy = s.h - 92, bx = s.x + s.bw * .5, u = clamp(s.bw / 470, .6, 1.1), y = gy + 7;
      for (const [x, yy, z, p] of stars) { c.globalAlpha = .35 + .6 * Math.abs(Math.sin(t * .7 + p)); dot(c, x * s.w, yy * s.h, z, '#fff'); }
      c.globalAlpha = 1;
      const ex = s.x + s.bw * .84, ey = s.y + s.bh * .2 + (1 - s.in(0, 1.4)) * 60, er = 48 * u;
      glow(c, ex, ey, er * 2.1, 'rgba(110,170,255,.4)');
      c.save(); c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.clip(); c.fillStyle = '#3d86cf'; c.fillRect(ex - er, ey - er, er * 2, er * 2);
      // Asia, Australia and a bit of cloud.
      c.save(); c.translate(ex, ey); c.scale(er / 50, er / 50); c.fillStyle = '#7dbb6c'; c.beginPath(); c.moveTo(-46, -26); c.bezierCurveTo(-20, -52, 26, -48, 34, -30); c.bezierCurveTo(30, -18, 20, -18, 16, -8); c.bezierCurveTo(10, -6, 10, 6, 5, 8); c.bezierCurveTo(2, 0, 0, -6, -6, -6); c.bezierCurveTo(-10, 2, -12, 10, -16, 4); c.bezierCurveTo(-20, -8, -34, -6, -46, -26); c.fill(); for (const [x, y, w, h, a] of [[4, 14, 8, 3, .7], [15, 12, 6, 5, 0], [26, 16, 7, 3, .1], [20, 0, 2.5, 5, .3], [24, 33, 13, 9, -.1]]) { c.beginPath(); c.ellipse(x, y, w, h, a, 0, TAU); c.fill(); } c.fillStyle = '#e3cf8e'; c.beginPath(); c.ellipse(-4, -27, 17, 6, -.1, 0, TAU); c.fill(); c.restore();
      c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 4; i++) { const x = ((i * .29 + t * .012) % 1) * er * 4 - er * 2; c.beginPath(); c.ellipse(ex + x, ey + Math.cos(i * 1.9) * er * .7, er * .42, er * .07, .1, 0, TAU); c.fill(); }
      dot(c, ex + er * .5, ey + er * .35, er * 1.12, 'rgba(8,10,34,.45)'); c.restore();

      // The clock runs a little over twice as fast as in the game.
      held = Math.max(0, held - dt); shield += ((held > 0 ? 1 : 0) - shield) * Math.min(1, dt * (held > 0 ? 9 : 3)); dark = Math.max(0, dark - dt / 4.5); saved = Math.max(0, saved - dt / 2.6);
      let blow = 0, power = 0;
      if (storm) {
        power = storm.kind[2];
        if (storm.count > 0) storm.count -= dt * 2.4;
        else { storm.hit += dt / 3; blow = Math.sin(clamp(storm.hit) * Math.PI); if (storm.hit > .28 && !storm.judged) { storm.judged = true; if (shield > .5) saved = 1; else dark = 1; } if (storm.hit > .28 && shield > .5) held = Math.max(held, .5); if (storm.hit >= 1) storm = null; }
      }
      const sx = s.x + s.bw * .13, sy = s.y + s.bh * .17, sr = 25 * u * s.pop(0, .8) * (1 + s.near(0) * .12), angry = storm ? (storm.count > 0 ? 1 : 1 - storm.hit) : 0;
      glow(c, sx, sy, sr * (3.6 + angry * 2.2), 'rgba(255,170,70,.7)'); glow(c, sx, sy, sr * (1.9 + angry * .7), 'rgba(255,224,150,.95)'); if (angry) for (const a of [-.5, .7, 2.2]) { c.strokeStyle = '#ffb04d'; c.lineWidth = 4 * u; c.globalAlpha = angry * .8; c.beginPath(); c.arc(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr, sr * (.3 + .08 * Math.sin(t * 4 + a)), 0, TAU); c.stroke(); c.globalAlpha = 1; } dot(c, sx, sy, sr, angry ? '#ffd98a' : '#ffe6a3');
      backdrop(c, s, 'moon', c => {
        hills(c, s, gy - 52, 46, '#474071', 1.1, 4); hills(c, s, gy - 20, 28, '#625a8a', 1.3, 2); hills(c, s, gy + 8, 13, '#9b94b8', .8, .6); hills(c, s, gy + 48, 12, '#aea7c8', .7, 2.4);
        const r = seeded(12), pit = (x, y, w) => { c.fillStyle = '#c9c3dd'; c.beginPath(); c.ellipse(x, y, w, w * .24, 0, 0, TAU); c.fill(); c.fillStyle = '#756d99'; c.beginPath(); c.ellipse(x, y + w * .035, w * .86, w * .18, 0, 0, TAU); c.fill(); c.fillStyle = '#8d86ae'; c.beginPath(); c.ellipse(x + w * .1, y + w * .08, w * .66, w * .1, 0, 0, TAU); c.fill(); };
        for (let i = 0; i < 15; i++) { const d = r(); pit((i + r()) / 15 * s.w, gy + 34 + d * 56, 13 + d * 34); }
        for (let i = 0; i < 26; i++) { const x = r() * s.w, y = gy + 26 + r() * 62, z = 2 + r() * 5; c.fillStyle = 'rgba(60,52,92,.45)'; c.beginPath(); c.ellipse(x + z, y + z * .5, z * 1.4, z * .5, 0, 0, TAU); c.fill(); dot(c, x, y, z, '#c4bed9'); }
      });
      const alarm = storm && storm.count > 0 && Math.sin(t * 9) > 0, off = dark > .25, lamp = i => s.in(.9 + i * .1, 1.05 + i * .1) < .5 ? '#6d6690' : off ? (Math.sin(t * 20 + i * 9) > .8 ? '#ff6a50' : '#57507a') : alarm ? '#ffb05c' : '#ffd987';
      const dome = (x, w, at) => { const k = s.pop(at, at + .8); c.save(); c.translate(x, y); c.scale(1, k); c.fillStyle = '#e9e6f4'; c.beginPath(); c.arc(0, 0, w, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(70,60,120,.25)'; c.beginPath(); c.arc(0, 0, w, -.9, 0); c.lineTo(w * .35, 0); c.fill(); c.restore(); return k; };
      const tube = s.in(.5, 1); box(c, bx - 105 * u * tube, y - 19 * u, 210 * u * tube, 19 * u, 5, '#c5c0da');
      const k0 = dome(bx, 56 * u, .15), k1 = dome(bx - 106 * u, 33 * u, .3), k2 = dome(bx + 100 * u, 38 * u, .42);
      [[-20, 23, k0], [0, 27, k0], [20, 23, k0], [-106, 13, k1], [92, 15, k2], [108, 15, k2]].forEach(([x, h, k], i) => { if (!off) glow(c, bx + x * u, y - h * u * k, 16 * u, 'rgba(255,215,130,.5)', s.in(1, 1.6)); dot(c, bx + x * u, y - h * u * k, 6.5 * u, lamp(i)); });
      const mast = s.in(.5, 1); line(c, '#c5c0da', 3 * u, bx, y - 55 * u * k0, bx, y - 55 * u * k0 - 37 * u * mast); dot(c, bx, y - 55 * u * k0 - 39 * u * mast, 4 * u, Math.sin(t * (storm ? 12 : 3)) > 0 ? '#ff7a5c' : '#7a3b4a');
      for (let i = 0; i < 3; i++) { const px = bx + (155 + i * 27) * u, k = s.pop(.7 + i * .1, 1.4 + i * .1); c.fillStyle = off ? '#33416c' : '#3e6cc0'; c.save(); c.translate(px, y - 15 * u); c.transform(1, 0, -.4, 1, 0, 0); c.scale(1, k); c.fillRect(-10 * u, -11 * u, 20 * u, 22 * u); c.restore(); }
      const q = u * 1.25, ax = bx - 176 * u, hop = Math.abs(Math.sin(t * 1.6)), ay = y + 24 - hop * 11;
      c.globalAlpha = .3; c.fillStyle = '#2c2650'; c.beginPath(); c.ellipse(ax, y + 27, 15 * q * (1 - hop * .25), 4, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
      line(c, '#f3f1fa', 6 * q, ax - 4 * q, ay - 10 * q, ax - 6 * q - hop * 3, ay + 1); line(c, '#f3f1fa', 6 * q, ax + 4 * q, ay - 10 * q, ax + 7 * q + hop * 3, ay - 1);
      box(c, ax - 13 * q, ay - 28 * q, 9 * q, 17 * q, 3, '#a9a3c6'); box(c, ax - 8 * q, ay - 29 * q, 17 * q, 21 * q, 6 * q, '#f3f1fa'); line(c, '#f3f1fa', 5 * q, ax + 5 * q, ay - 23 * q, ax + 14 * q, ay - 22 * q - hop * 9);
      dot(c, ax + 1 * q, ay - 35 * q, 10 * q, '#f3f1fa'); box(c, ax - 3 * q, ay - 41 * q, 13 * q, 11 * q, 5 * q, '#e8a13c');

      const R = 205 * u, sy0 = y + 40 * u;   // the shield, over the base and whoever is outside
      if (blow > 0) { c.globalCompositeOperation = 'lighter'; const k = storm ? storm.hit : 1; for (const [a, b, d] of wind.slice(0, 50 + power * 140)) { const x = (k * 2.1 - a * .9) * s.w, yy = b * s.h * .95; if (x < 0 || x > s.w) continue; const inside = Math.hypot(x - bx, yy - sy0) < R; if (inside && shield > .4) continue; c.globalAlpha = blow * (.35 + d * .6); glow(c, x, yy + Math.sin(k * 8 + a * 9) * 8, 6 + d * 8, d > .5 ? 'rgba(255,196,110,.95)' : 'rgba(255,130,70,.9)'); dot(c, x, yy + Math.sin(k * 8 + a * 9) * 8, 1.2 + d * 1.3, '#fff0cc'); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (shield > .02) {
        c.save(); c.globalAlpha = shield; const g = c.createRadialGradient(bx, sy0, R * .55, bx, sy0, R); g.addColorStop(0, 'rgba(120,220,255,0)'); g.addColorStop(1, `rgba(140,230,255,${.3 + blow * .25})`); c.fillStyle = g; c.beginPath(); c.arc(bx, sy0, R * spring(clamp(shield * 1.1)), Math.PI, 0); c.fill(); c.strokeStyle = '#c9f4ff'; c.lineWidth = 2.5; c.stroke();
        c.beginPath(); c.arc(bx, sy0, R, Math.PI, 0); c.clip(); c.globalAlpha = shield * .28; c.lineWidth = 1.3; for (let i = -7; i <= 7; i++) { c.beginPath(); c.ellipse(bx, sy0, Math.abs(i) / 7 * R, R, 0, i < 0 ? Math.PI : -Math.PI / 2, i < 0 ? Math.PI * 1.5 : 0); c.stroke(); } for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(bx - R, sy0 - i * R / 6); c.lineTo(bx + R, sy0 - i * R / 6); c.stroke(); } c.restore();
        if (blow > .1) for (let i = 0; i < 9; i++) { const a = Math.PI * (1.03 + (i * .37 + t * .9) % 1 * .55); glow(c, bx + Math.cos(a) * R, sy0 + Math.sin(a) * R, 20 * u, 'rgba(255,230,170,.9)', blow); }
      }
      if (storm && storm.count > 0) { const n = Math.ceil(storm.count), beat = 1 + (storm.count % 1) ** 3 * .16; c.save(); c.translate(bx, s.y + s.bh * .33); c.scale(beat, beat); c.textAlign = 'center'; c.fillStyle = n < 4 ? '#ff8f6b' : '#ffe6a3'; c.font = `400 ${Math.round(74 * u)}px Caprasimo, serif`; c.fillText(n, 0, 24 * u); c.restore(); tag(c, s, bx, s.y + s.bh * .33 + 52 * u, storm.kind[0] + ' class flare', {size: 15}); }
      if (saved > 0) tag(c, s, bx, s.y + s.bh * .33 + 20 * u, 'shield held', {color: '#2c6f86', k: spring(clamp((1 - saved) * 6)) * clamp(saved * 5), size: 19});
      s.say(storm && storm.count > 0 ? `${storm.kind[0]} class flare on its way` : saved ? 'The shield held' : dark ? 'The base lost power' : '');
    }
  };
}

// ---- Parkinson's: one voice, two models, 39 test recordings each. Tap a dot to see what happened to it.
function voice() {
  // Counts from the project's confusion matrices: healthy and cleared, healthy but flagged, missed, caught.
  const MODELS = [{name: 'Decision Tree', counts: [7, 3, 3, 26]}, {name: 'AdaBoost', counts: [9, 1, 1, 28]}];
  const SAY = ['healthy, cleared', 'healthy, flagged by mistake', 'has Parkinson’s, missed', 'has Parkinson’s, caught'];
  for (const m of MODELS) { const all = m.counts.flatMap((n, kind) => Array(n).fill(kind)), r = seeded(m.counts[0] * 31); for (let i = 39; i-- > 1;) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } m.dots = all.map(kind => ({kind, big: 0})); m.right = m.counts[0] + m.counts[3]; }
  let chosen = null, shown = 0;
  const layout = s => { const R = Math.min(s.bw * .222, s.bh * .235), gy = s.h - 122, y = gy - R * 1.9; return MODELS.map((m, k) => ({m, x: s.x + s.bw * (k ? .76 : .24), y, R, gy})); };
  const at = (tree, i) => { const a = i * 2.39996 + 1, d = Math.sqrt((i + .5) / 39) * tree.R; return [tree.x + Math.cos(a) * d, tree.y + Math.sin(a) * d * .92, tree.R * .108]; };
  const choose = (k, i) => { chosen = {k, i}; shown = 0; };
  const find = s => { let best = null, far = 20; layout(s).forEach((tree, k) => tree.m.dots.forEach((_, i) => { const [x, y] = at(tree, i), d = Math.hypot(x - s.mx, y - s.my); if (d < far) { far = d; best = {k, i}; } })); return best; };
  const step = k => () => { const m = MODELS[k]; choose(k, chosen?.k === k ? (chosen.i + 1) % 39 : 0); return m; };
  return {
    keys: [{name: 'Next Decision Tree recording', press: step(0)}, {name: 'Next AdaBoost recording', press: step(1)}],
    hot: s => layout(s).map((tree, k) => ({x: tree.x, y: tree.y, r: tree.R * 1.12, press: () => { const f = find(s); if (f) choose(f.k, f.i); }, quiet: true})),
    demo() { const k = MODELS[chosen?.k ? 0 : 1], wrong = k.dots.map((d, i) => d.kind === 1 || d.kind === 2 ? i : -1).filter(i => i >= 0); choose(MODELS.indexOf(k), wrong[Math.floor(Math.random() * wrong.length)]); }, every: 4.2, after: 7,
    draw(c, s) {
      const {t, dt} = s, trees = layout(s), {gy} = trees[0], u = clamp(s.bw / 470, .62, 1.05), mid = s.x + s.bw * .5, sign = s.y + s.bh * .1;
      const up = s.in(0, 1.6), sunY = gy - 60 - up * 40; glow(c, mid, sunY, 300, 'rgba(255,214,160,.85)', up); dot(c, mid, sunY, 44, '#fff0cb');
      backdrop(c, s, 'garden', c => {
        hills(c, s, gy - 70, 46, '#d98fa6', .8, 1); hills(c, s, gy - 34, 30, '#c0788f', 1.1, 4); const r = seeded(8);
        for (let i = 0; i < s.w / 74; i++) bush(c, i * 74 + r() * 30, gy + 4, 1 + r() * .7, '#6d9a5c', '#83b06b');
        hills(c, s, gy + 6, 6, '#a9c96b', 1, 2); hills(c, s, gy + 74, 9, '#96ba5b', .8, 5);
        for (let x = 6; x < s.w; x += 26) { box(c, x, gy - 14, 7, 30, 3, '#fff3e2'); } line(c, '#fff3e2', 4, 0, gy - 4, s.w, gy - 4); line(c, '#fff3e2', 4, 0, gy + 6, s.w, gy + 6);
        for (let i = 0; i < s.w / 21; i++) bloom(c, i * 21 + r() * 14, gy + 100 + r() * 20, ['#ff7fa0', '#ffd45e', '#ffffff', '#c78bea'][i % 4], .9 + r() * .4);
      });
      // The voice comes in from the left, along the top, and splits to feed both trees.
      const end = mix(0, mid, s.in(.3, 1.4)), near = x => Math.exp(-(((x - s.mx) / 130) ** 2)) * (s.over ? 1 : 0);
      for (let k = 0; k < 4; k++) { c.globalAlpha = [.95, .5, .3, .18][k]; c.strokeStyle = k ? '#ffe4dc' : '#fffaf0'; c.lineWidth = k ? 1.6 : 3.2; c.beginPath(); for (let x = 0; x <= end; x += 4) { const env = (.25 + .75 * Math.abs(Math.sin(x * .0062 + t * .55 + k))) * Math.min(1, (mid - x) / 120) * (1 + near(x)); c.lineTo(x, sign + Math.sin(x * (.055 + k * .012) - t * (5 + k)) * env * (30 - k * 5) * u * Math.sin(x * .019 + t + k * 2)); } c.stroke(); }
      c.globalAlpha = 1;
      const split = s.in(1.35, 1.9), knot = s.pop(1.2, 1.7);
      for (const tree of trees) { const top = tree.y - tree.R * 1.12; c.strokeStyle = '#ffe8d6'; c.lineWidth = 3.5; if (split <= 0) continue; c.setLineDash([900]); c.lineDashOffset = 900 - 420 * split; c.beginPath(); c.moveTo(mid, sign); c.bezierCurveTo(mix(mid, tree.x, .7), sign, tree.x, mix(sign, top, .35), tree.x, top); c.stroke(); c.setLineDash([]); }
      dot(c, mid, sign, 13 * u * knot * (1 + Math.sin(t * 6) * .05), '#fffaf0');
      trees.forEach((tree, k) => {
        const {m, x, y, R} = tree, grow = s.in(.05 + k * .1, .9 + k * .1), wood = s.pop(.05 + k * .1, 1.05 + k * .1);
        // The whole tree grows at once, from the ground: trunk and limbs in one piece, each thinning towards its tip.
        if (wood > 0) {
          const limb = (x0, y0, qx, qy, x1, y1, w0, w1) => { const side = [[], []]; for (let n = 0; n <= 12; n++) { const k = n / 12, m = 1 - k, px = m * m * x0 + 2 * m * k * qx + k * k * x1, py = m * m * y0 + 2 * m * k * qy + k * k * y1, dx = 2 * m * (qx - x0) + 2 * k * (x1 - qx), dy = 2 * m * (qy - y0) + 2 * k * (y1 - qy), l = Math.hypot(dx, dy) || 1, w = mix(w0, w1, k) / 2; side[0].push([px - dy / l * w, py + dx / l * w]); side[1].unshift([px + dy / l * w, py - dx / l * w]); } c.beginPath(); for (const q of [...side[0], ...side[1]]) c.lineTo(...q); c.fill(); dot(c, x1, y1, w1 / 2, c.fillStyle); };
          c.save(); c.translate(x, gy + 14); c.scale(mix(.55, 1, wood), wood); c.translate(-x, -gy - 14); c.fillStyle = '#7a4430';
          const fork = y + R * .52, W = R * .2; c.beginPath(); c.moveTo(x - R * .24, gy + 14); c.quadraticCurveTo(x - W * .55, gy - R * .1, x - W / 2, fork - 2); c.lineTo(x + W / 2, fork - 2); c.quadraticCurveTo(x + W * .55, gy - R * .1, x + R * .24, gy + 14); c.fill();
          for (const [tx, ty, bend, w] of [[-.78, -.1, .5, .1], [.76, -.18, .5, .1], [-.36, -.72, .16, .13], [.32, -.76, .1, .13]]) limb(x + Math.sign(tx) * W * .2, fork + W * .3, x + tx * R * bend, y + R * .12, x + tx * R, y + ty * R, R * w, R * .035);
          for (const [fx, fy, tx, ty] of [[-.42, .14, -.72, .34], [.42, .1, .74, .3], [-.22, -.24, -.62, -.5], [.2, -.3, .62, -.52]]) limb(x + fx * R, y + fy * R, x + (fx + tx) / 2 * R, y + (fy + ty) / 2 * R + R * .04, x + tx * R, y + ty * R, R * .055, R * .026);
          c.restore();
        }
        glow(c, x, y, R * 1.5, 'rgba(255,214,196,.35)', grow);
        m.dots.forEach((d, i) => {
          const born = s.pop(.45 + i * .02 + k * .1, .95 + i * .02 + k * .1); if (born <= 0) return;
          const [dx, dy, r] = at(tree, i), on = chosen && chosen.k === k && chosen.i === i, hover = s.over && Math.hypot(dx - s.mx, dy - s.my) < 17, wrong = d.kind === 1 || d.kind === 2;
          d.big += ((on ? .75 : hover ? .4 : 0) - d.big) * Math.min(1, dt * 12);
          const rr = r * born * (1 + d.big + Math.sin(t * 1.4 + i) * .03), px = dx + Math.sin(t * .8 + i) * 1.3;
          if (wrong) { c.strokeStyle = '#b5620f'; c.lineWidth = r * .72; c.beginPath(); c.arc(px, dy, rr * .82, 0, TAU); c.stroke(); c.strokeStyle = '#ffd34f'; c.lineWidth = r * .46; c.beginPath(); c.arc(px, dy, rr * .82, 0, TAU); c.stroke(); } else { dot(c, px, dy, rr, i % 3 ? '#8fcf62' : '#79bd52'); dot(c, px - rr * .3, dy - rr * .3, rr * .3, 'rgba(255,255,255,.55)'); }
        });
        c.globalAlpha = s.in(.9, 1.4); c.textAlign = 'center'; box(c, x - 66, gy + 22, 132, 58, 5, '#fff8ea'); c.fillStyle = '#a02643'; c.font = `400 ${Math.round(23 * u)}px Caprasimo, serif`; c.fillText(`${m.right} of 39`, x, gy + 47); c.fillStyle = '#5a3a44'; c.font = '600 15px "TikTok Sans", sans-serif'; c.fillText(m.name, x, gy + 69); c.globalAlpha = 1;
      });
      if (chosen) { shown = Math.min(1, shown + dt * 2.6); const tree = trees[chosen.k], [x, y] = at(tree, chosen.i), kind = tree.m.dots[chosen.i].kind; tag(c, s, x, y - tree.R * .3 - 8, SAY[kind], {color: kind === 1 || kind === 2 ? '#a3530a' : '#3f6f22', k: spring(shown), size: 15}); s.say(`${tree.m.name}, recording ${chosen.i + 1}: ${SAY[kind]}`); }
    }
  };
}

// ---- Road safety: traffic that really stops, and ten years of a city to drag through
function road() {
  const PAINT = ['#e2553b', '#f3e7cf', '#4b8dbd', '#e8a832', '#7aa35a', '#8c6d8d', '#c08a5c'], WIDE = [74, 92, 70, 118, 78, 72, 84];
  // p is how far the front bumper has gone in the lane's own direction.
  const lanes = [{way: 1, k: .8, cars: [0, 1, 2, 3].map(i => ({p: i * -250, v: 110, w: WIDE[(i + 3) % 7], color: PAINT[(i + 4) % 7]}))}, {way: -1, k: 1, cars: [0, 1, 2, 3].map(i => ({p: i * -285 - 60, v: 120, w: WIDE[i], color: PAINT[i]}))}];
  let red = false, since = 0, walk = 0, side = 0, year = 2006, shown = 2006, gone = 0, placed = 0;
  const ask = () => { if (!red) { red = true; since = 0; } };
  const place = s => { const k = clamp(s.bw / 470, .72, 1), top = s.h - 44 - 132 * k; return {k, top, cx: s.x + s.bw * .6, rail: s.y + s.bh * .12, x0: s.x + s.bw * .1, x1: s.x + s.bw * .9}; };
  const car = (c, x, y, w, color, way, k) => {
    c.save(); c.translate(x, y); c.scale(way * k, k);
    c.fillStyle = 'rgba(20,14,30,.28)'; c.beginPath(); c.ellipse(-w / 2, 3, w * .54, 5, 0, 0, TAU); c.fill();
    box(c, -w, -25, w, 19, 7, color);
    if (w > 100) box(c, -w, -44, w - 5, 36, 6, color); else { c.fillStyle = color; c.beginPath(); c.moveTo(-w * .82, -24); c.lineTo(-w * .68, -41); c.lineTo(-w * .34, -41); c.lineTo(-w * .16, -24); c.fill(); }
    c.fillStyle = '#34486b'; if (w > 100) for (let i = 0; i < 4; i++) c.fillRect(-w + 9 + i * 25, -38, 18, 12); else { c.beginPath(); c.moveTo(-w * .74, -25); c.lineTo(-w * .64, -37); c.lineTo(-w * .38, -37); c.lineTo(-w * .25, -25); c.fill(); }
    dot(c, -4, -17, 3.6, '#fff4c4'); box(c, -w, -20, 4, 7, 1, '#ff5a42');
    for (const a of [-w * .8, -w * .2]) { dot(c, a, -6, 9, '#1e1c22'); dot(c, a, -6, 3.6, '#b9b2a6'); } c.restore();
  };
  return {
    keys: [{name: 'Stop the traffic', press: ask}], slider: {name: 'Year', min: 2006, max: 2016, step: 1, value: 2006, input: v => { year = +v; }},
    hot: s => { const {k, top, cx} = place(s); return [{x: cx + 78 * k, y: top - 96 * k, r: 46 * k, press: ask}, {x: cx, y: top + 60 * k, r: 74 * k, press: ask, quiet: true}]; },
    grab: s => { const {rail, x0, x1} = place(s); return {x: mix(x0, x1, (shown - 2006) / 10), y: rail + 34, r: 62, move: () => { year = clamp(2006 + (s.mx - x0) / (x1 - x0) * 10, 2006, 2016); }, drop: () => { year = Math.round(year); }}; },
    demo() { ask(); }, every: 9, after: 5,
    wander(dt) { gone += dt; year = 2006 + 10 * ease(clamp(.5 - .5 * Math.cos(gone * .32)) * 1); },
    draw(c, s) {
      const {t, dt} = s, {k, top, cx, rail, x0, x1} = place(s), yFar = top + 42 * k, yNear = top + 108 * k, end = top + 132 * k;
      shown += (year - shown) * Math.min(1, dt * 7); if (s.still) shown = year; const grown = (shown - 2006) / 10;
      glow(c, s.x + s.bw * .2, top - 60, 330, 'rgba(255,240,190,.75)');
      // The city: some of it was always there, the rest goes up as the years pass.
      const r = seeded(5); let x = -20, n = 0;
      while (x < s.w) { const w = 58 + r() * 70, high = 74 + r() * 165 * (x > s.x ? 1 : .55), a = r(), when = r(), start = when < .42 ? .62 : 0, k0 = clamp((grown - when * .8) * 4), up = s.pop(.1 + n * .035, .9 + n * .035) * mix(start, 1, when < .42 ? grown : ease(k0)); const h = high * up;
        if (h > 4) { box(c, x, top - 12 - h, w, h + 6, 3, a > .5 ? '#8f7f9f' : '#a28ea6'); c.fillStyle = 'rgba(255,235,200,.16)'; c.fillRect(x, top - 12 - h, 7, h); c.save(); c.beginPath(); c.rect(x, top - 12 - h, w, h); c.clip(); for (let i = 0; i < w / 17 - 1; i++) for (let j = 0; j < high / 21 - 1; j++) { const lit = r(); if (lit > .45) { c.globalAlpha = lit > .9 ? .55 + .4 * Math.abs(Math.sin(t * .3 + i + j)) : .75; c.fillStyle = lit > .7 ? '#ffe2a0' : '#c4b3c6'; c.fillRect(x + 9 + i * 17, top - 4 - h + j * 21, 8, 10); } } c.restore(); } else for (let i = 0; i < w / 17 - 1; i++) for (let j = 0; j < high / 21 - 1; j++) r();
        c.globalAlpha = 1; x += w + 5 + r() * 24; n++; }
      // Street trees and lamps join in.
      for (let i = 0; i < 9; i++) { const tx = (i + .4) / 9 * s.w, z = s.pop(.5 + i * .05, 1.2 + i * .05) * (i % 2 ? clamp((grown - i * .07) * 4) : 1) * k; if (z < .05) continue; line(c, '#7a553c', 5 * z, tx, top - 4, tx, top - 26 * z); dot(c, tx, top - 38 * z, 17 * z, '#7fa257'); dot(c, tx - 11 * z, top - 30 * z, 12 * z, '#6f934b'); dot(c, tx + 11 * z, top - 31 * z, 12 * z, '#8fb263'); }
      box(c, 0, top - 14, s.w, 14, 0, '#d8c8a6'); c.fillStyle = '#5a5262'; c.fillRect(0, top, s.w, 200); c.fillStyle = 'rgba(255,240,214,.8)'; c.fillRect(0, top + 1, s.w, 2.5); for (let i = -1; i < s.w / 74; i++) c.fillRect(i * 74 + 14, top + 52 * k, 38, 4);
      box(c, 0, end + 2, s.w, 90, 0, '#d8c8a6'); box(c, 0, end + 2, s.w, 5, 0, '#efe3c8');
      // The crossing lies on the road, so everything else is drawn after it.
      c.fillStyle = '#5a5262'; c.fillRect(cx - 36 * k, top + 4, 72 * k, end - top); c.fillStyle = '#fbf4e2'; for (let y = top + 8 * k; y < end - 4; y += 17 * k) c.fillRect(cx - 27 * k, y, 54 * k, 9 * k);
      c.fillRect(cx + 42 * k, top + 57 * k, 5, end - top - 60 * k); c.fillRect(cx - 47 * k, top + 4, 5, 46 * k);

      since += dt; const go = red && since > .7, busy = lanes.some(l => l.cars.some(a => { const stop = l.way * cx - 48 * k; return a.p > stop + 6 && a.p - a.w * l.k * k < stop + 98 * k; }));
      if (go && walk === 0 && !busy) walk = .0001; if (walk > 0) { walk += dt / 3.1; if (walk >= 1) { walk = 0; side = 1 - side; red = false; since = 0; } }
      if (!placed) { placed = 1; for (const l of lanes) { const from = l.way > 0 ? 0 : -s.w; for (const a of l.cars) a.p += from; } }
      for (const l of lanes) {
        const stop = l.way * cx - 48 * k, last = l.way > 0 ? s.w : 0, start = l.way > 0 ? 0 : -s.w; l.cars.sort((a, b) => b.p - a.p);
        l.cars.forEach((a, i) => {
          let room = i ? l.cars[i - 1].p - l.cars[i - 1].w * l.k * k - a.p - 17 * k : 1e9;
          if (red && a.p < stop + 4) room = Math.min(room, stop - a.p);
          const want = clamp(room * 1.7, 0, 135 * l.k); a.v += clamp(want - a.v, -640 * dt, 130 * dt); a.v = Math.max(0, a.v); a.p += Math.min(a.v * dt, Math.max(0, room));
        });
        const lead = l.cars[0]; if (lead.p - lead.w * l.k * k > last + 30) { const back = l.cars[l.cars.length - 1]; lead.p = Math.min(start - 20, back.p - back.w * l.k * k - 80 - (lead.w % 7) * 22); l.cars.sort((a, b) => b.p - a.p); }
      }
      // Whoever is nearer is drawn later: far cars, near cars, and the person wherever they have got to.
      const feet = side ? mix(end + 14, top - 4, walk) : mix(top - 4, end + 14, walk), z = mix(.86, 1.12, (feet - top) / (end - top)) * k, stepping = walk > 0 ? Math.sin(t * 9) * 6 * z : 0;
      const person = () => { const px = cx + (walk ? 0 : 2), fy = walk ? feet : side ? end + 14 : top - 3; c.fillStyle = 'rgba(20,14,30,.3)'; c.beginPath(); c.ellipse(px, fy + 1, 12 * z, 3.5 * z, 0, 0, TAU); c.fill(); line(c, '#34486b', 6 * z, px - 2, fy - 21 * z, px - 3 - stepping, fy); line(c, '#34486b', 6 * z, px + 2, fy - 21 * z, px + 3 + stepping, fy); box(c, px - 9 * z, fy - 44 * z, 18 * z, 26 * z, 7 * z, side ? '#3f8f8a' : '#e2553b'); line(c, side ? '#3f8f8a' : '#e2553b', 5 * z, px - 8 * z, fy - 40 * z, px - 11 * z + stepping * .7, fy - 24 * z); line(c, side ? '#3f8f8a' : '#e2553b', 5 * z, px + 8 * z, fy - 40 * z, px + 11 * z - stepping * .7, fy - 24 * z); dot(c, px, fy - 53 * z, 9 * z, '#f0c9a0'); c.fillStyle = '#3a2a24'; c.beginPath(); c.arc(px, fy - 55 * z, 9 * z, Math.PI, 0); c.fill(); };
      const things = [{y: walk ? feet : side ? end + 14 : top - 3, draw: person}, {y: yFar, draw: () => { for (const a of lanes[0].cars) car(c, a.p, yFar, a.w, a.color, 1, .8 * k); }}, {y: yNear, draw: () => { for (const a of lanes[1].cars) car(c, -a.p, yNear, a.w, a.color, -1, k); }}];
      const lamp = () => { const lx = cx + 78 * k, ly = top - 6, b = s.near(0); c.save(); c.translate(lx, ly); c.scale(k * (1 + b * .07), k * (1 + b * .07)); line(c, '#2f2b3a', 7, 0, 6, 0, -60); box(c, -20, -138, 40, 86, 11, '#2f2b3a'); glow(c, 0, red ? -115 : -75, 58, red ? 'rgba(255,80,60,.7)' : 'rgba(120,230,120,.6)'); dot(c, 0, -115, 13.5, red ? '#ff5a42' : '#54302f'); dot(c, 0, -75, 13.5, red ? '#2e4a33' : '#7ee07a'); c.restore(); };
      lamp(); for (const thing of things.sort((a, b) => a.y - b.y)) thing.draw();
      // A road gantry whose sign slides from year to year. Rates appear only for the two years that were reported.
      const drop = (1 - s.pop(.4, 1.3)) * -160, at = Math.round(shown), kx = mix(x0, x1, grown), hold = s.near('grab'), rate = Math.abs(shown - 2006) < .12 ? '4.7' : Math.abs(shown - 2016) < .12 ? '2.2' : '';
      c.save(); c.translate(0, drop); line(c, '#6f6a78', 7, x0 - 26, rail, x1 + 26, rail); for (let i = 0; i <= 10; i++) dot(c, mix(x0, x1, i / 10), rail, i % 10 ? 2.6 : 5, '#fff6e0');
      c.translate(kx, rail); c.rotate((year - shown) * .05); const g = 1 + hold * .05; c.scale(g, g); line(c, '#6f6a78', 3, -22, 0, -22, 14); line(c, '#6f6a78', 3, 22, 0, 22, 14); const bh = rate ? 78 : 48; c.shadowColor = 'rgba(30,14,4,.35)'; c.shadowBlur = 12; c.shadowOffsetY = 4; box(c, -56, 12, 112, bh, 9, '#2f7a4d'); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.roundRect(-52, 16, 104, bh - 8, 6); c.stroke();
      c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '400 27px Caprasimo, serif'; c.fillText(at, 0, 46); if (rate) { c.font = '600 14px "TikTok Sans", sans-serif'; c.fillText('death rate ' + rate, 0, 72); } c.restore();
      s.say(rate ? `${at}: reported road traffic death rate ${rate}` : String(at));
    }
  };
}

// ---- AWS music store: pick one of the nine instruments and follow its request up to the cloud and back
function music() {
  const tone = (a, out, type, f, at, long, loud, shape = {}) => { const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(shape.from || f, at); o.frequency.exponentialRampToValueAtTime(f, at + (shape.slide || .001)); lp.type = 'lowpass'; lp.frequency.value = shape.cut || 9000; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + (shape.attack || .006)); if (shape.hold) g.gain.setValueAtTime(loud, at + shape.hold); g.gain.exponentialRampToValueAtTime(.0001, at + long); if (shape.shake) { const v = a.createOscillator(), d = a.createGain(); v.frequency.value = 5.6; d.gain.value = f * shape.shake; v.connect(d).connect(o.frequency); v.start(at + .12); v.stop(at + long); } o.connect(lp).connect(g).connect(out); o.start(at); o.stop(at + long + .05); };
  const hiss = (a, out, at, long, loud, cut) => { const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * long, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; n.buffer = b; const g = a.createGain(), f = a.createBiquadFilter(); g.gain.value = loud; f.type = 'highpass'; f.frequency.value = cut; n.connect(f).connect(g).connect(out); n.start(at); };
  const wood = '#a8602c', dark = '#5a2f16';
  // name, picture on a 48 by 48 patch about the origin, sound
  const SHOP = [
    ['drum', c => { box(c, -18, -8, 36, 24, 5, '#d5402b'); c.fillStyle = '#fff3dc'; c.beginPath(); c.ellipse(0, -8, 18, 7, 0, 0, TAU); c.fill(); line(c, '#ffd98f', 2, -17, -4, -9, 15, 0, -1, 9, 15, 17, -4); line(c, wood, 3, -14, -23, 2, -10); line(c, wood, 3, 16, -23, 4, -11); }, (a, o, t) => { tone(a, o, 'sine', 62, t, .4, .5, {from: 170, slide: .09}); hiss(a, o, t, .16, .16, 1400); tone(a, o, 'sine', 80, t + .22, .3, .3, {from: 200, slide: .07}); }],
    ['flute', c => { c.rotate(-.6); box(c, -25, -4, 50, 8, 4, '#cfd8de'); box(c, -25, -4, 50, 3, 2, '#f4f8fa'); for (let i = 0; i < 6; i++) dot(c, -6 + i * 5.4, 0, 1.8, '#6c7a84'); dot(c, -17, 0, 2.6, '#6c7a84'); }, (a, o, t) => { [784, 988, 880].forEach((f, i) => tone(a, o, 'sine', f, t + i * .17, i === 2 ? .8 : .3, .2, {attack: .05, shake: .008})); }],
    ['guitar', c => { c.rotate(.5); box(c, -3, -25, 6, 30, 2, dark); box(c, -5, -28, 10, 7, 2, dark); dot(c, 0, 13, 13, '#e07a2c'); dot(c, 0, 1, 9.5, '#e07a2c'); dot(c, 0, 8, 4.5, '#3a1c0c'); box(c, -6, 17, 12, 3, 1, dark); line(c, '#ffe9c4', 1, -1.5, -22, -1.5, 18); line(c, '#ffe9c4', 1, 1.5, -22, 1.5, 18); }, (a, o, t) => { [196, 246.9, 293.7, 392].forEach((f, i) => tone(a, o, 'triangle', f, t + i * .035, 1.4, .2, {cut: 2600})); }],
    ['guqin', c => { c.rotate(-.25); c.fillStyle = '#6b2a1a'; c.beginPath(); c.roundRect(-25, -8, 50, 16, [8, 3, 3, 8]); c.fill(); for (let i = 0; i < 5; i++) line(c, '#ffe9c4', .9, -23, -5 + i * 2.5, 23, -5 + i * 2.5); for (let i = 0; i < 6; i++) dot(c, -15 + i * 6, -6.6, 1.1, '#ffd98f'); }, (a, o, t) => { tone(a, o, 'triangle', 146.8, t, 1.8, .34, {from: 130, slide: .16, cut: 1500}); tone(a, o, 'triangle', 220, t + .42, 1.7, .26, {from: 196, slide: .14, cut: 1700}); }],
    ['harmonica', c => { box(c, -23, -9, 46, 18, 5, '#cfd8de'); box(c, -23, -9, 46, 6, 4, '#f4f8fa'); box(c, -20, -1, 40, 7, 1, '#8c2f22'); for (let i = 0; i < 8; i++) c.fillStyle = '#2b1410', c.fillRect(-18 + i * 4.7, 0, 3, 5); }, (a, o, t) => { [523.3, 659.3, 784].forEach(f => tone(a, o, 'square', f, t, .75, .055, {attack: .05, hold: .4, cut: 2300, shake: .006})); }],
    ['harp', c => { c.strokeStyle = '#d99a2b'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-15, 20); c.lineTo(-15, -18); c.bezierCurveTo(-8, -28, 2, -12, 17, -20); c.lineTo(-12, 20); c.stroke(); for (let i = 0; i < 6; i++) line(c, '#fff3dc', 1, -11 + i * 4.4, -18 + Math.abs(i - 3) * .8, -11 + i * 4.4, 16 - i * 6.2); }, (a, o, t) => { [523.3, 659.3, 784, 987.8, 1174.7, 1318.5].forEach((f, i) => tone(a, o, 'sine', f, t + i * .07, 1.2, .17)); }],
    ['piano', c => { box(c, -23, -14, 46, 30, 4, '#2d2220'); box(c, -20, -2, 40, 15, 1, '#fffaf0'); for (let i = 1; i < 7; i++) line(c, '#b7a994', .9, -20 + i * 5.7, -1, -20 + i * 5.7, 12); for (const i of [1, 2, 4, 5, 6]) c.fillStyle = '#2d2220', c.fillRect(-21.7 + i * 5.7, -2, 3.4, 9); }, (a, o, t) => { [261.6, 329.6, 392, 523.3].forEach((f, i) => { tone(a, o, 'triangle', f, t + i * .11, 1.3, .22, {cut: 3400}); tone(a, o, 'sine', f * 2, t + i * .11, .6, .06); }); }],
    ['trumpet', c => { c.rotate(-.2); c.fillStyle = '#f0b32e'; c.beginPath(); c.moveTo(9, -3); c.quadraticCurveTo(18, -4, 25, -13); c.lineTo(25, 13); c.quadraticCurveTo(18, 4, 9, 3); c.fill(); box(c, -25, -2.6, 36, 5.2, 2, '#f0b32e'); box(c, -13, 3, 20, 10, 5, '#f0b32e'); box(c, -9, 5.5, 12, 5, 2.5, '#a8480f'); for (let i = 0; i < 3; i++) box(c, -8 + i * 5.5, -11, 3, 10, 1.5, '#ffe08a'); }, (a, o, t) => { [392, 523.3, 659.3].forEach((f, i) => tone(a, o, 'sawtooth', f, t + i * .14, i === 2 ? .7 : .2, .1, {attack: .03, hold: i === 2 ? .4 : .08, cut: 2600})); }],
    ['violin', c => { c.rotate(.45); box(c, -2.5, -27, 5, 27, 2, '#2d2220'); c.fillStyle = '#b5561f'; c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(13, -6, 11, 6, 7, 8); c.bezierCurveTo(14, 11, 14, 25, 0, 25); c.bezierCurveTo(-14, 25, -14, 11, -7, 8); c.bezierCurveTo(-11, 6, -13, -6, 0, -4); c.fill(); line(c, '#3a1c0c', 1.6, -5, 9, -5, 15); line(c, '#3a1c0c', 1.6, 5, 9, 5, 15); line(c, '#ffe9c4', .9, 0, -24, 0, 21); c.rotate(-.9); line(c, dark, 2, -2, -20, 24, 14); }, (a, o, t) => { tone(a, o, 'sawtooth', 440, t, .5, .1, {attack: .09, hold: .3, cut: 2400, shake: .011}); tone(a, o, 'sawtooth', 659.3, t + .4, 1.1, .1, {attack: .08, hold: .6, cut: 2600, shake: .012}); }]
  ];
  const state = SHOP.map(() => ({bump: 0, shiver: 0, ready: 0})), wires = [0, 0, 0, 0], trips = []; let turn = 0;
  const place = s => {
    const five = s.bw > 330, u = clamp(s.bw / 470, .66, 1.12), low = s.h - 70, cx = s.x + s.bw * .5, y = s.y;
    return {u, five, cloud: [cx, y + s.bh * .1 + 26], servers: [[cx - s.bw * .27, y + s.bh * .33], [cx + s.bw * .27, y + s.bh * .33]], gate: [cx, y + s.bh * .5],
      shop: SHOP.map((_, i) => { const row = i < 5 ? 0 : 1, n = row ? 4 : 5; return [s.x + s.bw * ((i - row * 5) + .5) / n * (row ? .84 : 1) + (row ? s.bw * .08 : 0), low - (row ? 0 : 82 * u)]; })};
  };
  const ask = (i, loud) => { if (trips.length > 5) return; trips.push({i, at: 0, server: turn}); turn = 1 - turn; state[i].bump = 1; state[i].shiver = 1; if (loud) sound((a, o, t) => SHOP[i][2](a, o, t)); };
  return {
    keys: SHOP.map(([name], i) => ({name: 'Play the ' + name, press: () => ask(i, true)})),
    hot: s => { const p = place(s); return p.shop.map(([x, y], i) => ({x, y, r: 33 * p.u, press: () => ask(i, true)})); },
    demo() { ask(Math.floor(Math.random() * 9)); }, every: 4, after: 2,
    draw(c, s) {
      const {t, dt} = s, p = place(s), {u, cloud, servers, gate, shop} = p, slide = (1 - s.in(0, 1.5)) * s.bw * .7;
      backdrop(c, s, 'sky', c => { const r = seeded(14); for (let j = 0; j < 3; j++) for (let i = 0; i < s.w / 150 + 1; i++) puff(c, i * 150 + r() * 70 + j * 60, s.h - 78 + j * 34 + r() * 16, .95 + r() * .5 + j * .15, ['rgba(255,255,255,.35)', 'rgba(255,255,255,.6)', '#fffaf2'][j]); });
      for (const [a, b, k, v] of [[.08, .2, .55, 15], [.42, .1, .42, 24], [.7, .34, .5, 18]]) { c.globalAlpha = .5; puff(c, (a * s.w + t * v) % (s.w + 260) - 120, s.h * b + 30, k, '#fff6ea'); } c.globalAlpha = 1;
      // Everything is strung together. The strings hang slack until they are pulled tight, and hum as a request passes.
      const tight = s.pop(.5, 1.5), string = (a, b, hum, thick, color) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, slack = (1 - tight) * 60; c.strokeStyle = color; c.lineWidth = thick; c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24, w = Math.sin(k * Math.PI) * (Math.sin(k * Math.PI * 3 + t * 8) * Math.sin(t * 52) * hum * 9); c.lineTo(a[0] + dx * k - dy / l * w, a[1] + dy * k + dx / l * w + Math.sin(k * Math.PI) * slack); } c.stroke(); };
      c.globalAlpha = s.in(.3, .8); shop.forEach((q, i) => { state[i].shiver *= Math.exp(-dt * 2); string(q, gate, state[i].shiver, 1.6, 'rgba(255,246,226,.75)'); }); servers.forEach((q, i) => { wires[i] *= Math.exp(-dt * 2.4); wires[i + 2] *= Math.exp(-dt * 2.4); string(gate, q, wires[i], 3, '#fff3dc'); string(q, [cloud[0] + (i ? 34 : -34) * u, cloud[1] + 14 * u], wires[i + 2], 3, '#fff3dc'); }); c.globalAlpha = 1;
      let puffed = 0;
      for (let n = trips.length; n--;) {
        const q = trips[n], way = [shop[q.i], gate, servers[q.server], cloud, servers[q.server], gate, shop[q.i]]; q.at += dt * 2.5; const leg = Math.floor(q.at), k = q.at - leg;
        if (leg !== q.leg) { q.leg = leg; if (leg === 1) wires[q.server] = 1; if (leg === 2) wires[q.server + 2] = 1; if (leg === 3) { q.load = 1; wires[q.server + 2] = 1; } if (leg === 4) wires[q.server] = 1; if (leg === 5) state[q.i].shiver = .7; }
        if (leg >= 6) { trips.splice(n, 1); state[q.i].bump = 1; state[q.i].ready = 1; continue; }
        if (leg === 2 || leg === 3) puffed = Math.max(puffed, leg === 2 ? k : 1 - k);
        const a = way[leg], b = way[leg + 1], z = ease(k), x = mix(a[0], b[0], z), y = mix(a[1], b[1], z); q.trail = [[x, y], ...(q.trail || []).slice(0, 9)];
        q.trail.forEach(([tx, ty], i) => { c.globalAlpha = (1 - i / 10) * .5; dot(c, tx, ty, (6 - i * .5) * u, '#fff3b8'); }); c.globalAlpha = 1; glow(c, x, y, 26 * u, 'rgba(255,244,170,.95)');
        if (q.load) { box(c, x - 13 * u, y - 13 * u, 26 * u, 26 * u, 4, '#fffaf0'); c.save(); c.translate(x, y); c.scale(u * .42, u * .42); SHOP[q.i][1](c); c.restore(); } else dot(c, x, y, 6.5 * u, '#fff');
      }
      const cy = cloud[1] + Math.sin(t) * 4, cxx = cloud[0] + slide; glow(c, cxx, cy, 150 * u, 'rgba(255,240,205,.8)', .5 + puffed * .5); puff(c, cxx, cy, u * (.98 + puffed * .07), '#fffaf0');
      // In the cloud: photos in a bucket, product details in a database.
      c.save(); c.translate(cxx, cy); c.scale(u, u); c.fillStyle = '#5c9a48'; c.beginPath(); c.moveTo(-44, -13); c.lineTo(-14, -13); c.lineTo(-18, 17); c.lineTo(-40, 17); c.fill(); c.fillStyle = '#8cc46f'; c.beginPath(); c.ellipse(-29, -13, 15, 5, 0, 0, TAU); c.fill(); box(c, 14, -12, 30, 27, 1, '#3f74b8'); for (const y of [-12, 1, 15]) { c.fillStyle = y < 0 ? '#8ab8ea' : '#5f94d2'; c.beginPath(); c.ellipse(29, y, 15, 5, 0, 0, TAU); c.fill(); } c.restore();
      servers.forEach(([x, y], i) => { const k = s.pop(.7 + i * .12, 1.3 + i * .12), hot = Math.max(wires[i], wires[i + 2]); c.save(); c.translate(x, y); c.scale(k * u, k * u); box(c, -31, -27, 62, 54, 8, '#4b3a52'); for (let j = 0; j < 3; j++) { box(c, -25, -21 + j * 15, 50, 11, 3, '#6d5876'); dot(c, 17, -15.5 + j * 15, 2.6, hot > .1 && Math.sin(t * 26 + j * 2) > 0 ? '#ffe08a' : '#9fe88f'); line(c, '#8f7a99', 2, -19, -15.5 + j * 15, 0, -15.5 + j * 15); } c.restore(); });
      const g = s.pop(.6, 1.2) * u * (1 + Math.max(wires[0], wires[1]) * .1); c.save(); c.translate(...gate); c.scale(g, g); dot(c, 0, 0, 25, '#fffaf0'); dot(c, 0, 0, 20.5, '#c94f22'); line(c, '#fff', 3.2, 0, 10, 0, 1, -9, -8); line(c, '#fff', 3.2, 0, 1, 9, -8); line(c, '#fff', 3.2, -9, -2, -9, -8, -3, -8); line(c, '#fff', 3.2, 9, -2, 9, -8, 3, -8); c.restore();
      shop.forEach(([x, y], i) => {
        const q = state[i], k = s.pop(.15 + i * .07, .8 + i * .07), b = s.near(i); q.bump = Math.max(0, q.bump - dt * 1.9); q.ready = Math.max(0, q.ready - dt / 1.7);
        glow(c, x, y, 40 * u, 'rgba(255,244,190,.95)', q.ready * .8); c.save(); c.translate(x, y + Math.sin(t * 1.3 + i) * 2.5); c.rotate(Math.sin(t * .9 + i * 1.7) * .05 + Math.sin(q.bump * 15) * q.bump * .22); const z = k * u * (.98 + b * .2 + q.ready * .08); c.scale(z, z);
        c.shadowColor = 'rgba(80,24,10,.4)'; c.shadowBlur = 9; c.shadowOffsetY = 4; dot(c, 0, 0, 30, '#fff3dc'); c.shadowColor = 'transparent'; SHOP[i][1](c); c.restore();
        if (q.ready > 0 || b > .75) tag(c, s, x, y - 42 * u, SHOP[i][0], {size: 14, k: q.ready > 0 ? spring(clamp((1 - q.ready) * 5)) * clamp(q.ready * 6) : clamp((b - .75) * 8)});
      });
    }
  };
}

// ---- NESSO: four workers, four wearables. Tap someone and they slip; only their own line jumps.
function worker() {
  const CREW = [['#ffd23f', '#e6b48a'], ['#f3f1ea', '#b97f56'], ['#6fc3e8', '#f0c9a0'], ['#ff9a8a', '#8d5a3c']].map(([hat, skin], i) => ({hat, skin, slip: 0, flag: 0, feed: 0, beat: 5 + i * .43, trace: Array(200).fill(.13)}));
  const LINES = ['#ffd95c', '#f6f2e6', '#8ed6f5', '#ffab9c'];
  const trip = i => { if (!CREW[i].slip) CREW[i].slip = .001; };
  const at = (s, i) => { const u = clamp(s.bw / 470, .6, 1.02), gy = s.y + s.bh * .53; return {u, gy, x: s.x + s.bw * (i + .5) / 4}; };
  return {
    keys: CREW.map((_, i) => ({name: `Worker ${i + 1} slips`, press: () => trip(i)})),
    hot: s => CREW.map((_, i) => { const {u, gy, x} = at(s, i); return {x, y: gy - 72 * u, r: Math.min(58 * u, s.bw / 8), tall: 1.35, press: () => trip(i)}; }),
    demo() { trip(Math.floor(Math.random() * 4)); }, every: 6, after: 3,
    draw(c, s) {
      const {t, dt} = s, {u, gy} = at(s, 0), w = s.bw;
      glow(c, s.x + w * .85, s.y + 30, 260, 'rgba(255,244,205,.75)');
      // Scaffolding and a crane, going up behind them.
      backdrop(c, s, 'site', c => {
        c.globalAlpha = .55; flats(c, gy, s.w, 21, .95); c.globalAlpha = 1; for (let i = 0; i < s.w / 90; i++) bush(c, i * 90 + 30, gy + 2, 1.7, '#7fae68', '#96c07a');
        for (let x = 0; x < s.w; x += 92) { box(c, x, gy - 58, 90, 60, 1, '#4c9db0'); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 6, gy - 52, 5, 50); }
        const w = s.bw, X = s.x + w * .02, W2 = w * .96; for (let j = 0; j < 3; j++) box(c, X, gy - (j * 72 + 76) * u, W2, 11 * u, 1, '#cfc6b8'); for (let i = 0; i < 4; i++) box(c, X + W2 * (.03 + i * .3), gy - 220 * u, 15 * u, 222 * u, 1, '#ded6c9'); c.fillStyle = '#c4714d'; c.fillRect(X + W2 * .08, gy - 38 * u, W2 * .25, 38 * u); c.strokeStyle = 'rgba(255,235,215,.4)'; c.lineWidth = 1.2; for (let j = 1; j < 4; j++) line(c, 'rgba(255,235,215,.45)', 1.2, X + W2 * .08, gy - j * 9.5 * u, X + W2 * .33, gy - j * 9.5 * u);
        const mx = s.x + w * .97, top = Math.max(120, gy - 335 * u); line(c, '#e0a52f', 6, mx, gy, mx, top); line(c, '#e0a52f', 4, mx + 16, gy, mx + 16, top); for (let y = top; y < gy; y += 20) line(c, '#e0a52f', 2, mx, y, mx + 16, y + 20); line(c, '#e0a52f', 5, mx + 70, top, mx - w * .62, top); line(c, '#e0a52f', 3, mx + 8, top - 30, mx - w * .6, top); line(c, '#6b5a4a', 2, mx - w * .4, top, mx - w * .4, top + 44);  box(c, mx - w * .4 - 26, top + 44, 52, 11, 2, '#c08a4f');
      });
      const rise = s.pop(0, 1.1); c.save(); c.translate(0, gy); c.scale(1, rise); for (let i = 0; i < 6; i++) line(c, 'rgba(120,74,52,.5)', 5, s.x + w * (.06 + i * .176), 0, s.x + w * (.06 + i * .176), -196 * u); for (let j = 1; j < 4; j++) line(c, 'rgba(120,74,52,.5)', 5, s.x + w * .02, -j * 62 * u, s.x + w * .98, -j * 62 * u); for (let i = 0; i < 5; i += 2) line(c, 'rgba(120,74,52,.32)', 3, s.x + w * (.06 + i * .176), -124 * u, s.x + w * (.236 + i * .176), -186 * u); c.restore();
      c.fillStyle = '#a8794f'; c.fillRect(0, gy, s.w, s.h - gy); c.fillStyle = '#c0926a'; c.fillRect(0, gy, s.w, 9); for (let i = -1; i < s.w / 60; i++) { c.fillStyle = 'rgba(90,50,24,.22)'; c.fillRect(i * 60 + 20, gy + 9, 3, 12); }
      const cy = gy + 26, ch = s.h - 44 - cy, row = ch / 4, open = s.in(.6, 1.2); c.save(); c.globalAlpha = open; box(c, s.x - 4, cy, w + 8, ch, 13, '#3a2c33');
      CREW.forEach((m, i) => {
        const {x} = at(s, i); if (m.slip) { m.slip += dt / 2.8; if (m.slip >= 1) m.slip = 0; }
        const k = m.slip, value = k && k < .3 ? .94 * Math.abs(Math.sin(k * 44)) : .13 + Math.abs(Math.sin(t * m.beat)) * .13 + Math.sin(t * 13 + i) * .02;
        m.feed += dt * 52; while (m.feed > 1) { m.trace.push(value); m.trace.shift(); m.feed--; } m.flag = Math.max(0, m.flag - dt / 3.2); if (k > .06 && k < .1) m.flag = 1;
        const y0 = cy + row * i, y = v => y0 + row * (.92 - v * .84); if (i) line(c, 'rgba(255,240,220,.1)', 1, s.x + 8, y0, s.x + w - 8, y0);
        c.setLineDash([6, 7]); line(c, `rgba(255,190,96,${m.flag ? .95 : .4})`, 1.4, s.x + 40 * u, y(.55), s.x + w - 10, y(.55)); c.setLineDash([]);
        if (m.flag) { c.fillStyle = `rgba(255,120,80,${m.flag * .2})`; c.fillRect(s.x - 4, y0 + 1, w + 8, row - 2); }
        c.strokeStyle = LINES[i]; c.lineWidth = m.flag ? 2.8 : 2; c.lineJoin = 'round'; c.beginPath(); const seen = s.in(.8 + i * .12, 1.9 + i * .12); m.trace.forEach((v, n) => { if (n / 199 <= seen) c.lineTo(s.x + 40 * u + n / 199 * (w - 50 * u), y(v)); }); c.stroke();
        dot(c, s.x + 19 * u, y0 + row / 2, 9 * u, m.skin); c.fillStyle = m.hat; c.beginPath(); c.arc(s.x + 19 * u, y0 + row / 2 - 2 * u, 10.5 * u, Math.PI, 0); c.fill();
      });
      c.fillStyle = 'rgba(255,244,228,.85)'; c.font = '500 13px "TikTok Sans", sans-serif'; c.textAlign = 'right'; c.fillText('illustration', s.x + w, cy + ch + 16); c.restore();
      CREW.forEach((m, i) => {
        const {x: home} = at(s, i), k = m.slip, come = s.in(.1 + i * .16, 1.3 + i * .16), x = mix(-60 - i * 40, home, come), strolling = come < 1, near = s.near(i);
        const fall = k ? Math.sin(clamp(k / .28) * Math.PI / 2) * (1 - ease(clamp((k - .6) / .4))) : 0, step = k ? 0 : t * m.beat;
        c.fillStyle = 'rgba(60,30,14,.3)'; c.beginPath(); c.ellipse(x - fall * 26 * u, gy + 5, 26 * u, 5 * u, 0, 0, TAU); c.fill();
        c.save(); c.translate(x, gy + 3); c.scale(u * 1.12, u * 1.12); c.rotate(-fall * 1.25); const a = Math.sin(step) * (strolling ? .6 : .42) + fall * .9, b = -Math.sin(step) * (strolling ? .6 : .42) - fall * .5;
        const limb = (px, py, an, len, col, th, bend) => { const kx = px + Math.sin(an) * len, ky = py + Math.cos(an) * len, ex = kx + Math.sin(an - bend) * len, ey = ky + Math.cos(an - bend) * len; line(c, col, th, px, py, kx, ky, ex, ey); return [ex, ey]; };
        limb(-2, -96, -a * .9, 19, '#d97b32', 9, -.5); limb(0, -58, b, 29, '#33405e', 13, Math.max(0, -b) * 1.1 + .1); limb(0, -58, a, 29, '#3f4f73', 13, Math.max(0, -a) * 1.1 + .1);
        box(c, -14, -108, 28, 54, 11, '#f08c3a'); c.fillStyle = '#fff2b8'; c.fillRect(-14, -84, 28, 6); c.fillRect(-14, -70, 28, 6);
        const h = limb(2, -98, a * .9 + fall - near * 1.9 * (k ? 0 : 1), 20, '#f08c3a', 9, -.6); glow(c, h[0], h[1], 19 + near * 7, m.flag ? 'rgba(255,90,66,.9)' : 'rgba(150,235,130,.8)', .5 + .5 * Math.sin(t * 5 + i)); box(c, h[0] - 8, h[1] - 7, 16, 11, 3, '#1f2430'); dot(c, h[0], h[1] - 1.5, 3, m.flag ? '#ff5a42' : '#8fe07f');
        dot(c, 2, -122, 13, m.skin); dot(c, 8, -121, 1.7, '#3a2418'); c.fillStyle = m.hat; c.beginPath(); c.arc(2, -125, 15, Math.PI, 0); c.fill(); box(c, -14, -127, 36, 5, 2, m.hat); c.restore();
        if (m.flag > 0) tag(c, s, x, gy - 176 * u, 'slip flagged', {color: '#c23a22', size: 15, k: spring(clamp((1 - m.flag) * 7)) * clamp(m.flag * 6)});
      });
      const down = CREW.findIndex(m => m.flag > 0); s.say(down < 0 ? '' : `Worker ${down + 1}: slip flagged. The other three lines stay level.`);
    }
  };
}

// ---- Smart household: drag the sun across the sky, water the plant, send someone to the door
function house() {
  let hour = 15, target = 15, soil = 0, drip = 0, visitor = 0, perk = .35, spin = 0, rate = 0;
  const water = () => { drip = 1; soil = (soil + 1) % 3; }, visit = () => { if (!visitor) visitor = .001; };
  const plan = s => { const u = clamp(Math.min(s.bw / 450, s.bh / 420), .58, 1.02), gy = s.h - 62, cx = s.x + s.bw * .5, W = 330 * u, H = 170 * u; return {u, gy, cx, W, H, L: cx - W / 2, T: gy - H}; };
  const orbit = (s, an) => { const {gy, cx} = plan(s); return [cx - Math.cos(an) * s.bw * .47, gy - 40 - Math.sin(an) * (s.bh * .82)]; };
  return {
    keys: [{name: 'Water the plant', press: water}, {name: 'Send a visitor to the door', press: visit}], slider: {name: 'Time of day', min: 0, max: 24, step: .5, value: 15, input: v => { target = +v; }},
    hot: s => { const {u, gy, L, W} = plan(s); return [{x: L + .6 * W, y: gy - 40 * u, r: 36 * u, press: water}, {x: L + .87 * W, y: gy - 42 * u, r: 42 * u, press: visit}]; },
    grab: s => { const an = (hour - 6) / 12 * Math.PI, night = Math.sin(an) < 0, [x, y] = orbit(s, night ? an - Math.PI : an); return {x, y, r: 44, move: () => { const {gy, cx} = plan(s), way = clamp(Math.atan2((gy - 40 - s.my) / (s.bh * .82), (cx - s.mx) / (s.bw * .47)), -.35, Math.PI + .35); let to = 6 + way / Math.PI * 12 + (night ? 12 : 0); while (to - target > 12) to -= 24; while (target - to > 12) to += 24; target = to; }}; },
    demo() { if (Math.random() < .5) water(); else visit(); }, every: 7, after: 6,
    wander(dt) { target += dt * .5; },
    draw(c, s) {
      const {t, dt} = s; hour += (target - hour) * Math.min(1, dt * 7); if (s.still) hour = target; if (hour > 48) { hour -= 24; target -= 24; } if (hour < 0) { hour += 24; target += 24; }
      const clock = hour % 24, {u, gy, cx, W, H, L, T} = plan(s), high = Math.sin((clock - 6) / 12 * Math.PI), day = clamp(high * 1.5 + .12), temp = 25 + 6.5 * clamp(Math.sin((clock - 8) / 13 * Math.PI)), fan = temp >= 29, lights = day < .45, warm = Math.exp(-((high * 3.2) ** 2));
      const col = (a, b) => `rgb(${a.map((v, i) => mix(v, b[i], day) | 0)})`, blush = (a, b) => `rgb(${a.map((v, i) => mix(mix(v, b[i], day), [255, 178, 120][i], warm * .6) | 0)})`, g = c.createLinearGradient(0, 0, 0, s.h); g.addColorStop(0, col([52, 66, 124], [96, 166, 222])); g.addColorStop(1, blush([128, 122, 176], [252, 236, 196])); c.fillStyle = g; c.fillRect(0, 0, s.w, s.h);
      const an = (clock - 6) / 12 * Math.PI, sun = orbit(s, an), moon = orbit(s, an - Math.PI), hold = s.near('grab');
      const r = seeded(3); for (let i = 0; i < 55; i++) { const x = r() * s.w, y = r() * s.h * .6; c.globalAlpha = (1 - day) * (.3 + .6 * Math.abs(Math.sin(t + i))); dot(c, x, y, 1.2, '#fff'); } c.globalAlpha = 1;
      if (Math.sin(an) > -.35) { glow(c, ...sun, 120, 'rgba(255,240,170,.95)'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * .2, l = 34 + 5 * Math.sin(t * 2 + i) + hold * 8; line(c, '#ffe28a', 3.5, sun[0] + Math.cos(a) * 32, sun[1] + Math.sin(a) * 32, sun[0] + Math.cos(a) * l, sun[1] + Math.sin(a) * l); } dot(c, ...sun, 25 + hold * 4, '#fff3b0'); }
      if (Math.sin(an) < .35) { glow(c, ...moon, 80, 'rgba(230,235,255,.6)'); dot(c, ...moon, 21 + hold * 4, '#f7f1df'); dot(c, moon[0] - 6, moon[1] - 5, 4.5, '#e3dbc4'); dot(c, moon[0] + 7, moon[1] + 6, 3.4, '#e3dbc4'); }
      for (const [a, b, k, v] of [[.15, .2, .42, 15], [.75, .12, .5, 12]]) { c.globalAlpha = .35 + day * .5; puff(c, (a * s.w + t * v) % (s.w + 240) - 120, b * s.h, k, '#fff'); } c.globalAlpha = 1;
      hills(c, s, gy - 2, 13, col([84, 100, 84], [138, 172, 86]), 1, 1); c.fillStyle = col([68, 84, 70], [112, 150, 72]); c.fillRect(0, gy, s.w, 90);
      backdrop(c, s, 'yard', c => {
        const r = seeded(6); for (let i = 0; i < s.w / 62; i++) bush(c, i * 62 + r() * 30, gy + 3, 1.2 + r() * .6, '#5c9150', '#70a760');
        for (const x of [L - 74 * u, L + W + 66 * u]) { c.strokeStyle = '#8a6544'; c.lineWidth = 9 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, gy + 6); c.quadraticCurveTo(x + 12 * u, gy - 90 * u, x + 4 * u, gy - 158 * u); c.stroke(); for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6; c.strokeStyle = i % 2 ? '#4f9850' : '#65b05c'; c.lineWidth = 8 * u; c.beginPath(); c.moveTo(x + 4 * u, gy - 158 * u); c.quadraticCurveTo(x + Math.cos(a) * 46 * u, gy - (178 - Math.sin(a) * 26) * u, x + Math.cos(a) * 74 * u, gy - (128 - Math.sin(a) * 34) * u); c.stroke(); } }
        for (let x = 4; x < L - 26 * u; x += 24) box(c, x, gy - 20, 7, 30, 3, '#fdf4e0'); line(c, '#fdf4e0', 4, 0, gy - 10, L - 34 * u, gy - 10); line(c, '#fdf4e0', 4, 0, gy + 1, L - 34 * u, gy + 1); for (let i = 0; i < s.w / 27; i++) bloom(c, i * 27 + r() * 18, gy + 36 + r() * 18, ['#ff8fae', '#ffd45e', '#ffffff'][i % 3], .9);
      });
      // The house folds up out of the hill: walls, then roof, then what is inside.
      const wall = s.pop(.1, .9), roof = s.pop(.55, 1.2), inside = s.in(.9, 1.4);
      c.save(); c.translate(0, gy); c.scale(1, wall); c.translate(0, -gy); box(c, L, T, W, H + 3, 3, '#f7ead0'); const room = (x, w) => { c.fillStyle = lights ? '#ffe39a' : col([128, 120, 146], [240, 226, 196]); c.fillRect(L + x * W, T + 11 * u, w * W, H - 20 * u); if (lights) glow(c, L + (x + w / 2) * W, T + 30 * u, 86 * u, 'rgba(255,250,214,.95)'); }; room(.035, .44); room(.51, .455); c.restore();
      c.save(); c.translate(cx, T - (1 - roof) * 90 * u); c.globalAlpha = clamp(roof * 3); c.rotate((1 - roof) * .12); c.translate(-cx, -T); box(c, cx + W * .26, T - 86 * u, 24 * u, 52 * u, 2, '#8a3d24'); c.fillStyle = '#b5532f'; c.beginPath(); c.moveTo(L - 24 * u, T + 3); c.lineTo(cx, T - 92 * u); c.lineTo(L + W + 24 * u, T + 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(L - 24 * u, T + 3); c.lineTo(cx, T - 92 * u); c.lineTo(cx - 40 * u, T + 3); c.fill(); c.restore();
      c.globalAlpha = inside;
      for (const x of [.255, .74]) { line(c, '#5c4630', 2, L + x * W, T + 11 * u, L + x * W, T + 25 * u); dot(c, L + x * W, T + 31 * u, 7 * u, lights ? '#fffbe0' : '#a79a86'); }
      rate = mix(rate, fan ? 13 : 0, Math.min(1, dt * 2)); spin += dt * rate; const fx = L + .3 * W, fy = T + 78 * u; line(c, '#5c4630', 4 * u, fx, fy, fx, gy - 9 * u); box(c, fx - 19 * u, gy - 14 * u, 38 * u, 6 * u, 3, '#5c4630'); c.save(); c.translate(fx, fy); dot(c, 0, 0, 29 * u, 'rgba(255,255,255,.5)'); c.rotate(spin); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = '#4f7f9e'; c.beginPath(); c.ellipse(0, -14 * u, 6.5 * u, 14 * u, .35, 0, TAU); c.fill(); } dot(c, 0, 0, 5 * u, '#33526a'); c.restore();
      if (rate > 1) for (let i = 0; i < 3; i++) { const k = (t * .8 + i / 3) % 1; c.globalAlpha = inside * Math.sin(k * Math.PI) * .75; line(c, '#6a9cb8', 2.5, fx + (34 + k * 22) * u, fy + (i * 14 - 14) * u, fx + (48 + k * 22) * u, fy + (i * 14 - 14) * u); } c.globalAlpha = inside;
      box(c, L + .06 * W, T + 40 * u, 58 * u, 29 * u, 5, '#2e2a26'); c.fillStyle = fan ? '#ff9a6a' : '#a8e08c'; c.font = `700 ${Math.max(12, 17 * u)}px "Courier Prime", monospace`; c.textAlign = 'center'; c.fillText(temp.toFixed(0) + '°C', L + .06 * W + 29 * u, T + 60 * u);
      const px = L + .6 * W, ring = ['#ff5a42', '#7ddc6c', '#58a8ff'][soil], b0 = s.near(0); glow(c, px, gy - 24 * u, 38 * u, ring); c.fillStyle = '#b5623a'; c.beginPath(); c.moveTo(px - 15 * u, gy - 35 * u); c.lineTo(px + 15 * u, gy - 35 * u); c.lineTo(px + 10 * u, gy - 9 * u); c.lineTo(px - 10 * u, gy - 9 * u); c.fill(); line(c, ring, 5 * u, px - 16 * u, gy - 35 * u, px + 16 * u, gy - 35 * u);
      perk = mix(perk, (soil ? 1 : .35) + b0 * .25, Math.min(1, dt * 3)); for (const d of [-1, -.4, .4, 1]) { const lx = px + d * 25 * u + Math.sin(t * 1.5 + d) * 1.5, ly = gy - (37 + (1.3 - Math.abs(d)) * 37 * perk) * u; c.strokeStyle = '#4c8a3a'; c.lineWidth = 6 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, gy - 36 * u); c.quadraticCurveTo(px + d * 5 * u, ly - 5 * u, lx, ly); c.stroke(); }
      if (drip > 0) { drip -= dt / 1.1; for (let i = 0; i < 6; i++) { const k = (1 - drip + i * .13) % 1; c.globalAlpha = clamp(drip * 3); dot(c, px + (i * 7 - 17) * u, mix(T + 40 * u, gy - 44 * u, k), 3.2 * u, '#58a8ff'); } c.globalAlpha = inside; }
      const dx = L + .87 * W, ajar = s.near(1) * (visitor ? 0 : 1); box(c, dx - 21 * u, gy - 82 * u, 42 * u, 84 * u, 3, '#4b2c18'); c.fillStyle = '#8a5530'; c.beginPath(); c.moveTo(dx - 21 * u, gy - 82 * u); c.lineTo(dx + (21 - ajar * 11) * u, gy - (82 - ajar * 4) * u); c.lineTo(dx + (21 - ajar * 11) * u, gy + (2 + ajar * 3) * u); c.lineTo(dx - 21 * u, gy + 2 * u); c.fill(); dot(c, dx + (12 - ajar * 9) * u, gy - 40 * u, 3 * u, '#ffd98f');
      if (visitor) { visitor += dt / 6.5; if (visitor >= 1) visitor = 0; const k = visitor, home = L + W + 26 * u, vx = k < .25 ? mix(s.x + s.bw + 40, home, ease(k / .25)) : k > .82 ? mix(home, s.x + s.bw + 60, ease((k - .82) / .18)) : home, w = k < .25 || k > .82 ? Math.sin(t * 10) * 7 * u : 0; line(c, '#33405e', 7 * u, vx, gy - 25 * u, vx - w, gy + 2); line(c, '#33405e', 7 * u, vx, gy - 25 * u, vx + w, gy + 2); box(c, vx - 10 * u, gy - 57 * u, 20 * u, 36 * u, 8 * u, '#c9503a'); dot(c, vx, gy - 67 * u, 10 * u, '#e6b48a');
        if (k > .25 && k < .82) for (let i = 0; i < 3; i++) { const q = (t * 1.1 + i / 3) % 1; c.globalAlpha = (1 - q) * .8; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(dx + 14 * u, gy - 52 * u, q * 34 * u, -.7, .7); c.stroke(); } c.globalAlpha = 1;
        if (k > .52 && k < .82) for (let i = 0; i < 3; i++) { const q = (t * .7 + i / 3) % 1, nx = dx + Math.sin(q * 6 + i) * 11 * u, ny = gy - (88 + q * 46) * u; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(nx, ny, 5 * u, 4 * u, -.4, 0, TAU); c.fill(); line(c, '#ffe08a', 2, nx + 4 * u, ny, nx + 4 * u, ny - 14 * u); } }
      c.globalAlpha = 1;
      s.say(visitor > .52 && visitor < .82 ? 'Someone waited three seconds: the door alert plays' : `${temp.toFixed(0)}°C, fan ${fan ? 'on' : 'off'}. ${lights ? 'Dark out, lights on' : 'Daylight, lights off'}. Soil ${['dry', 'moist', 'wet'][soil]}`);
    }
  };
}

// ---- Tri-star wheel: an ordinary wheel meets the curb first. Drag the curb up or down and try them again.
function wheel() {
  let clock = 0, act = 0, lift = 38, want = 38;
  const again = () => { clock = 0; act = 0; };
  const plan = s => { const u = clamp(s.bw / 470, .62, 1.05), R = 50 * u, r = 24 * u, d = R * Math.sqrt(3), H = lift * u, gy = s.h - 62; return {u, R, r, d, H, gy, first: s.x + s.bw * .42, run: d * 2 + 5 * u}; };
  return {
    keys: [{name: 'Try the curb again', press: again}], slider: {name: 'Curb height', min: 10, max: 56, step: 2, value: 38, input: v => { want = +v; again(); }},
    hot: () => [],
    grab: s => { const {u, first, run, H, gy} = plan(s); return {x: first + run * .42, y: gy - H + 2, r: 44 * u, move: () => { const to = clamp((gy - s.my) / u, 10, 56); if (Math.abs(to - want) > .5) { want = to; again(); } }, up: true}; },
    demo() {}, every: 9, after: 9,
    draw(c, s) {
      const {t, dt} = s; if (s.age > .3 || s.still) clock += dt; lift += (want - lift) * Math.min(1, dt * 9);
      const {u, R, r, d, H, gy, first, run} = plan(s), steps = 2, hold = s.near('grab');
      glow(c, s.x + s.bw * .75, s.y + 40, 280, 'rgba(255,244,205,.8)'); for (const [a, b, k, v] of [[.2, .18, .5, 15], [.72, .3, .4, 21]]) { c.globalAlpha = .7; puff(c, (a * s.w + t * v) % (s.w + 240) - 120, b * s.h, k, '#fffaf0'); } c.globalAlpha = 1;
      backdrop(c, s, 'street', c => {
        const P = ['#f2b8a0', '#a9d5cf', '#f5dc98', '#b9c6e8', '#f3c3cf', '#bfdcae'], D = ['#2f8f86', '#c2553a', '#4a72b0', '#d98f2e', '#7d5aa0', '#3d8a5c'], fy = gy - 34, w = 122, h = 208;
        for (let i = 0, x = -40; x < s.w; i++, x += w) { box(c, x, fy - h, w, h, 0, P[i % 6]); box(c, x, fy - h - 26, w, 30, 0, '#c2613f'); for (let k = 0; k < 10; k++) line(c, 'rgba(120,45,25,.35)', 2, x + k * 12.5, fy - h - 26, x + k * 12.5, fy - h + 2); box(c, x, fy - h + 4, w, 6, 0, '#fff6e6');
          for (let k = 0; k < 3; k++) { const wx = x + 13 + k * 34; c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(wx + 14, fy - h + 42, 16, Math.PI, 0); c.fill(); box(c, wx, fy - h + 42, 28, 54, 0, '#5b4a48'); box(c, wx - 3, fy - h + 42, 10, 54, 0, D[i % 6]); box(c, wx + 21, fy - h + 42, 10, 54, 0, D[i % 6]); }
          box(c, x, fy - 98, w, 8, 0, '#fff6e6'); box(c, x + 8, fy - 90, w - 16, 92, 0, 'rgba(70,50,50,.35)'); box(c, x + 42, fy - 74, 36, 76, 0, D[(i + 2) % 6]); box(c, x + 16, fy - 66, 20, 36, 0, '#e9f1ee'); box(c, x + 86, fy - 66, 20, 36, 0, '#e9f1ee'); box(c, x - 6, fy - 92, 12, 94, 0, '#fff6e6'); }
        box(c, 0, fy, s.w, 60, 0, '#6d6672'); for (let x = 0; x < s.w; x += 90) box(c, x, fy + 15, 44, 4, 0, '#f2ead9'); for (let i = 0; i < s.w / 330; i++) tree(c, 90 + i * 330, fy + 4, 1.7);
      });
      const top = x => { let n = 0; for (let i = 0; i < steps; i++) if (x > first + i * run) n = i + 1; return gy - n * H; }, rise = s.pop(0, .8);
      c.fillStyle = '#cbbcae'; c.beginPath(); c.moveTo(0, s.h); c.lineTo(0, gy); for (let i = 0; i < steps; i++) { c.lineTo(first + i * run, gy - i * H * rise); c.lineTo(first + i * run, gy - (i + 1) * H * rise); } c.lineTo(s.w, gy - steps * H * rise); c.lineTo(s.w, s.h); c.fill();
      for (let i = 0; i < steps; i++) { box(c, first + i * run - 1, gy - (i + 1) * H * rise, (i === steps - 1 ? s.w : run) + 2, 8 * u, 1, i ? '#e6d8cb' : hold > .1 ? '#fff0d0' : '#e6d8cb'); c.fillStyle = 'rgba(80,50,40,.18)'; c.fillRect(first + i * run, gy - (i + 1) * H * rise + 8 * u, 5, H * rise - 8 * u); }

      // A chair's front frame, held by whichever wheel is having a go.
      const big = 56 * u, over = x => { let y = 0; for (let i = 0; i < steps; i++) { const e = first + i * run - x; y += e <= 0 ? H : e < big ? Math.max(0, Math.sqrt(big * big - e * e) - big + H) : 0; } return y; };
      const frame = (hx, hy, tint, rest) => {
        // The chair rests on its big wheel behind and on whichever front wheel is having a go.
        const rx = hx - 116 * u, ry = gy - big - over(rx), lean = Math.atan2(hy - ry, hx - rx) - Math.atan2(big - rest, 116 * u), P = (...p) => p.map(v => v * u); shade(rx, 44 * u); c.save(); c.translate(rx, ry); c.rotate(lean);
        line(c, '#3a4150', 7 * u, ...P(-16, -52, -28, -132, -50, -136)); line(c, '#2d3340', 9 * u, ...P(-42, -136, -56, -137)); box(c, ...P(-30, -128, 13, 74), 5 * u, tint); box(c, ...P(-20, -64, 104, 15), 6 * u, tint); line(c, '#59606e', 6 * u, ...P(-24, -90, 58, -90, 58, -56)); box(c, ...P(-6, -98, 60, 10), 5 * u, '#2d3340'); line(c, '#59606e', 7 * u, ...P(80, -56, 128, -22, 150, -22)); line(c, '#2d3340', 7 * u, ...P(132, -20, 160, -20)); line(c, '#59606e', 7 * u, ...P(0, 0, 0, -52)); line(c, '#59606e', 6 * u, ...P(0, -20, 64, -40)); c.restore();
        line(c, '#59606e', 7 * u, hx, hy, rx + (Math.cos(lean) * 80 + Math.sin(lean) * 54) * u, ry + (Math.sin(lean) * 80 - Math.cos(lean) * 54) * u);
        c.strokeStyle = '#2f2725'; c.lineWidth = 8 * u; c.beginPath(); c.arc(rx, ry, big - 4 * u, 0, TAU); c.stroke(); c.strokeStyle = '#d5dbe2'; c.lineWidth = 3 * u; c.beginPath(); c.arc(rx, ry, big - 14 * u, 0, TAU); c.stroke(); for (let i = 0; i < 8; i++) { const a = rx / big + i * TAU / 8; line(c, '#9aa3ae', 1.8 * u, rx, ry, rx + Math.cos(a) * (big - 9 * u), ry + Math.sin(a) * (big - 9 * u)); } dot(c, rx, ry, 7 * u, '#2f2725');
      };
      const tyre = (x, y, rad, turn) => { dot(c, x, y, rad, '#2f2725'); dot(c, x, y, rad * .72, '#d9b888'); c.save(); c.translate(x, y); c.rotate(turn); for (let i = 0; i < 3; i++) { c.rotate(TAU / 6); line(c, '#8a6238', 3 * u, -rad * .6, 0, rad * .6, 0); } c.restore(); dot(c, x, y, rad * .2, '#2f2725'); };
      const shade = (x, w) => { c.globalAlpha = .28; c.fillStyle = '#2a1c1c'; c.beginPath(); c.ellipse(x, top(x) + 4, w, 6, 0, 0, TAU); c.fill(); c.globalAlpha = 1; };
      if (act === 0 && !s.still) {
        const cr = 25 * u, start = s.x - 40 * u, meet = first - cr, reach = (meet - start) / (150 * u), stuck = H > cr * .5; let x, y = gy - cr, tilt = 0;
        if (stuck) {
          const q = clock - reach; if (q < 0) x = start + clock * 150 * u;
          else if (q < 2.5) { const n = q / .83 % 1, back = Math.sin(n * Math.PI) * 30 * u * (n > .12 ? 1 : 0); x = meet - back; tilt = n < .14 ? Math.sin(n / .14 * Math.PI) * .1 : 0; if (n < .16) for (let i = 0; i < 5; i++) { const a = -1.2 - i * .5, l = (12 + n * 160) * u; line(c, '#fff0c4', 3 * u, meet + cr + Math.cos(a) * l * .5, gy - H * .6 + Math.sin(a) * l * .5, meet + cr + Math.cos(a) * l, gy - H * .6 + Math.sin(a) * l); } }
          else { x = meet - (q - 2.5) ** 1.4 * 190 * u; if (x < start - 60 * u) { act = 1; clock = 0; } }
          if (q > .5 && q < 3.1) tag(c, s, meet - 40 * u, gy - 190 * u, 'stuck', {color: '#b23a22', size: 18, k: spring(clamp((q - .5) * 3)) * clamp((3.1 - q) * 6)});
        } else { x = start + clock * 150 * u; const lifted = i => { const e = first + i * run, dx = clamp((x - (e - cr * .8)) / (cr * .8)); return H * ease(dx); }; y -= lifted(0) + lifted(1); if (x > s.w + 140 * u) { act = 1; clock = 0; } }
        shade(x, 28 * u); c.save(); c.translate(x, y); c.rotate(-tilt * .4); c.translate(-x, -y); frame(x, y, '#3f74b8', cr); tyre(x, y, cr, (x - start) / cr); c.restore();
      } else {
        // Roll up to the riser, pivot over the front wheel onto the step, pivot again to level out, roll on.
        const tilt = Math.asin(clamp(H / d)), full = TAU / 3, speed = 118 * u, turning = 2.1, start = s.x - 90 * u, moves = []; let F = [start, gy - r], a0 = 0;
        const roll = to => { moves.push({time: Math.max(0, to - F[0]) / speed, from: F, a: 0, roll: 1}); F = [Math.max(to, F[0]), F[1]]; }, pivot = (by, land, after) => { moves.push({time: by / turning, from: F, a: a0, turn: 1}); F = land; a0 = after; };
        for (let i = 0; i < steps; i++) { roll(first + i * run - r); pivot(full - tilt, [F[0] + d * Math.cos(tilt), F[1] - H], -tilt); pivot(full + tilt, [F[0] + d, F[1]], 0); } roll(s.w + 170 * u);
        let left = clock, state = null; for (const m of moves) { if (left < m.time) { const k = left / m.time; state = m.roll ? {f: [m.from[0] + left * speed, m.from[1]], a: 0, roll: left * speed / r} : {f: m.from, a: m.a + m.time * turning * (k * .35 + ease(k) * .65), roll: 0}; break; } left -= m.time; }
        if (!state) { clock = 0; act = 0; state = {f: [start, gy - r], a: 0, roll: 0}; } if (s.still) state = {f: [first - r, gy - r], a: .8, roll: 0};
        const {f, a} = state, back = Math.PI + Math.PI / 6 + a, hx = f[0] + Math.cos(back) * R, hy = f[1] + Math.sin(back) * R, wheels = [0, 1, 2].map(i => { const q = back + Math.PI + i * TAU / 3; return [hx + Math.cos(q) * R, hy + Math.sin(q) * R]; });
        shade(hx, 74 * u); frame(hx, hy, '#c9462f', r + R / 2); for (const [x, y] of wheels) line(c, '#5a4a3e', 13 * u, hx, hy, x, y); for (const [x, y] of wheels) line(c, '#ead9be', 4 * u, hx, hy, x, y); for (const [x, y] of wheels) tyre(x, y, r, state.roll || a * 1.5);
        dot(c, hx, hy, 16 * u, '#2f2725'); dot(c, hx, hy, 9 * u, '#ffb765'); if (state.a) { c.globalAlpha = .9; c.strokeStyle = '#fffaf0'; c.lineWidth = 3; c.setLineDash([2, 9]); c.beginPath(); c.arc(hx, hy, R + r + 13 * u, -1.9 + t * 2, -.4 + t * 2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      }
      // The grip on the curb: a knob with two small arrows that breathe.
      const gx = first + run * .42, y = gy - H * rise + 4 * u, o = Math.sin(t * 3) * 1.6 * (1 - s.calm), z = u * s.pop(.9, 1.5) * (1 + hold * .16);
      c.save(); c.translate(gx, y); c.scale(z, z); c.shadowColor = 'rgba(60,30,14,.4)'; c.shadowBlur = 8; c.shadowOffsetY = 3; dot(c, 0, 0, 17, '#fff6e0'); c.shadowColor = 'transparent'; line(c, '#9c3b1c', 3.2, -5.5, -3.5 - o, 0, -9 - o, 5.5, -3.5 - o); line(c, '#9c3b1c', 3.2, -5.5, 3.5 + o, 0, 9 + o, 5.5, 3.5 + o); c.restore();
      s.say(act ? 'The tri-star climbs' : lift * u > 12.5 * u ? 'An ordinary wheel gets stuck' : 'An ordinary wheel rolls over a low edge');
    }
  };
}

// ---- Internship: six meters report to the gateway. When one goes quiet, touch it to bring it back.
function meters() {
  const list = Array.from({length: 6}, (_, i) => ({ok: true, n: 1200 + i * 137, wait: i * .4, bump: 0, fresh: 0, needle: 0, lost: 0})), packets = [], rings = []; let trouble = 3.5, helper = null, lit = 0;
  const at = (s, i) => { const u = clamp(s.bw / 470, .68, 1.05), gap = s.bw / 3; return [s.x + gap * (i % 3 + .5), s.h - (i < 3 ? 252 : 126) * u - 8, u]; };
  const set = (i, ok) => { const m = list[i]; m.ok = ok; m.bump = 1; m.lost = 0; if (ok) { m.fresh = 1; m.wait = .25; if (helper?.to === i && helper.step < 2) helper.step = 3; } trouble = 8; };
  return {
    keys: list.map((_, i) => ({name: `Meter ${i + 1}: unplug or fix`, press: () => set(i, !list[i].ok)})),
    hot: s => list.map((m, i) => { const [x, y, u] = at(s, i); return {x, y, r: 48 * u, quiet: m.ok, press: () => set(i, !m.ok)}; }),
    // Nobody about? A technician walks over and sees to it.
    demo() { const to = list.findIndex(m => !m.ok); if (to >= 0 && !helper) helper = {to, step: 0, t: 0, x: null}; }, every: 2.5, after: 5,
    draw(c, s) {
      const {t, dt} = s, gy = s.h - 34, gx = s.x + s.bw * .5, top = s.y + s.bh * .1 + (1 - s.in(.1, 1.1)) * s.bh * .8;
      if (s.age > 2 && !s.still && list.every(m => m.ok) && (trouble -= dt) < 0) { trouble = 10; set(Math.floor(Math.random() * 6), false); }
      for (const [a, b, k, v] of [[.1, .24, .6, 15], [.5, .12, .42, 9], [.85, .3, .5, 12]]) { c.globalAlpha = .85; puff(c, (a * s.w + t * v) % (s.w + 240) - 120, b * s.h, k, '#fff'); } c.globalAlpha = 1;
      const span = 560, car = 118, from = ((t * 120) % (s.w + span * 2.4)) - span; backdrop(c, s, 'far', c => { flats(c, gy - 40, s.w, 9, 1.5); box(c, 0, gy - 178, s.w, 13, 0, '#cfc9bd'); box(c, 0, gy - 165, s.w, 5, 0, '#a9a397'); for (let x = 60; x < s.w; x += 240) box(c, x, gy - 162, 24, 130, 0, '#bfb8ab'); });
      for (let i = 0; i < 4; i++) { const x = from + i * (car + 4); box(c, x, gy - 216, car, 38, 6, '#fbfbf8'); box(c, x, gy - 186, car, 6, 0, '#d8392f'); for (let k = 0; k < 4; k++) box(c, x + 9 + k * 27, gy - 209, 20, 14, 3, '#3c4a5c'); }
      backdrop(c, s, 'roof', c => {
        const u = at(s, 0)[2], x0 = s.x - 14, w0 = s.bw + 28, y0 = at(s, 0)[1] - 76 * u; for (let i = 0; i < s.w / 84; i++) bush(c, i * 84 + 20, gy - 30, 1.35);
        box(c, 0, gy - 34, s.w, 26, 0, '#efe8db'); box(c, 0, gy - 38, s.w, 7, 0, '#fffaf0'); box(c, 0, gy - 10, s.w, 70, 0, '#d59270'); for (let x = -40; x < s.w + 40; x += 62) line(c, 'rgba(120,60,35,.28)', 2, x + 24, gy - 10, x - 10, s.h); line(c, 'rgba(120,60,35,.28)', 2, 0, gy + 10, s.w, gy + 10);
        box(c, x0, y0, w0, gy + 2 - y0, 4, '#dcd5c8'); box(c, x0, y0, 12, gy + 2 - y0, 0, 'rgba(255,255,255,.35)'); box(c, x0 - 14, y0 - 13, w0 + 28, 16, 3, '#c2613f');
        for (const x of [x0 - 66, x0 + w0 + 40]) { box(c, x - 17, gy - 24, 34, 28, 4, '#b8573a'); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#5b9a4c' : '#74b45c'; c.save(); c.translate(x, gy - 22); c.rotate(-1.1 + i * .55); c.beginPath(); c.ellipse(0, -25, 8, 27, 0, 0, TAU); c.fill(); c.restore(); } }
      });
      { const u = at(s, 0)[2], y0 = at(s, 0)[1] - 60 * u; for (let i = 0; i < 13; i++) { const x = mix(s.x, s.x + s.bw, i / 12), y = y0 + Math.sin(i / 12 * Math.PI) * 3 + (i % 2) * 3; glow(c, x, y, 13, 'rgba(255,214,120,.9)', .75 + .2 * Math.sin(t * 2 + i)); dot(c, x, y, 3.2, '#fff3c4'); } }
      lit = Math.max(0, lit - dt * 1.3); glow(c, gx, top, 110, 'rgba(255,246,190,.95)', .25 + lit * .7);
      line(c, '#5d6a70', 6, gx, at(s, 0)[1] - 88 * at(s, 0)[2], gx, top + 8); line(c, '#5d6a70', 3, gx - 17, top + 36, gx + 17, top + 36); box(c, gx - 21, top - 9, 42, 24, 6, '#fff8e6'); dot(c, gx - 8, top + 3, 4 + lit * 1.5, '#58b04a'); dot(c, gx + 7, top + 3, 4 + lit * 1.5, Math.sin(t * 9) > 0 ? '#58b04a' : '#bcd6ae');
      for (let i = rings.length; i--;) { const q = rings[i]; if ((q.t += dt / 1.2) > 1) { rings.splice(i, 1); continue; } c.globalAlpha = (1 - q.t) * .8; c.strokeStyle = '#fff8e6'; c.lineWidth = 3; c.beginPath(); c.arc(gx, top, 18 + q.t * 62, 0, TAU); c.stroke(); } c.globalAlpha = 1;
      list.forEach((m, i) => {
        const [x, home, u] = at(s, i), near = s.near(i); m.bump = Math.max(0, m.bump - dt * 2.4); m.fresh = Math.max(0, m.fresh - dt * 1.1); m.lost += dt;
        const shiver = m.ok ? 0 : Math.max(0, Math.sin(m.lost * 1.9)) ** 8 * Math.sin(t * 46) * 2.2, y = home + (1 - s.pop(.35 + i * .1, 1.3 + i * .1)) * 280 + Math.sin(m.bump * 16) * m.bump * 6, px = x + shiver;
        if (s.age > 1.6 && (m.wait -= dt) < 0) { m.wait = m.ok ? 1.4 + (i * .37 % 1) : 1.5; if (m.ok) m.n += 1; packets.push({x, y: y - 34 * u, t: 0, dud: !m.ok}); }
        if (m.ok) m.n += dt * (3 + i);
        m.needle += ((m.ok ? m.n * .35 : Math.round(m.needle / TAU) * TAU - 2.3) - m.needle) * Math.min(1, dt * (m.ok ? 14 : 5));
        line(c, '#3f86b0', 12 * u, x - s.bw / 6 + 4, y + 14 * u, x + s.bw / 6 - 4, y + 14 * u); line(c, '#6fb0d4', 3 * u, x - s.bw / 6 + 4, y + 11 * u, x + s.bw / 6 - 4, y + 11 * u);
        if (!m.ok) glow(c, px, y, 78 * u, 'rgba(255,110,80,.75)', .35 + .3 * Math.sin(t * 5)); if (m.fresh) glow(c, px, y, 95 * u, 'rgba(190,255,150,.95)', m.fresh);
        c.save(); c.translate(px, y); c.rotate(shiver * .012); const z = 1 + near * .06 + m.fresh * .08; c.scale(z, z);
        box(c, -45 * u, -43 * u, 90 * u, 86 * u, 16 * u, m.ok ? '#fff8e6' : '#ffe2d6'); dot(c, 0, -9 * u, 25 * u, m.ok ? '#dcebcf' : '#f6c1ad'); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; dot(c, Math.cos(a) * 21 * u, -9 * u + Math.sin(a) * 21 * u, 1.3 * u, '#8a7f6a'); }
        c.save(); c.translate(0, -9 * u); c.rotate(m.needle); line(c, m.ok ? '#2c6424' : '#c23a22', 4 * u, 0, 6 * u, 0, -19 * u); c.restore(); dot(c, 0, -9 * u, 4.5 * u, '#3b3426');
        c.fillStyle = m.ok ? '#3b3426' : '#b5452f'; c.font = `700 ${Math.max(12, 16 * u)}px "Courier Prime", monospace`; c.textAlign = 'center'; c.fillText(m.ok ? String(Math.floor(m.n)).padStart(5, '0') : '-----', 0, 33 * u);
        const blink = !m.ok && Math.sin(t * 7) > 0; if (blink) glow(c, 33 * u, -31 * u, 20 * u, 'rgba(255,70,40,.9)'); dot(c, 33 * u, -31 * u, 5.4 * u, m.ok ? '#58b04a' : blink ? '#ff4d33' : '#8c3b2c'); c.restore();
      });
      for (let i = packets.length; i--;) { const p = packets[i]; p.t += dt / 1.15;
        // A quiet meter keeps trying, but its signal fizzles out long before the tower.
        if (p.t >= (p.dud ? .3 : 1)) { packets.splice(i, 1); if (!p.dud) { rings.push({t: 0}); lit = 1; } continue; }
        const k = ease(p.t), x = mix(p.x, gx, k), y = mix(p.y, top, k) - Math.sin(k * Math.PI) * 26, fade = p.dud ? 1 - p.t / .3 : 1; c.globalAlpha = fade; glow(c, x, y, 19, p.dud ? 'rgba(255,140,110,.9)' : 'rgba(255,240,150,.95)'); dot(c, x + (p.dud ? Math.sin(t * 60) * 2 : 0), y, 5 * fade, p.dud ? '#ff7a5c' : '#ffcf3f'); c.globalAlpha = 1; }
      if (helper) {
        const h = helper, [tx, ty, u] = at(s, h.to), stand = tx + 60 * u, climb = h.to < 3 ? (h.up = clamp((h.up || 0) + dt * (h.step === 1 ? 1.3 : -1.3))) : 0, base = mix(gy + 4, ty + 74 * u, ease(climb)); h.x ??= s.w + 40; h.t += dt; const goal = h.step === 0 ? stand : h.step === 3 ? s.w + 60 : h.x, walking = !climb && Math.abs(goal - h.x) > 3;
        if (walking) h.x += Math.sign(goal - h.x) * Math.min(Math.abs(goal - h.x), 150 * dt); else if (h.step === 0) { h.step = 1; h.t = 0; } else if (h.step === 1 && h.t > (h.to < 3 ? 1.9 : 1.1)) { set(h.to, true); h.step = 3; } else if (h.step === 3 && !climb) helper = null;
        const way = h.step === 3 ? 1 : -1, w = walking ? Math.sin(t * 9) * 8 * u : 0, reach = h.step === 1 ? 1 : 0; if (h.to < 3 && (h.step === 1 || climb)) { for (const d of [-13, 13]) line(c, '#d9a13a', 4 * u, h.x + d * u * 1.25, gy + 4, h.x + d * u, base - 34 * u); for (let y = gy - 8; y > base - 30 * u; y -= 17 * u) line(c, '#d9a13a', 3.4 * u, h.x - 14 * u, y, h.x + 14 * u, y); } else { c.fillStyle = 'rgba(40,60,20,.25)'; c.beginPath(); c.ellipse(h.x, base + 1, 15 * u, 3.5 * u, 0, 0, TAU); c.fill(); }
        line(c, '#33405e', 7 * u, h.x, base - 24 * u, h.x - w, base); line(c, '#33405e', 7 * u, h.x, base - 24 * u, h.x + w, base); box(c, h.x - 10 * u, base - 57 * u, 20 * u, 36 * u, 8 * u, '#2f7f78'); line(c, '#2f7f78', 6 * u, h.x + way * 4 * u, base - 50 * u, h.x + way * (reach ? 26 : 10) * u, base - (reach ? 62 + Math.sin(t * 14) * 3 : 34) * u); dot(c, h.x, base - 67 * u, 10 * u, '#e6b48a'); c.fillStyle = '#f3c23c'; c.beginPath(); c.arc(h.x, base - 69 * u, 11 * u, Math.PI, 0); c.fill(); box(c, h.x + (way < 0 ? -16 : 0) * u, base - 71 * u, 16 * u, 3.5 * u, 1, '#f3c23c');
      }
      const bad = list.findIndex(m => !m.ok); s.say(bad < 0 ? 'All six meters are reporting' : `Meter ${bad + 1} has gone quiet`);
    }
  };
}

// ---- Achievements: a shelf. Every trophy, medal and frame is one certificate; tap it to open that certificate.
function awards() {
  const star = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .46 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fill(); };
  const base = (c, w = 34) => { box(c, -w / 2, -13, w, 13, 2, '#5b3524'); box(c, -w / 2 + 5, -9, w - 10, 4, 1, '#e9b949'); };
  // Everything is drawn standing on y = 0.
  const cup = c => { base(c, 46); c.fillStyle = '#d99a2b'; c.fillRect(-5, -34, 10, 22); c.strokeStyle = '#e0a838'; c.lineWidth = 6; for (const q of [-1, 1]) { c.beginPath(); c.arc(q * 25, -76, 13, 0, TAU); c.stroke(); } c.fillStyle = '#f2bd45'; c.beginPath(); c.moveTo(-29, -98); c.lineTo(29, -98); c.quadraticCurveTo(29, -44, 0, -32); c.quadraticCurveTo(-29, -44, -29, -98); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-23, -94); c.lineTo(-12, -94); c.quadraticCurveTo(-13, -58, -5, -44); c.quadraticCurveTo(-22, -56, -23, -94); c.fill(); box(c, -32, -103, 64, 8, 4, '#ffd975'); c.fillStyle = '#fff6d8'; star(c, 3, -72, 12); };
  const rocket = c => { base(c, 44); c.fillStyle = '#8fa0c8'; c.beginPath(); c.moveTo(-6, -13); c.quadraticCurveTo(0, -30, -2, -42); c.lineTo(4, -42); c.quadraticCurveTo(4, -28, 8, -13); c.fill(); c.save(); c.translate(2, -72); c.rotate(.22); c.fillStyle = '#ff9d3c'; c.beginPath(); c.moveTo(-8, 26); c.lineTo(0, 44); c.lineTo(8, 26); c.fill(); c.fillStyle = '#e8564a'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 10, 4); c.lineTo(q * 22, 30); c.lineTo(q * 8, 25); c.fill(); } c.fillStyle = '#f6f8fd'; c.beginPath(); c.moveTo(0, -40); c.quadraticCurveTo(24, -8, 12, 28); c.lineTo(-12, 28); c.quadraticCurveTo(-24, -8, 0, -40); c.fill(); c.fillStyle = '#4c68d6'; c.beginPath(); c.moveTo(0, -40); c.quadraticCurveTo(10, -27, 13, -17); c.lineTo(-13, -17); c.quadraticCurveTo(-10, -27, 0, -40); c.fill(); dot(c, 0, -2, 7.5, '#4c68d6'); dot(c, 0, -2, 4.6, '#a9dcff'); c.restore(); };
  const medal = (ribbon, year) => c => { box(c, -30, -104, 60, 104, 4, '#7a4a2e'); box(c, -25, -99, 50, 94, 2, '#fdf6e6'); c.fillStyle = ribbon; c.beginPath(); c.moveTo(-15, -99); c.lineTo(-3, -99); c.lineTo(8, -58); c.lineTo(-3, -56); c.fill(); c.beginPath(); c.moveTo(15, -99); c.lineTo(3, -99); c.lineTo(-8, -58); c.lineTo(3, -56); c.fill(); dot(c, 0, -45, 19, '#d99a2b'); dot(c, 0, -45, 15.5, '#f7c955'); c.fillStyle = '#fff6d8'; star(c, 0, -45, 9.5); c.fillStyle = '#7a4a2e'; c.textAlign = 'center'; c.font = '700 12px "TikTok Sans", sans-serif'; c.fillText(year, 0, -12); };
  const plaque = (color, mark) => c => { base(c, 40); c.fillStyle = color; c.beginPath(); c.moveTo(-23, -74); c.lineTo(0, -84); c.lineTo(23, -74); c.lineTo(23, -38); c.quadraticCurveTo(20, -20, 0, -12); c.quadraticCurveTo(-20, -20, -23, -38); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(-23, -74); c.lineTo(0, -84); c.lineTo(0, -12); c.quadraticCurveTo(-20, -20, -23, -38); c.fill(); c.save(); c.translate(0, -50); mark(c); c.restore(); };
  const W = '#fffaf0', gear = c => { for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); box(c, -3, -16, 6, 8, 1, W); c.restore(); } dot(c, 0, 0, 11, W); dot(c, 0, 0, 4.5, '#d9772f'); }, letter = c => { c.fillStyle = W; c.font = '700 27px "Noto Sans Tamil", "Tamil Sangam MN", Latha, "Nirmala UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('அ', 0, 1); c.textBaseline = 'alphabetic'; };
  const nodes = c => { const P = [[-11, 5], [0, -12], [11, 5], [0, 12]]; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [1, 3]]) line(c, W, 2.6, ...P[a], ...P[b]); for (const q of P) dot(c, ...q, 4, W); }, dial = c => { c.strokeStyle = W; c.lineWidth = 3.4; c.beginPath(); c.arc(0, 2, 13, Math.PI * .85, Math.PI * 2.15); c.stroke(); line(c, W, 3, 0, 2, 6, -6); dot(c, 0, 2, 3, W); }, book = c => { c.fillStyle = W; c.beginPath(); c.moveTo(0, -7); c.lineTo(-16, -11); c.lineTo(-16, 8); c.lineTo(0, 12); c.lineTo(16, 8); c.lineTo(16, -11); c.fill(); line(c, '#3f8f63', 2, 0, -6, 0, 11); };
  const LIST = [['Galactic Problem Solver', 'NASA Space Apps 2026', rocket, 0], ['Director’s List, Apr – Sep 2023', 'Director’s List 2023', medal('#d8434e', '2023'), 0], ['SINDA Excellence Award 2025', 'SINDA Excellence 2025', cup, 0], ['Director’s List, Oct 2023 – Mar 2024', 'Director’s List 2024', medal('#3f74b8', '2024'), 0],
    ['Young Engineer Award', 'Young Engineer Award', plaque('#e08a3c', gear), 1], ['Honours Day, 1st in Tamil', '1st in Tamil, 2022', plaque('#9a5cc4', letter), 1], ['AI Fluency: Framework & Foundations', 'AI Fluency', plaque('#3f8fc8', nodes), 1], ['Internship Testimonial', 'Internship testimonial', plaque('#cf5480', dial), 1], ['School Testimonial', 'School testimonial', plaque('#4fa574', book), 1]].map(([title, name, draw, row]) => ({title, name, draw, row, hop: 0, show: 0}));
  let turn = -1; const open = q => document.querySelector(`.zoom[data-title="${CSS.escape(q.title)}"]`)?.click();
  const at = (s, i) => { const u = clamp(Math.min(s.bw / 470, s.bh / 420), .62, 1.2), top = i < 4, n = top ? 4 : 5, k = top ? i : i - 4; return {u, x: s.x + s.bw * (k + .5) / n, y: s.y + s.bh * (top ? .5 : .88), z: u * (top ? 1.12 : 1)}; };
  return {
    keys: LIST.map(q => ({name: 'Open ' + q.name, press: () => open(q)})),
    hot: s => LIST.map((q, i) => { const {x, y, z} = at(s, i); return {x, y: y - 48 * z, r: 42 * z, tall: 1.35, press: () => { q.hop = 1; open(q); }}; }),
    // One at a time takes a small bow.
    demo() { turn = (turn + 1) % LIST.length; LIST[turn].hop = 1; LIST[turn].bow = 2.2; }, every: 2.9, after: 1.6,
    draw(c, s) {
      const {t, dt} = s;
      backdrop(c, s, 'wall', c => {
        const g = c.createLinearGradient(0, 0, 0, s.h); g.addColorStop(0, '#f6cfc4'); g.addColorStop(1, '#fbe3cd'); c.fillStyle = g; c.fillRect(0, 0, s.w, s.h); for (let x = 0; x < s.w; x += 58) { c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(x, 0, 29, s.h); }
        const {u} = at(s, 0); for (const i of [0, 4]) { const y = at(s, i).y, x0 = s.x - 16, w = s.bw + 32; c.fillStyle = 'rgba(120,60,40,.13)'; c.fillRect(x0 + 8, y + 17, w - 4, 16 * u); for (const x of [x0 + w * .12, x0 + w * .88]) { c.fillStyle = '#7a4a2e'; c.beginPath(); c.moveTo(x - 6, y + 12); c.lineTo(x + 6, y + 12); c.lineTo(x + 6, y + 40 * u); c.quadraticCurveTo(x - 6, y + 30 * u, x - 6, y + 12); c.fill(); } box(c, x0, y, w, 16, 3, '#a9683f'); box(c, x0, y, w, 5, 2, '#c98a58'); }
        // The far wall: a window with blossom outside, hidden behind the title on narrow screens.
        const wx = s.x * .1 - 30; if (s.w > 1000) { box(c, wx, 150, 170, 230, 4, '#fff8ec'); box(c, wx + 11, 161, 148, 208, 2, '#a9d6f2'); c.save(); c.beginPath(); c.rect(wx + 11, 161, 148, 208); c.clip(); puff(c, wx + 60, 215, .5, '#fff'); tree(c, wx + 115, 390, 1.7, '#f29bb8', '#f7b5ca', '#fcd2de'); c.restore(); box(c, wx + 81, 161, 8, 208, 0, '#fff8ec'); box(c, wx + 11, 258, 148, 8, 0, '#fff8ec'); box(c, wx - 12, 376, 194, 12, 3, '#fff8ec'); }
      });
      LIST.forEach((q, i) => {
        const {x, y, z} = at(s, i), near = s.near(i), k = s.pop(.15 + i * .09, .85 + i * .09); q.hop = Math.max(0, q.hop - dt * 1.5); q.bow = Math.max(0, (q.bow || 0) - dt);
        const on = near > .75 || q.bow > 0; q.show += ((on ? 1 : 0) - q.show) * Math.min(1, dt * 9); const jump = Math.sin(clamp(1 - q.hop) * Math.PI) * (q.hop ? 17 : 0), w = 1 + near * .06;
        glow(c, x, y - 52 * z, 88 * z, 'rgba(255,246,205,.95)', q.show * .85); c.fillStyle = `rgba(80,40,20,${.24 - jump * .006})`; c.beginPath(); c.ellipse(x, y + 1, 27 * z, 4, 0, 0, TAU); c.fill();
        c.save(); c.translate(x, y - jump + (1 - k) * -60); c.globalAlpha = clamp(k * 2); c.rotate(Math.sin(q.hop * 13) * q.hop * .07); c.scale(z * w, z * w); q.draw(c);
        // A band of light runs across it.
        if (q.hop > 0) { const v = 1 - q.hop; c.globalAlpha = Math.sin(v * Math.PI) * .9; const px = mix(-22, 24, v), py = mix(-30, -88, v); c.fillStyle = '#fff'; c.beginPath(); for (let n = 0; n < 8; n++) { const m = n % 2 ? 2.6 : 12; c.lineTo(px + Math.cos(n * Math.PI / 4) * m, py + Math.sin(n * Math.PI / 4) * m); } c.fill(); } c.restore(); c.globalAlpha = 1;
      });
      LIST.forEach((q, i) => { if (q.show > .04) { const {x, y, z} = at(s, i); tag(c, s, x, y + 32, q.name, {size: 16, k: spring(q.show), turn: 0}); } });
      const now = LIST.find(q => q.bow > 0 && q.show > .5); if (now) s.say('');
    }
  };
}

// ---- All projects: one rope of lanterns over a lake in autumn. Each lantern is a real link laid over the picture.
// Searching or filtering puts out the ones that do not fit.
const POSTS = [[1242, 219], [2467, 219]], SLUGS = ['outpost-07', 'machine-learning', 'road-safety', 'cloud-computing', 'data-engineering', 'iot-sustainable-living', 'engineering-exploration'];
const HUES = ['255,157,60', '255,111,125', '255,197,61', '255,122,74', '255,176,92', '232,208,106', '255,143,107'], SHORE = 566, UNIT = 158, PALE = ['#e8642c', '#f2a23a', '#cf3a24', '#f6c24d'];
const range = (c, base, high, color, k, shift) => { c.fillStyle = color; c.beginPath(); c.moveTo(-900, 900); for (let x = -900; x <= 3800; x += 24) c.lineTo(x, base - (Math.sin(x * .0021 * k + shift) * .6 + Math.sin(x * .0057 * k + shift * 2) * .4) * high); c.lineTo(3800, 900); c.fill(); };
function lake() {
  const links = SLUGS.map(slug => document.querySelector(`[data-lamp="${slug}"]`)), lamps = SLUGS.map((slug, i) => ({slug, i, a: 0, v: 0, lit: 0, big: 0, drop: i % 2 ? 62 : 22, x: 0, y: 0})), rings = [], r = seeded(4);
  const leaves = Array.from({length: 22}, (_, i) => ({x: r() * 2880, y: r() * 560, land: 590 + r() * 250, v: 34 + r() * 30, p: r() * 9, c: PALE[i % 4], s: 7 + r() * 7, down: 0}));
  const mirror = document.createElement('canvas'), m = mirror.getContext('2d'); let pull = 0;
  const rope = u => { const sag = 74 + pull * 4; return [mix(POSTS[0][0], POSTS[1][0], u), POSTS[0][1] + 4 + sag * 4 * u * (1 - u)]; };
  const hang = q => rope(.09 + q.i * .1367);
  // The picture is drawn on a sheet 2880 wide and 860 high; v says where that sheet lies on the page.
  // Every lantern is painted once, lit and unlit, as soon as its file is here.
  const paintLamp = (image, filter) => { const el = document.createElement('canvas'), g = el.getContext('2d'); el.width = 342; el.height = 708; g.filter = filter; g.drawImage(image, 0, 0, 342, 708); return el; }, lit = {}, unlit = {};
  const ready = Promise.all(SLUGS.map(async slug => { const image = new Image(); image.src = new URL(`../assets/lamps/${slug}.svg`, import.meta.url).href; try { await image.decode(); } catch { await new Promise(done => { if (image.complete) done(); else image.onload = image.onerror = done; }); } if (image.naturalWidth) { lit[slug] = paintLamp(image, 'none'); unlit[slug] = paintLamp(image, 'saturate(.35) brightness(.62)'); } }));
  const v = {w: 0, h: 0};
  const lay = s => {
    if (v.w !== s.w || v.h !== s.h) {
      const small = s.w < 768, x0 = small ? 0 : s.x - 26, room = small ? s.w : s.w - x0 - Math.min(26, (s.w - x0) * .04); let k = Math.min(room / 1320, (small ? s.bh + 60 : s.h) / 870);
      // Nothing left of 1270 may hide behind the title, and the sheet always reaches both edges.
      const x = small ? s.w / 2 : Math.max(x0 + Math.min(room / 2, s.bw * .72 + 40), x0 + 26 + 584 * k); k = Math.max(k, x / 1854, (s.w - x) / 1026) + .002;
      Object.assign(v, {w: s.w, h: s.h, scale: k, ox: x - 1854 * k, oy: s.h - 860 * k}); Object.assign(v, {l: -v.ox / k, r: (s.w - v.ox) / k, top: -v.oy / k});
      for (const q of lamps) { const a = links[q.i], [x, y] = hang(q); if (a) a.style.cssText = `left:${(v.ox + x * v.scale).toFixed(1)}px;top:${(v.oy + (y + q.drop + 74) * v.scale).toFixed(1)}px;width:${(150 * v.scale).toFixed(1)}px;height:${(230 * v.scale).toFixed(1)}px`; }
    }
    return Object.assign(v, {t: s.t, dt: s.dt, still: s.still, over: s.over, in: s.in, dx: (s.dx || 0) / v.scale, mx: (s.mx - v.ox) / v.scale, my: (s.my - v.oy) / v.scale});
  };
  return {
    ready,
    demo() { rings.push({x: 1400 + Math.random() * 900, y: 640 + Math.random() * 160, t: 0, big: 1}); }, every: 3, after: 2,
    hot: s => { lay(s); return v.my > 600 && s.over ? [{x: s.mx, y: s.my, r: 40, quiet: true, press: () => rings.push({x: v.mx, y: v.my, t: 0, big: 1.5})}] : []; },
    draw(c, page) {
      const s = lay(page); c.translate(v.ox, v.oy); c.scale(v.scale, v.scale);
      const wide = s.r - s.l; for (const [a, y, k, v] of [[.08, 60, 1.2, 8], [.36, 150, .8, 6], [.62, 30, 1, 9], [.92, 130, .9, 7]]) { c.globalAlpha = .8; puff(c, s.l - 200 + (a * wide + s.t * v) % (wide + 400), Math.max(s.top + 130, y), k * 1.2, '#fff'); } c.globalAlpha = 1;
      c.save(); c.scale(1 / v.scale, 1 / v.scale); c.translate(-v.ox, -v.oy); backdrop(c, page, 'lake', c => {
        c.translate(v.ox, v.oy); c.scale(v.scale, v.scale); const r = seeded(17);
      range(c, 430, 90, '#d99a92', .8, 2); range(c, 500, 50, '#c47f78', 1.2, .5); c.fillStyle = '#d9a95a'; c.fillRect(v.l, 520, v.r - v.l, 50);
      const TREES = [['#d9622b', '#ec8a35'], ['#c8402a', '#e0632f'], ['#e3a534', '#f2c552'], ['#cf5530', '#ee9440']];
      for (let i = 0; i < 38; i++) { const x = i * 78 + r() * 40, z = .9 + r() * .7, [a, b] = TREES[i % 4]; line(c, '#6d4427', 8 * z, x, 552, x, 505); dot(c, x - 25 * z, 500, 27 * z, a); dot(c, x + 25 * z, 498, 28 * z, a); dot(c, x, 478, 35 * z, b); }
      const g = c.createLinearGradient(0, 560, 0, 880); g.addColorStop(0, '#c08a86'); g.addColorStop(.35, '#8a84ae'); g.addColorStop(1, '#5d6b9c'); c.fillStyle = g; c.fillRect(v.l, 562, v.r - v.l, 340); c.globalAlpha = .3; for (let i = 0; i < 38; i++) { c.fillStyle = TREES[i % 4][0]; c.beginPath(); c.ellipse(i * 78 + 20, 585, 40, 24, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
      for (const [x, y] of POSTS) { c.fillStyle = '#6d4427'; c.beginPath(); c.roundRect(x - 8, y, 16, 476, 5); c.fill(); c.fillStyle = 'rgba(255,220,180,.25)'; c.fillRect(x - 6, y + 4, 4, 460); c.fillStyle = '#e0912f'; c.beginPath(); c.arc(x, y - 4, 12, 0, TAU); c.fill(); }
      for (let i = 0; i < 30; i++) { const x = 380 + r() * 420, h = 60 + r() * 90, y = 800 + r() * 50; c.strokeStyle = '#a58a3f'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - h * .6, x, y - h); c.stroke(); if (i % 2) { c.fillStyle = '#7a4a26'; c.beginPath(); c.roundRect(x - 5, y - h - 4, 10, 26, 5); c.fill(); } }
      }); c.restore();
      const r = seeded(18); for (let i = 0; i < 26; i++) { const x = r() * 2880, y = 600 + r() * 240, w = 40 + r() * 90; c.globalAlpha = .18; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x + Math.sin(s.t * .8 + i) * 9, y, w, 3.4, 2); c.fill(); } c.globalAlpha = 1;
      const {t, dt} = s; pull += (Math.sin(t * .6) - pull) * dt;
      const H = 420, W = (s.r - s.l) * .5; if (mirror.width !== Math.ceil(W)) { mirror.width = Math.ceil(W); mirror.height = H * .5; } m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, mirror.width, mirror.height);
      for (const q of lamps) {
        const a = links[q.i], [x, y] = hang(q), dim = a?.classList.contains('is-dim'), hover = a && (a.classList.contains('is-lit') || a.matches(':hover, :focus-visible')), born = s.in(.25 + q.i * .16, 1 + q.i * .16);
        q.lit += ((dim ? 0 : 1) * born - q.lit) * Math.min(1, dt * 5); q.big += ((hover ? 1 : 0) - q.big) * Math.min(1, dt * 11);
        // They hang still; only a passing hand sets one swinging.
        const d = Math.hypot(s.mx - x, s.my - (y + q.drop + 110)); if (s.over && d < 130) q.v += clamp(s.dx, -30, 30) * .0016; q.v += (-q.a * 13 - q.v * 1.5) * dt; q.a = clamp(q.a + q.v * dt, -.34, .34); if (s.still) q.a = 0;
        q.turn = q.a + Math.sin(t * .8 + q.i * 1.3) * .012; q.x = x; q.y = y;
      }
      const put = (g, q, bright, image = lit[q.slug]) => { if (!image) return; const w = 171, h = 354, k = 1 + q.big * .1; g.save(); g.translate(q.x, q.y); g.rotate(q.turn); g.scale(k, k); g.beginPath(); g.rect(-w, 0, w * 2, 600); g.clip(); g.filter = 'none'; g.globalAlpha = bright; g.drawImage(image, -w / 2, q.drop + 105 - h * .655, w, h); g.restore(); };
      // ---- the water: the lanterns upside down, broken into moving strips, with their light spread under them
      m.setTransform(.5, 0, 0, -.5 * .62, -s.l * .5, .5 * .62 * 700 - 6); for (const q of lamps) if (q.lit > .02) put(m, q, .2 + .8 * q.lit);
      c.save(); c.beginPath(); c.rect(s.l, 560, s.r - s.l, 320); c.clip(); const strip = 6; for (let i = 0; i < mirror.height * 2 / strip; i++) { const sy = i * strip * .5, wy = SHORE + 14 + i * strip, k = i / (mirror.height * 2 / strip), off = Math.sin(t * 1.9 + i * .62) * (1.4 + k * 8) + Math.sin(t * 1.1 - i * .23) * k * 5; c.globalAlpha = .62 - k * .34; c.drawImage(mirror, 0, sy, mirror.width, strip * .5, s.l + off, wy, s.r - s.l, strip + .5); } c.restore(); c.globalAlpha = 1;
      for (const q of lamps) if (q.lit > .02) for (let i = 0; i < 9; i++) { const y = SHORE + 22 + i * 31, w = (46 + i * 13) * (.75 + .25 * Math.sin(t * 2.2 + i * 1.7 + q.i)), x = q.x + Math.sin(t * 1.4 + i * 1.2 + q.i) * (3 + i * 2); c.save(); c.translate(x, y); c.scale(1, .13); glow(c, 0, 0, w, `rgba(${HUES[q.i]},.95)`, (.62 - i * .045) * q.lit * (1 + q.big * .6)); c.restore(); }
      // ---- leaves: down through the air, then afloat for a while
      for (const l of leaves) {
        if (!l.down) { l.y += l.v * dt; l.x += (Math.sin(t * 1.3 + l.p) * 34 + 12) * dt; if (l.y > l.land) { l.down = .001; if (l.x > s.l && l.x < s.r && rings.length < 9) rings.push({x: l.x, y: l.y, t: 0, big: .45}); } }
        else { l.down += dt / 9; l.x += 5 * dt; if (l.down >= 1) { l.down = 0; l.y = Math.max(0, s.top) + 60 + l.p * 12; l.x = mix(s.l, s.r, (l.p * 97.3 + t * .13) % 1); } }
        const up = l.y / l.land; c.save(); c.translate(l.x, l.y); c.globalAlpha = l.down ? clamp((1 - l.down) * 4) : clamp((l.y - s.top - 60) / 120); if (l.down) c.scale(1, .34); c.rotate(l.p + (l.down ? l.down * 1.5 : t * 1.1)); if (!l.down) c.scale(1, .35 + .65 * Math.abs(Math.cos(t * 1.7 + l.p))); const z = l.s * (.7 + up * .5); c.fillStyle = l.c; c.beginPath(); c.moveTo(-z, 0); c.quadraticCurveTo(-z * .2, -z * .95, z, 0); c.quadraticCurveTo(-z * .2, z * .95, -z, 0); c.fill(); c.strokeStyle = 'rgba(110,30,10,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-z * 1.3, 0); c.lineTo(z * .8, 0); c.stroke(); c.restore();
      }
      c.globalAlpha = 1;
      for (let i = rings.length; i--;) { const q = rings[i]; q.t += dt / 2.1; if (q.t >= 1) { rings.splice(i, 1); continue; } const near = clamp((q.y - SHORE) / 290, .15, 1); for (let n = 0; n < 3; n++) { const k = clamp(q.t * 1.35 - n * .14); if (k <= 0 || k >= 1) continue; c.globalAlpha = (1 - k) * .75; c.strokeStyle = n % 2 ? '#ffe0b8' : '#fff8ee'; c.lineWidth = 2.6 * (1 - k * .5); c.beginPath(); c.ellipse(q.x, q.y, 130 * k * q.big * near, 34 * k * q.big * near, 0, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
      // ---- the rope, twisted, and the lanterns on it
      for (const [w, color] of [[7, '#5d3a1e'], [4.4, '#b98a52']]) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(...rope(i / 40)); c.stroke(); } c.setLineDash([3, 6]); c.strokeStyle = 'rgba(80,46,20,.7)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(...rope(i / 40)); c.stroke(); c.setLineDash([]);
      for (const q of lamps) {
        const flick = .93 + .07 * Math.sin(t * 7 + q.i * 2) * Math.sin(t * 3.1 + q.i), cx = q.x - Math.sin(q.turn) * (q.drop + 105), cy = q.y + Math.cos(q.turn) * (q.drop + 105);
        glow(c, cx, cy, 150 + q.big * 50, `rgba(${HUES[q.i]},.85)`, q.lit * flick * (.62 + q.big * .3)); put(c, q, 1); if (q.lit < .98) put(c, q, 1 - q.lit, unlit[q.slug]); if (q.lit > .05) glow(c, cx, cy + 14, 66, 'rgba(255,248,205,.95)', q.lit * flick * (.32 + q.big * .35));
      }
    }
  };
}

// ---- paper scraps
const PAPERS = ['#ff8fb4', '#ffd45e', '#7cc6ff', '#ffffff', '#9fdc7f', '#c9a2ff'];
export const throwPaper = (bits, x, y, n, force = 1) => { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = (240 + Math.random() * 460) * force; bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 5 + Math.random() * 8, c: PAPERS[i % 6], r: Math.random() * 6, w: 4 + Math.random() * 8, t: 0}); } };
export const flyPaper = (c, bits, dt, floor) => { for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; b.vy += 520 * dt; b.vx *= Math.exp(-dt * 1.1); b.vy *= Math.exp(-dt * 1.05); b.x += (b.vx + Math.sin(b.t * 5 + b.r) * 34) * dt; b.y += b.vy * dt; if (b.y > floor) { bits.splice(i, 1); continue; } c.save(); c.translate(b.x, b.y); c.rotate(b.r + b.t * b.w * .5); c.scale(1, Math.cos(b.t * b.w)); c.fillStyle = b.c; c.fillRect(-b.s / 2, -b.s * .32, b.s, b.s * .64); c.restore(); } };
/** A small burst over any element, used when a certificate is opened. */
export function confetti(parent, x, y, n = 60) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), r = Math.min(devicePixelRatio || 1, 1.5), bits = [];
  canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9;pointer-events:none;max-width:none';
  canvas.width = innerWidth * r; canvas.height = innerHeight * r; parent.append(canvas); throwPaper(bits, x, y, n, .9);
  let last = 0;
  const step = now => { const dt = Math.min(.04, last ? (now - last) / 1000 : 0); last = now; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight); flyPaper(c, bits, dt, innerHeight + 20); if (bits.length && canvas.isConnected) requestAnimationFrame(step); else canvas.remove(); };
  requestAnimationFrame(step);
}

const SCENES = {'all-projects': lake, certificates: awards, 'outpost-07': outpost, 'machine-learning': voice, 'road-safety': road, 'cloud-computing': music, 'data-engineering': worker, 'iot-sustainable-living': house, 'engineering-exploration': wheel, internship: meters};

/**
 * Runs the page's scene. A scene has draw(c, s) and says what can be touched:
 *   hot(s)   round spots: {x, y, r, press, quiet}. They glow as the pointer nears and, until someone has had a go, one sparkles now and then.
 *   grab(s)  one thing to drag: {x, y, r, move, drop}
 *   demo()   what the scene does by itself while nobody is touching it; wander(dt) moves the thing you could drag
 *   keys, slider   the same things for keyboards and screen readers
 * In draw, s.in(a, b) and s.pop(a, b) run from 0 to 1 between those seconds after the page came into view.
 */
export function playScene(still, clear = Promise.resolve(), signal) {
  const make = SCENES[document.body.dataset.page], title = document.querySelector('.title'), show = document.querySelector('.show'), canvas = document.querySelector('.stage'), site = window.siteTier, storm = window.leafStorm;
  if (!make || !canvas) return;
  const scene = make(), c = canvas.getContext('2d'), said = document.createElement('p');
  // Every scene plays by itself until someone takes over. Only the internship page also rings what can be touched.
  const lively = document.body.dataset.page === 'internship';
  let started = still.matches ? -99 : null, idle = 0, used = 0, held = null, demoAt = scene.after || 5, nears = [], grabNear = 0, spots = [], seen = true, frame = 0, last = 0, calm = 0, half = false;
  const watch = site.watch();
  const s = {
    t: 0, dt: 0, mx: -1e4, my: -1e4, over: false, still: still.matches, age: 0, calm: 0,
    in: (a, b) => ease(clamp((s.age - a) / (b - a))), pop: (a, b) => spring((s.age - a) / (b - a)),
    near: i => i === 'grab' ? (held ? 1 : grabNear) : nears[i] || 0,
    say: text => { if (text && said.textContent !== text && performance.now() - (s.spoke || -9e3) > 900) { said.textContent = text; s.spoke = performance.now(); } }
  };
  const touched = () => { idle = 0; used++; demoAt = (scene.after || 5) + 6; };

  // Out of sight, but there for a keyboard or a screen reader.
  const keys = document.createElement('div'); keys.className = 'show-keys';
  if (scene.slider) { const {name, min, max, step, value, input} = scene.slider, label = document.createElement('label'), range = Object.assign(document.createElement('input'), {type: 'range', min, max, step, value}); range.addEventListener('input', () => { touched(); input(range.value); kick(); }); label.append(name, range); keys.append(label); }
  for (const b of scene.keys || []) { const el = document.createElement('button'); el.type = 'button'; el.textContent = b.name; el.addEventListener('click', () => { touched(); b.press(s); kick(); }); keys.append(el); }
  said.className = 'sr'; said.setAttribute('role', 'status'); show.append(keys, said);

  const size = () => { const r = site.ratio(innerWidth < 768 ? 2 : 1.75), a = title.getBoundingClientRect(), b = show.getBoundingClientRect(); s.w = a.width; s.h = a.height; s.x = b.left - a.left; s.y = b.top - a.top; s.bw = b.width; s.bh = b.height; canvas.width = s.w * r; canvas.height = s.h * r; c.setTransform(r, 0, 0, r, 0, 0); paint(); };
  const spark = (x, y, r, k) => {
    for (const lag of [0, .38]) { const q = clamp((k - lag) / .62); if (q <= 0 || q >= 1) continue; c.globalAlpha = Math.sin(q * Math.PI) * .55; c.strokeStyle = '#fffaf0'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, r * (.72 + q * .5), 0, TAU); c.stroke(); }
    const q = Math.sin(clamp(k * 1.3) * Math.PI), a = 7 * q; c.globalAlpha = q; c.save(); c.translate(x + r * .74, y - r * .74); c.rotate(k * 1.4); c.fillStyle = '#fff7cf'; c.beginPath(); for (let i = 0; i < 8; i++) { const m = i % 2 ? a * .28 : a * 1.5; c.lineTo(Math.cos(i * Math.PI / 4) * m, Math.sin(i * Math.PI / 4) * m); } c.fill(); c.restore(); c.globalAlpha = 1;
  };
  const hit = p => p && Math.abs(s.mx - p.x) < p.r && Math.abs(s.my - p.y) < p.r * (p.tall || 1);
  const paint = () => {
    if (!s.w) return;
    c.clearRect(0, 0, s.w, s.h); c.globalAlpha = 1; c.save(); scene.draw(c, s); c.restore(); s.dx = 0;
    spots = scene.hot?.(s) || []; const grab = scene.grab?.(s), k = Math.min(1, s.dt * 9);
    spots.forEach((p, i) => { const d = Math.hypot(s.mx - p.x, (s.my - p.y) / (p.tall || 1)); nears[i] = mix(nears[i] || 0, s.over ? clamp(1.7 - d / p.r) : 0, k || 1); });
    grabNear = mix(grabNear, grab && s.over ? clamp(1.8 - Math.hypot(s.mx - grab.x, s.my - grab.y) / grab.r) : 0, k || 1);
    // Someone who has found one thing needs less telling about the rest.
    calm = s.calm = Math.min(1, used * .34);
    if (lively && !s.still && s.age > 2 && !held) {
      const list = [...spots.filter(p => !p.quiet), ...(grab ? [grab] : [])], beat = 2.7 + calm * 6, turn = Math.floor(s.t / beat), at = s.t % beat / 1.5;
      if (list.length && at < 1 && idle > 1.2) { const p = list[turn * 3 % list.length]; spark(p.x, p.y, Math.min(p.r, 60), at); }
    }
    title.style.cursor = held ? 'grabbing' : s.over && hit(grab) ? 'grab' : s.over && spots.some(hit) ? 'pointer' : '';
  };
  const tick = now => {
    frame = 0;
    if (site.level > 1 && (half = !half)) return wake();
    if (s.age > 1) watch(now - last);
    s.dt = Math.min(.05, (now - last) / 1000); last = now; s.t += s.dt; if (started !== null) s.age += s.dt;
    if (s.age > 1.6 && !held) { idle += s.dt; if (idle > (used ? 5 : .5)) scene.wander?.(s.dt); if ((demoAt -= s.dt) < 0) { demoAt = scene.every || 6; scene.demo?.(s); } }
    paint(); wake();
  };
  const wake = () => { if (!frame && seen && !signal?.aborted && !document.hidden && !storm.leaving && !s.still) { if (performance.now() - last > 200) last = performance.now(); frame = requestAnimationFrame(tick); } };
  // Without motion the picture only changes when someone uses it.
  const kick = () => { if (s.still) for (let i = 0; i < 40; i++) { s.dt = .05; s.t += .05; paint(); } };
  const move = e => { const a = title.getBoundingClientRect(), x = e.clientX - a.left; s.dx = x - s.mx; if (Math.abs(s.dx) > 300) s.dx = 0; s.mx = x; s.my = e.clientY - a.top; s.over = true; };
  const away = e => e.target.closest('.title-paper, a, button, label, input');
  title.addEventListener('pointermove', e => { move(e); if (held) { held.move(); kick(); } }, {passive: true});
  title.addEventListener('pointerleave', () => { if (held) return; s.over = false; s.mx = s.my = -1e4; });
  title.addEventListener('pointerdown', e => {
    if (e.button || away(e)) return; move(e); const grab = scene.grab?.(s);
    if (hit(grab)) { held = grab; touched(); title.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  // A finger that starts on the thing you drag moves that thing, not the page.
  title.addEventListener('touchstart', e => { if (!away(e)) { move(e.touches[0]); if (hit(scene.grab?.(s))) e.preventDefault(); } }, {passive: false});
  for (const type of ['pointerup', 'pointercancel']) title.addEventListener(type, e => { if (!held) return; held.drop?.(); held = null; s.dropped = performance.now(); if (e.pointerType === 'touch') { s.over = false; s.mx = s.my = -1e4; } kick(); });
  title.addEventListener('click', e => {
    if (away(e) || performance.now() - (s.dropped || 0) < 80) return; move(e);
    { const p = (scene.hot?.(s) || []).filter(hit).sort((a, b) => Math.hypot(s.mx - a.x, s.my - a.y) - Math.hypot(s.mx - b.x, s.my - b.y))[0]; if (p) { touched(); p.press(); } }
    if (e.pointerType === 'touch') { s.over = false; } kick();
  });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(title); for (const type of ['visibilitychange', 'leaf-part']) document.addEventListener(type, wake, {signal}); still.addEventListener('change', () => { s.still = still.matches; s.age = 99; wake(); }, {signal});
  if (s.still) s.age = 99;
  document.addEventListener('tier-change', size, {signal});
  clear.then(() => { started = performance.now(); });
  new ResizeObserver(size).observe(title); document.fonts.ready.then(paint); scene.ready?.then(paint); title.classList.add('is-set'); wake();
  if (new URLSearchParams(location.search).has('step')) window.stageStep = (time, x, y) => { cancelAnimationFrame(frame); seen = false; frame = 1; started = 0; if (x !== undefined) { s.mx = x; s.my = y; s.over = x > -1e3; } for (let i = 0; i < Math.round(time * 30); i++) { s.dt = 1 / 30; s.t += s.dt; s.age += s.dt; if (s.age > 1.6) { idle += s.dt; if (idle > .5) scene.wander?.(s.dt); if ((demoAt -= s.dt) < 0) { demoAt = scene.every || 6; scene.demo?.(s); } } paint(); } return {l: 0, r: s.w, top: 0, scale: 1}; };
}
