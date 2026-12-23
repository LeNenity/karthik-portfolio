// The end of every page: a stone bridge, and a little train that carries the projects across it.
import {PROJECTS} from './projects.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647;
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const line = (c, color, width, ...p) => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
/** Draws once, at the size it will be shown, so each frame only has to place it. */
const sprite = (w, h, scale, draw) => { const el = document.createElement('canvas'), c = el.getContext('2d'); el.width = Math.ceil(w * scale); el.height = Math.ceil(h * scale); c.scale(scale, scale); draw(c); return Object.assign(el, {w, h}); };

// Everything on wheels stands on y = 0 and is drawn in its own units, engine first, facing right.
const ENGINE = 176, TENDER = 74, CAR = 104, GAP = 12;
const wheel = (r, spokes, scale, rim = '#8f2f22') => sprite(r * 2 + 4, r * 2 + 4, scale, c => {
  c.translate(r + 2, r + 2); dot(c, 0, 0, r, '#2b2322'); dot(c, 0, 0, r * .82, rim); dot(c, 0, 0, r * .66, '#3a2b28');
  for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; line(c, rim, r * .15, 0, 0, Math.cos(a) * r * .7, Math.sin(a) * r * .7); }
  dot(c, 0, 0, r * .24, '#d79a3a');
});
const engine = (scale, night) => sprite(ENGINE + 12, 128, scale, c => {
  c.translate(4, 122);
  const red = '#b23d2b', dark = '#7e2519', gold = '#dca545', iron = '#362c2c';
  box(c, 6, -34, 150, 12, 3, iron); box(c, 8, -36, 148, 5, 2, gold);
  // Boiler, with bands and a rounded top light.
  const g = c.createLinearGradient(0, -78, 0, -34); g.addColorStop(0, '#d8644c'); g.addColorStop(.35, red); g.addColorStop(1, dark); box(c, 48, -77, 94, 43, 12, g); for (const x of [66, 92, 118]) { c.fillStyle = gold; c.fillRect(x, -77, 3.5, 43); }
  c.fillStyle = 'rgba(255,240,215,.35)'; c.beginPath(); c.roundRect(56, -72, 78, 5, 3); c.fill();
  box(c, 134, -80, 15, 48, 6, iron); dot(c, 149, -56, 13, '#4a3d3b'); dot(c, 149, -56, 9, iron); dot(c, 152, -56, 2.6, gold);
  // Cab.
  box(c, 8, -100, 48, 66, 4, red); box(c, 8, -46, 48, 12, 2, dark); box(c, 16, -90, 15, 24, 3, night ? '#ffe39a' : '#bfe0ee'); box(c, 36, -90, 13, 24, 3, night ? '#ffe39a' : '#bfe0ee'); c.fillStyle = iron; c.beginPath(); c.moveTo(0, -98); c.quadraticCurveTo(32, -114, 66, -98); c.lineTo(66, -94); c.lineTo(0, -94); c.fill();
  // Chimney, dome, whistle, lamp, cow-catcher.
  c.fillStyle = iron; c.beginPath(); c.moveTo(124, -76); c.lineTo(126, -96); c.lineTo(119, -112); c.lineTo(145, -112); c.lineTo(138, -96); c.lineTo(140, -76); c.fill(); box(c, 117, -116, 30, 6, 3, gold);
  c.fillStyle = gold; c.beginPath(); c.arc(93, -77, 11, Math.PI, 0); c.fill(); box(c, 80, -79, 26, 4, 2, '#b67f2b'); box(c, 70, -90, 4, 14, 2, gold); dot(c, 72, -91, 3.4, gold);
  box(c, 143, -86, 13, 12, 3, gold); dot(c, 156, -80, 5.4, '#fff3bd');
  c.fillStyle = dark; c.beginPath(); c.moveTo(150, -30); c.lineTo(174, -3); c.lineTo(146, -3); c.fill(); for (let i = 0; i < 4; i++) line(c, gold, 1.6, 152 + i * 1.5, -26, 150 + i * 6.5, -4);
  box(c, 0, -30, 8, 6, 2, iron);
});
const tender = scale => sprite(TENDER + 8, 84, scale, c => {
  c.translate(4, 78); box(c, 0, -28, TENDER, 10, 3, '#362c2c'); box(c, 3, -58, TENDER - 6, 32, 4, '#b23d2b'); box(c, 3, -42, TENDER - 6, 4, 0, '#dca545');
  const r = seeded(9); for (let i = 0; i < 22; i++) dot(c, 10 + r() * (TENDER - 20), -58 - r() * 8 * Math.sin(i / 22 * Math.PI) , 4 + r() * 4, ['#2c2625', '#3d3533', '#221d1c'][i % 3]);
});
const carriage = (p, scale) => sprite(CAR + 8, 112, scale, c => {
  c.translate(4, 106);
  box(c, 0, -28, CAR, 10, 3, '#362c2c'); box(c, 4, -46, CAR - 8, 20, 4, p.ink); box(c, 4, -40, CAR - 8, 3.5, 0, 'rgba(255,236,190,.75)');
  // An open wagon with a curved roof, and the project's lantern hanging under it.
  for (const x of [9, CAR - 14]) box(c, x, -92, 5, 48, 1, '#6b4326');
  c.fillStyle = p.ink; c.beginPath(); c.moveTo(-2, -90); c.quadraticCurveTo(CAR / 2, -110, CAR + 2, -90); c.lineTo(CAR + 2, -85); c.lineTo(-2, -85); c.fill(); c.fillStyle = 'rgba(255,240,210,.28)'; c.beginPath(); c.moveTo(4, -91); c.quadraticCurveTo(CAR / 2, -107, CAR - 4, -91); c.quadraticCurveTo(CAR / 2, -102, 4, -91); c.fill();
  const x = CAR / 2, y = -65, glow = c.createRadialGradient(x, y, 2, x, y, 42); glow.addColorStop(0, 'rgba(255,214,120,.75)'); glow.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = glow; c.fillRect(12, -88, CAR - 24, 46);
  line(c, '#6b4326', 1.4, x, -86, x, -82); const body = c.createRadialGradient(x, y + 2, 2, x, y, 21); body.addColorStop(0, '#fff4c8'); body.addColorStop(.55, p.color); body.addColorStop(1, p.ink); c.fillStyle = body; c.beginPath(); c.ellipse(x, y, 21, 17, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(90,36,8,.35)'; c.lineWidth = .8; for (const k of [-.6, -.25, .1, .45, .75]) { c.beginPath(); c.ellipse(x, y + k * 17, 21 * Math.sqrt(1 - k * k), 2, 0, 0, Math.PI); c.stroke(); }
  box(c, x - 9, y - 19, 18, 4, 1.5, '#43210f'); box(c, x - 9, y + 15, 18, 4, 1.5, '#43210f');
  c.save(); c.translate(x - 12, y - 12); c.strokeStyle = '#3a1206'; c.lineWidth = 2.1; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(p.mark)); c.restore();
});
const puffs = (scale, night) => [3, 11, 29].map(n => sprite(64, 64, scale, c => {
  const r = seeded(n * 97), lumps = Array.from({length: 9}, (_, i) => { const a = i / 9 * TAU + r(), d = i ? 9 + r() * 7 : 0; return [32 + Math.cos(a) * d, 32 + Math.sin(a) * d * .85, 10 + r() * 6]; });
  c.fillStyle = night ? '#7d76a8' : '#c9bcb4'; for (const [x, y, q] of lumps) { c.beginPath(); c.arc(x + 1.5, y + 3, q, 0, TAU); c.fill(); }
  c.fillStyle = night ? '#a9a2d0' : '#efe6dc'; for (const [x, y, q] of lumps) { c.beginPath(); c.arc(x, y, q * .95, 0, TAU); c.fill(); }
  c.fillStyle = night ? '#c9c3ea' : '#fffdf8'; for (const [x, y, q] of lumps) { c.beginPath(); c.arc(x - 2, y - 3, q * .7, 0, TAU); c.fill(); }
}));

// ---- the bridge: worked stone, arches with depth, moss and a few flowers at its feet
function bridge(c, W, H, deck, k, season, night) {
  const span = 226 * k, pier = 44 * k, n = Math.ceil(W / span) + 1, x0 = (W - n * span) / 2, r = seeded(71), foot = H, spring = deck + (H - deck) * .56, R = (span - pier) / 2;
  const arch = (cx, by = 0) => { c.moveTo(cx - R + by, foot + 9); c.lineTo(cx - R + by, spring); c.ellipse(cx + by, spring, R, Math.min(R, spring - deck - 26 * k), 0, Math.PI, TAU); c.lineTo(cx + R + by, foot + 9); c.closePath(); };
  const wall = by => { c.beginPath(); c.rect(-20, deck + 6, W + 40, H); for (let i = 0; i <= n; i++) arch(x0 + (i + .5) * span, by); };
  // The far side of each arch, seen through it, in shade.
  c.fillStyle = '#84705a'; wall(15 * k); c.fill('evenodd');
  const g = c.createLinearGradient(0, deck, 0, H); g.addColorStop(0, '#dcc8a4'); g.addColorStop(.6, '#c9b28c'); g.addColorStop(1, '#ab9470'); c.fillStyle = g; wall(0); c.fill('evenodd');
  c.save(); wall(0); c.clip('evenodd');
  for (let y = deck + 20 * k, row = 0; y < H; y += 15 * k, row++) for (let x = -30 * (row % 2) * k; x < W + 30; x += 46 * k) { const v = r(); if (v > .62) { c.fillStyle = v > .84 ? 'rgba(255,246,220,.28)' : 'rgba(96,66,38,.13)'; c.beginPath(); c.roundRect(x + 1, y + 1, 44 * k, 13 * k, 2); c.fill(); } }
  c.strokeStyle = 'rgba(96,66,38,.26)'; c.lineWidth = 1; c.beginPath(); for (let y = deck + 20 * k, row = 0; y < H; y += 15 * k, row++) { c.moveTo(0, y); c.lineTo(W, y); for (let x = -23 * (row % 2) * k; x < W + 46; x += 46 * k) { c.moveTo(x, y); c.lineTo(x, y + 15 * k); } } c.stroke();
  c.restore();
  // Arch stones.
  for (let i = 0; i <= n; i++) { const cx = x0 + (i + .5) * span, ry = Math.min(R, spring - deck - 26 * k), t = 15 * k, m = 15; for (let j = 0; j < m; j++) { const a = Math.PI + j / m * Math.PI, b = Math.PI + (j + 1) / m * Math.PI, out = q => [cx + Math.cos(q) * (R + t), spring + Math.sin(q) * (ry + t)], inn = q => [cx + Math.cos(q) * R, spring + Math.sin(q) * ry]; c.fillStyle = j === 7 ? '#f0e0be' : j % 2 ? '#d3bd95' : '#e3d0aa'; c.strokeStyle = 'rgba(96,66,38,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(...out(a)); c.lineTo(...out(b)); c.lineTo(...inn(b)); c.lineTo(...inn(a)); c.closePath(); c.fill(); c.stroke(); } }
  // Pier caps, the parapet and the rails.
  for (let i = 0; i <= n; i++) { const x = x0 + i * span; box(c, x - pier * .62, spring - 7 * k, pier * 1.24, 12 * k, 2, '#e8d7b3'); c.fillStyle = 'rgba(96,66,38,.3)'; c.fillRect(x - pier * .62, spring + 3 * k, pier * 1.24, 2); box(c, x - pier * .42, deck + 1, pier * .84, 26 * k, 2, '#e8d7b3'); }
  box(c, -10, deck + 5 * k, W + 20, 13 * k, 2, '#eedfbe'); c.fillStyle = 'rgba(96,66,38,.32)'; c.fillRect(0, deck + 16 * k, W, 2.5); c.fillStyle = '#6b4a30'; for (let x = 0; x < W; x += 17 * k) c.fillRect(x, deck + 1, 9 * k, 4 * k); c.fillStyle = '#4b4242'; c.fillRect(0, deck - 1, W, 3);
  // Moss along the ledges, and creepers down some of the piers.
  const green = season === 'autumn' ? ['#8a8a35', '#b9822d', '#c4552a'] : season === 'spring' ? ['#6fa04a', '#8dbb58', '#f0a0ba'] : ['#5f8f35', '#7bab45', '#4a7a2c'];
  for (let i = 0; i < W / 9; i++) { const x = r() * W; if (Math.sin(x * .013) + r() < .55) continue; c.fillStyle = green[i % 2]; c.beginPath(); c.ellipse(x, deck + (6 + r() * 4) * k, (4 + r() * 9) * k, (2 + r() * 2.6) * k, 0, 0, TAU); c.fill(); }
  for (let i = 0; i <= n; i++) { if (r() < .4) continue; const x = x0 + i * span + (r() - .5) * pier; for (let v = 0; v < 3; v++) { let px = x + (r() - .5) * 26 * k, py = deck + 14 * k; const long = (40 + r() * 80) * k; for (let q = 0; q < long; q += 7 * k) { px += (r() - .5) * 7 * k; py += 7 * k; c.fillStyle = green[Math.floor(r() * 3)]; c.beginPath(); c.ellipse(px, py, (3 + r() * 4) * k, (2 + r() * 2.4) * k, r() * 3, 0, TAU); c.fill(); } } }
  // Grass and flowers at the water's edge.
  for (let i = 0; i < W / 4.5; i++) { const x = r() * W, h = (14 + r() * 24) * k; c.strokeStyle = season === 'autumn' ? ['#8c7a2e', '#b0913d', '#6d5e24'][i % 3] : ['#4f8a34', '#6fae45', '#3c6f28'][i % 3]; c.lineWidth = 2.4 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, H + 3); c.quadraticCurveTo(x + (r() - .5) * 8, H - h * .6, x + (r() - .5) * 17 * k, H - h); c.stroke(); }
  const bloom = season === 'autumn' ? ['#e8a832', '#d95d24', '#f3d9a0'] : season === 'spring' ? ['#ff9fbd', '#fff1f5', '#ffd35c'] : ['#e2453a', '#fff', '#5a7fe0', '#ffd23f'];
  for (let i = 0; i < W / 26; i++) { const x = r() * W, y = H - (12 + r() * 22) * k, s = (2.6 + r() * 2) * k, f = bloom[i % bloom.length]; for (let a = 0; a < 5; a++) dot(c, x + Math.cos(a * 1.257) * s, y + Math.sin(a * 1.257) * s, s * .72, f); dot(c, x, y, s * .6, '#f7c948'); }
  if (night) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(38,30,92,.42)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
}

export function startTrain(still) {
  const rails = document.querySelector('.rails');
  if (!rails) return;
  const [ground, sheet] = rails.querySelectorAll('canvas'), g = ground.getContext('2d'), c = sheet.getContext('2d'), holder = rails.querySelector('.cars'), whistle = rails.querySelector('button');
  const page = document.body.dataset.page, night = page === 'outpost-07', season = document.documentElement.dataset.season, kind = night ? 'outpost-07' : season;
  const load = PROJECTS.filter(p => p.featured).slice(0, 8), site = window.siteTier;
  let W, H, k, deck, ratio, art, x = null, speed = 0, turned = 0, pause = 0, seen = false, frame = 0, last = 0, time = 0, slow = 0, blow = 0, due = 0, smoke = [], leaves = [], half = false;
  const long = () => (ENGINE + GAP + TENDER + GAP + load.length * (CAR + GAP)) * k;

  const cars = load.map(p => {
    const a = document.createElement('a'), name = document.createElement('span');
    a.href = p.slug + '.html'; a.tabIndex = -1; name.textContent = p.short || p.name; a.append(name);
    a.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') slow = 1; }); a.addEventListener('pointerleave', () => { slow = 0; });
    holder.append(a);
    return a;
  });
  const size = () => {
    const w = rails.clientWidth, h = rails.clientHeight; if (!w || w === W && h === H && ratio === site.ratio(1.75)) return;
    W = w; H = h; k = w < 768 ? .66 : .86; deck = Math.round(H - 203 * k); ratio = site.ratio(1.75);
    for (const el of [ground, sheet]) { el.width = W * ratio; el.height = H * ratio; }
    g.setTransform(ratio, 0, 0, ratio, 0, 0); bridge(g, W, H, deck, k, season, night);
    const s = k * ratio; art = {engine: engine(s, night), tender: tender(s), cars: load.map(p => carriage(p, s)), big: wheel(17, 10, s), small: wheel(9.5, 6, s, '#7a5a3a'), puffs: puffs(1, night), leaves: window.leafStorm.paint(kind).sharp};
    for (const a of cars) { a.style.width = CAR * k + 'px'; a.style.height = 104 * k + 'px'; a.style.top = deck - 104 * k + 'px'; }
    Object.assign(whistle.style, {width: ENGINE * k + 'px', height: 112 * k + 'px', top: deck - 112 * k + 'px'});
    x ??= still.matches ? Math.min(W * .9, long()) : W * .3;
    paint(); wake();
  };
  const put = (img, px, py, dy = 0) => c.drawImage(img, px - 4 * k, py - (img.h - 6) * k + dy, img.w * k, img.h * k);
  const roll = (img, px, py, turn) => { const r = img.w / 2 * k; c.save(); c.translate(px, py); c.rotate(turn); c.drawImage(img, -r, -r, r * 2, r * 2); c.restore(); };
  const bounce = at => Math.max(0, Math.sin(at / (38 * k))) ** 10 * -1.3 * k;

  function paint() {
    if (!art) return;
    c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, deck + 6);
    for (const q of smoke) { const a = q.t / q.life, r = q.r * (1 + a * 3.5) * k; c.globalAlpha = Math.min(1, q.t * 7) * (1 - a) ** .9 * .95; c.save(); c.translate(q.x, q.y); c.rotate(q.turn + a); c.drawImage(q.img, -r, -r, r * 2, r * 2); c.restore(); }
    for (const l of leaves) { const s = l.s * k; c.globalAlpha = clamp((l.life - l.t) * 1.6); c.save(); c.translate(l.x, l.y); c.rotate(l.a); c.scale(1, Math.cos(l.t * l.w)); c.drawImage(l.img, -s / 2, -s / 2, s, s); c.restore(); }
    c.globalAlpha = 1;
    let at = x - ENGINE * k; const start = at;
    if (night) { const f = c.createLinearGradient(x, 0, x + 260 * k, 0); f.addColorStop(0, 'rgba(255,238,170,.5)'); f.addColorStop(1, 'rgba(255,238,170,0)'); c.fillStyle = f; c.beginPath(); c.moveTo(x - 18 * k, deck - 80 * k); c.lineTo(x + 260 * k, deck - 118 * k); c.lineTo(x + 260 * k, deck - 12 * k); c.fill(); }
    // Couplings first, then bodies, then wheels.
    const b0 = bounce(at), big = turned / (17 * k), small = turned / (9.5 * k);
    put(art.engine, at, deck, b0);
    for (const w of [30, 72]) roll(art.big, at + w * k, deck - 17 * k, big); for (const w of [112, 138]) roll(art.small, at + w * k, deck - 9.5 * k, small);
    const rx = Math.cos(big) * 9.5 * k, ry = Math.sin(big) * 9.5 * k; line(c, '#d9c7a8', 4 * k, at + 30 * k + rx, deck - 17 * k + ry, at + 72 * k + rx, deck - 17 * k + ry); line(c, '#b7a587', 3.4 * k, at + 72 * k + rx, deck - 17 * k + ry, at + 118 * k, deck - 24 * k); box(c, at + 112 * k, deck - 30 * k, 24 * k, 11 * k, 2, '#362c2c');
    at -= (TENDER + GAP) * k; line(c, '#3a2b28', 3 * k, at + TENDER * k - 2, deck - 23 * k, at + (TENDER + GAP) * k + 2, deck - 23 * k); put(art.tender, at, deck, bounce(at)); for (const w of [18, 56]) roll(art.small, at + w * k, deck - 9.5 * k, small);
    art.cars.forEach((img, i) => { at -= (CAR + GAP) * k; if (at < W && at > -CAR * k) { line(c, '#3a2b28', 3 * k, at + CAR * k - 2, deck - 23 * k, at + (CAR + GAP) * k + 2, deck - 23 * k); put(img, at, deck, bounce(at)); for (const w of [22, 82]) roll(art.small, at + w * k, deck - 9.5 * k, small); } cars[i].style.transform = `translate3d(${at.toFixed(1)}px,0,0)`; });
    whistle.style.transform = `translate3d(${start.toFixed(1)}px,0,0)`;
  }
  function step(dt) {
    time += dt;
    if (pause > 0) { pause -= dt; if (pause <= 0) x = -10 * k; }
    else { const want = slow ? 24 * k : 104 * k; speed += (want - speed) * Math.min(1, dt * 1.7); x += speed * dt; turned += speed * dt; if (x - long() > W + 30) { pause = 2.2; speed = 104 * k; } }
    const light = site.level > 1, cx = x - (ENGINE - 132) * k, cy = deck - 118 * k;
    if ((due -= dt * (.35 + speed / (104 * k))) < 0 && pause <= 0 && cx < W + 40) { due = light ? .26 : .15; smoke.push({x: cx, y: cy, vx: speed * .3, vy: -46 * k, r: 9.5 + Math.random() * 3.5, t: 0, life: 2.6 + Math.random() * 1.2, img: art.puffs[Math.floor(Math.random() * 3)], turn: Math.random() * 6, turns: Math.random() < (light ? .25 : .5)}); }
    if (blow > 0) { blow -= dt; for (let i = 0; i < 2; i++) smoke.push({x: cx + Math.random() * 8, y: cy, vx: speed * .4 + (Math.random() - .5) * 70, vy: -120 * k * (.7 + Math.random() * .6), r: 10 + Math.random() * 5, t: 0, life: 2.4 + Math.random(), img: art.puffs[i], turn: Math.random() * 6, turns: true}); }
    const air = -26 - 10 * Math.sin(time * .5);
    for (let i = smoke.length; i--;) { const q = smoke[i]; q.t += dt; q.vx += (air - q.vx) * dt * 1.3; q.vy += (-13 - q.vy) * dt * 1.1; q.x += q.vx * dt; q.y += q.vy * dt;
      // Some of the smoke comes apart into leaves.
      if (q.turns && q.t > q.life * .42) { q.turns = false; leaves.push({x: q.x, y: q.y, vx: q.vx * .8, vy: -6, t: 0, life: 3.4 + Math.random() * 1.8, s: 15 + Math.random() * 12, a: Math.random() * 6, w: 2 + Math.random() * 3, img: art.leaves[Math.floor(Math.random() * 5)]}); }
      if (q.t >= q.life) { smoke[i] = smoke[smoke.length - 1]; smoke.pop(); } }
    for (let i = leaves.length; i--;) { const l = leaves[i]; l.t += dt; l.vy += (night ? 3 : 17) * dt; l.x += (l.vx + Math.sin(l.t * 2.2 + l.w) * 24) * dt; l.y += l.vy * dt; l.a += Math.sin(l.t * 1.7 + l.w) * dt * 2; if (l.t >= l.life || l.y > deck) { leaves[i] = leaves[leaves.length - 1]; leaves.pop(); } }
  }
  const tick = now => {
    frame = 0;
    // Half the frames is plenty for a slow machine.
    if (site.level > 1 && (half = !half)) return wake();
    const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); paint(); wake();
  };
  const wake = () => { if (frame || !art || !seen || document.hidden || still.matches) return; if (performance.now() - last > 300) last = performance.now(); frame = requestAnimationFrame(tick); };

  whistle.addEventListener('click', () => {
    blow = .55; if (still.matches) return; wake();
    try { const a = startTrain.audio ||= new AudioContext(), t = a.currentTime; a.resume(); for (const [at, long] of [[0, .16], [.26, .5]]) for (const f of [622, 740, 880]) { const o = a.createOscillator(), v = a.createGain(), lp = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .97, t + at); o.frequency.linearRampToValueAtTime(f, t + at + .06); lp.type = 'lowpass'; lp.frequency.value = 1700; v.gain.setValueAtTime(.0001, t + at); v.gain.exponentialRampToValueAtTime(.045, t + at + .04); v.gain.setValueAtTime(.045, t + at + long * .7); v.gain.exponentialRampToValueAtTime(.0001, t + at + long); o.connect(lp).connect(v).connect(a.destination); o.start(t + at); o.stop(t + at + long + .05); } } catch {}
  });
  // Nothing is drawn, or even prepared, until the end of the page is getting close.
  new IntersectionObserver(([e], self) => { if (!e.isIntersecting) return; self.disconnect(); new ResizeObserver(size).observe(rails); }, {rootMargin: '700px'}).observe(rails);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(rails);
  document.addEventListener('visibilitychange', wake); document.addEventListener('tier-change', size); still.addEventListener('change', wake);
}
