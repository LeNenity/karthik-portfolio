// The moving picture at the top of each page. Every page has its own, and each one shows
// what the project does. They are drawings: only numbers stated on the page are real.
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const dot = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, color, width, ...p) => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const glow = (c, x, y, r, color, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color[0] === '#' ? color + '00' : color.replace(/[\d.]+\)$/, '0)')); c.globalAlpha *= a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
const hills = (c, s, base, height, color, k = 1, shift = 0) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, s.h); for (let x = 0; x <= s.w + 20; x += 20) c.lineTo(x, base - (Math.sin(x * .004 * k + shift) * .6 + Math.sin(x * .011 * k + shift * 2) * .4) * height); c.lineTo(s.w, s.h); c.fill(); };

// ---- Outpost 07: a lunar base, and a solar storm you can send at it
function outpost() {
  const r = seeded(7), stars = Array.from({length: 130}, () => [r(), r() * .8, r() * 1.4 + .4, r() * 9]), wind = Array.from({length: 150}, () => [r(), r(), r()]);
  const classes = {C: [.35, 'C class: mild, 16 s warning'], M: [.65, 'M class: moderate, 12 s warning'], X: [1, 'X class: severe, 8 s warning']};
  let storm = 0, power = 0;
  return {
    buttons: ['C', 'M', 'X'].map(k => ({name: k + ' class', say: classes[k][1], press: () => { storm = 1; power = classes[k][0]; }})), hint: 'send a solar flare',
    draw(c, s) {
      const {t, dt} = s, gy = s.h - 92, bx = s.x + s.bw * .5, u = clamp(s.bw / 470, .6, 1.1);
      for (const [x, y, z, p] of stars) { c.globalAlpha = .35 + .6 * Math.abs(Math.sin(t * .7 + p)); dot(c, x * s.w, y * s.h, z, '#fff'); }
      c.globalAlpha = 1;
      // Earth, turning
      const ex = s.x + s.bw * .82, ey = s.y + s.bh * .2, er = 50 * u;
      glow(c, ex, ey, er * 2.1, 'rgba(110,170,255,.4)');
      c.save(); c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.clip(); c.fillStyle = '#3d86cf'; c.fillRect(ex - er, ey - er, er * 2, er * 2);
      for (let i = 0; i < 6; i++) { const x = ((i * .37 + t * .025) % 1) * er * 4 - er * 2; c.fillStyle = i % 2 ? '#6fb56a' : '#86c47a'; c.beginPath(); c.ellipse(ex + x, ey + Math.sin(i * 2.3) * er * .55, er * .42, er * .24, i, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 4; i++) { const x = ((i * .29 + t * .04) % 1) * er * 4 - er * 2; c.beginPath(); c.ellipse(ex + x, ey + Math.cos(i * 1.9) * er * .7, er * .5, er * .08, .1, 0, TAU); c.fill(); }
      dot(c, ex + er * .5, ey + er * .35, er * 1.12, 'rgba(8,10,34,.45)'); c.restore();
      storm = Math.max(0, storm - dt / 4.6);
      const hit = Math.sin(clamp(1 - storm) * Math.PI) * (storm > 0 ? 1 : 0) * power;
      hills(c, s, gy - 16, 26, '#5b5480', 1.2, 2); hills(c, s, gy + 8, 13, '#8d86ab', .8, .6);
      for (let i = 0; i < 9; i++) { const x = (i * .137 + .04) % 1 * s.w; c.fillStyle = 'rgba(60,52,92,.4)'; c.beginPath(); c.ellipse(x, gy + 30 + i % 3 * 13, 20 + i % 4 * 9, 5 + i % 3, 0, 0, TAU); c.fill(); }
      // the base
      const y = gy + 7, lamp = hit > .25 && Math.sin(t * 14) > 0 ? '#ff6a50' : '#ffd987';
      const dome = (x, w) => { c.fillStyle = '#e9e6f4'; c.beginPath(); c.arc(x, y, w, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(70,60,120,.25)'; c.beginPath(); c.arc(x, y, w, -.9, 0); c.lineTo(x + w * .35, y); c.fill(); };
      box(c, bx - 105 * u, y - 19 * u, 210 * u, 19 * u, 5, '#c5c0da'); dome(bx, 56 * u); dome(bx - 106 * u, 33 * u); dome(bx + 100 * u, 38 * u);
      for (const [x, h] of [[-20, 23], [0, 27], [20, 23], [-106, 13], [92, 15], [108, 15]]) { dot(c, bx + x * u, y - h * u, 6.5 * u, lamp); }
      line(c, '#c5c0da', 3 * u, bx, y - 55 * u, bx, y - 92 * u); dot(c, bx, y - 94 * u, 4 * u, Math.sin(t * 3) > 0 ? '#ff7a5c' : '#7a3b4a');
      for (let i = 0; i < 3; i++) { const px = bx + (155 + i * 27) * u; c.fillStyle = '#3e6cc0'; c.save(); c.translate(px, y - 15 * u); c.transform(1, 0, -.4, 1, 0, 0); c.fillRect(-10 * u, -11 * u, 20 * u, 22 * u); c.restore(); }
      if (hit) { c.save(); c.globalAlpha = .25 + hit * .6; c.strokeStyle = '#8fe3ff'; c.lineWidth = 3; c.beginPath(); c.arc(bx, y, 158 * u + Math.sin(t * 22) * 2, Math.PI, 0); c.stroke(); c.fillStyle = 'rgba(120,220,255,.16)'; c.fill(); c.restore(); }
      // an astronaut out for a stroll
      const walk = (t * .035) % 1, ax = mix(s.x - 30, s.x + s.bw * .95, walk), hop = Math.abs(Math.sin(t * 1.5)), ay = y + 26 * u - hop * 24 * u, q = u * 1.05;
      c.globalAlpha = .3; c.fillStyle = '#2c2550'; c.beginPath(); c.ellipse(ax, y + 30 * u, 11 * q * (1.2 - hop * .5), 3, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
      line(c, '#f3f1fa', 6 * q, ax - 4 * q, ay - 10 * q, ax - 6 * q - hop * 3, ay + 1); line(c, '#f3f1fa', 6 * q, ax + 4 * q, ay - 10 * q, ax + 7 * q + hop * 3, ay - 1);
      box(c, ax - 13 * q, ay - 28 * q, 9 * q, 17 * q, 3, '#a9a3c6'); box(c, ax - 8 * q, ay - 29 * q, 17 * q, 21 * q, 6 * q, '#f3f1fa'); line(c, '#f3f1fa', 5 * q, ax + 5 * q, ay - 23 * q, ax + 14 * q, ay - 22 * q - hop * 9);
      dot(c, ax + 1 * q, ay - 35 * q, 10 * q, '#f3f1fa'); box(c, ax - 3 * q, ay - 41 * q, 13 * q, 11 * q, 5 * q, '#e8a13c');
      if (storm > 0) { c.globalCompositeOperation = 'lighter'; const k = 1 - storm; for (const [a, b, d] of wind.slice(0, 40 + power * 110)) { const x = (k * 2.1 - a * .9) * s.w, yy = b * s.h * .95; if (x < 0 || x > s.w) continue; c.globalAlpha = Math.sin(clamp(k) * Math.PI) * (.3 + d * .7); line(c, d > .5 ? '#ffb14a' : '#ff7a3c', 1.5 + d * 2.5, x, yy, x - 40 - d * 90, yy - 7); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
  };
}

// ---- Parkinson's: 39 voice recordings run through the tuned model
function voice() {
  const wrong = {boost: [9, 27], tree: [4, 9, 15, 22, 27, 34]};
  let model = 'boost', clock = 0;
  const choose = k => () => { model = k; clock = 0; };
  return {
    buttons: [{name: 'AdaBoost', say: 'AdaBoost: 37 of 39 correct', press: choose('boost'), on: true}, {name: 'Decision Tree', say: 'Decision Tree: 33 of 39 correct', press: choose('tree')}], hint: 'run the 39 test recordings', pick: true,
    draw(c, s) {
      const {t, dt} = s; clock = (clock + dt) % 14.5; if (s.still) clock = 13;
      const mid = s.y + s.bh * .16, u = clamp(s.bw / 470, .62, 1.05), rootX = s.x + s.bw * .5, end = rootX - 16;
      for (let k = 0; k < 4; k++) {
        c.globalAlpha = [.95, .5, .3, .18][k]; c.strokeStyle = k ? '#ffd3d2' : '#fff3e4'; c.lineWidth = k ? 1.6 : 3; c.beginPath();
        for (let x = 0; x <= end; x += 4) { const near = Math.exp(-(((x - s.mx) / 130) ** 2)) * (s.over ? 1 : 0), env = (.25 + .75 * Math.abs(Math.sin(x * .0062 + t * .55 + k))) * Math.min(1, (end - x) / 120) * (1 + near * 1.1); c.lineTo(x, mid + Math.sin(x * (.055 + k * .012) - t * (5 + k)) * env * (38 - k * 6) * u * Math.sin(x * .019 + t + k * 2)); }
        c.stroke();
      }
      c.globalAlpha = 1;
      const y0 = mid, y1 = s.y + s.bh * .43, y2 = s.h - 122, w = s.bw * .26, L = rootX - w, R = rootX + w, leaf = {right: [L, y2], wrong: [R, y2]};
      line(c, '#ffe1cf', 4, rootX, y0, rootX, y1 - 30); line(c, '#ffe1cf', 4, rootX, y1, L, y1 + 34, L, y2 - 38); line(c, '#ffe1cf', 4, rootX, y1, R, y1 + 34, R, y2 - 38);
      const pulse = 1 + Math.sin(t * 6) * .05;
      dot(c, rootX, y0, 14 * u, '#fff3e4'); c.save(); c.translate(rootX, y1); c.rotate(Math.PI / 4); const q = 25 * u * pulse; box(c, -q, -q, q * 2, q * 2, 7, '#fff3e4'); c.restore();
      line(c, '#a02643', 3, rootX - 14 * u, y1 + 1, rootX - 7 * u, y1 + 1, rootX - 2 * u, y1 - 11 * u, rootX + 4 * u, y1 + 12 * u, rootX + 9 * u, y1 + 1, rootX + 15 * u, y1 + 1);
      let good = 0, bad = 0; const bads = wrong[model], cols = s.bw < 380 ? 7 : 8, gap = Math.min(20 * u, s.bw * .055);
      for (let i = 0; i < 39; i++) {
        const k = clamp((clock - i * .22) / 1.6), miss = bads.includes(i), slot = miss ? bads.indexOf(i) : i - bads.filter(b => b < i).length, [lx, ly] = miss ? leaf.wrong : leaf.right;
        if (k <= 0) continue;
        const per = miss ? 3 : cols, tx = lx + (slot % per - (per - 1) / 2) * gap, ty = ly + 28 - (4 - Math.floor(slot / per)) * gap;
        let x, y; if (k < .35) { const a = k / .35; x = rootX; y = mix(y0, y1, ease(a)); } else { const a = ease((k - .35) / .65); x = mix(rootX, tx, clamp(a * 1.7)); y = mix(y1, ty, a * a); }
        if (k === 1) miss ? bad++ : good++;
        if (miss && k > .35) { c.strokeStyle = '#ffcf4a'; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 6 * u, 0, TAU); c.stroke(); } else dot(c, x, y, 7 * u, k > .35 ? '#b9e58e' : '#fff3e4');
      }
      c.textAlign = 'center'; c.fillStyle = '#fff3e4'; c.font = `400 ${Math.round(29 * u)}px Caprasimo, serif`; c.fillText(good, L, y2 + 62); c.fillText(bad, R, y2 + 62);
      c.font = '600 16px "TikTok Sans", sans-serif'; c.fillText('correct', L, y2 + 82); c.fillText('missed', R, y2 + 82);
    }
  };
}

// ---- Road safety: traffic that really stops
function road() {
  const cars = Array.from({length: 5}, (_, i) => ({x: i * -290, v: 120, w: [74, 92, 70, 118, 78][i], color: ['#e2553b', '#f3e7cf', '#4b8dbd', '#e8a832', '#7aa35a'][i]})), back = [0, 1, 2, 3].map(i => ({x: i * 380, color: ['#8c6d8d', '#c08a5c', '#6f86a8', '#a0675c'][i]}));
  let red = false, since = 0, walker = 0;
  const flip = () => { red = !red; since = 0; };
  const car = (c, x, y, w, color, way, k = 1) => {
    c.save(); c.translate(x, y); c.scale(way * k, k);
    glow(c, 26, -14, 60, 'rgba(255,226,150,.5)'); box(c, -w, -25, w, 19, 7, color);
    if (w > 100) box(c, -w, -44, w - 5, 36, 6, color); else { c.fillStyle = color; c.beginPath(); c.moveTo(-w * .82, -24); c.lineTo(-w * .68, -41); c.lineTo(-w * .34, -41); c.lineTo(-w * .16, -24); c.fill(); }
    c.fillStyle = '#253050'; if (w > 100) for (let i = 0; i < 4; i++) c.fillRect(-w + 9 + i * 25, -38, 18, 12); else { c.beginPath(); c.moveTo(-w * .74, -25); c.lineTo(-w * .64, -37); c.lineTo(-w * .38, -37); c.lineTo(-w * .25, -25); c.fill(); }
    dot(c, -4, -17, 3.6, '#fff4c4'); box(c, -w, -20, 4, 7, 1, '#ff5a42');
    for (const a of [-w * .8, -w * .2]) { dot(c, a, -6, 9, '#1e1c22'); dot(c, a, -6, 3.6, '#b9b2a6'); } c.restore();
  };
  return {
    buttons: [{name: 'change the light', press: flip}], hint: 'tap to stop the traffic', tap: flip,
    draw(c, s) {
      const {t, dt} = s, y = s.h - 40, k = clamp(s.bw / 470, .72, 1), stop = s.x + s.bw * .64; since += dt; if (since > (red ? 5 : 8)) flip();
      const r = seeded(5); let x = -20;
      while (x < s.w) { const w = 58 + r() * 70, h = 80 + r() * 170 * (x > s.x ? 1 : .55), a = r(); box(c, x, y - 58 - h, w, h, 3, a > .5 ? '#3d3658' : '#4a4066'); for (let i = 0; i < w / 17 - 1; i++) for (let j = 0; j < h / 21 - 1; j++) { const lit = r(); if (lit > .52) { c.globalAlpha = lit > .9 ? .5 + .5 * Math.abs(Math.sin(t * .3 + i + j)) : .75; c.fillStyle = '#ffd27a'; c.fillRect(x + 9 + i * 17, y - 50 - h + j * 21, 8, 10); } } c.globalAlpha = 1; x += w + 5 + r() * 24; }
      box(c, 0, y - 62, s.w, 12, 0, '#6d7a56'); c.fillStyle = '#2c2a38'; c.fillRect(0, y - 52, s.w, 100); c.fillStyle = '#d9c79a'; for (let i = -1; i < s.w / 74; i++) c.fillRect(i * 74 + 14, y - 16, 38, 4);
      for (const b of back) { b.x -= 78 * dt; if (b.x < -120) b.x = s.w + 160; car(c, b.x, y - 24, 68, b.color, -1, .72 * k); }
      c.fillStyle = '#efe6d2'; for (let i = 0; i < 5; i++) c.fillRect(stop + 24, y - 47 + i * 15, 46, 7);
      cars.forEach((a, i) => {
        const front = cars[(i + cars.length - 1) % cars.length]; let room = i ? (front.x - front.w * k) - a.x : 1e9; if (room < 0) room = 1e9;
        if (red && a.x < stop + 6) room = Math.min(room, stop - a.x + 14);
        const want = clamp((room - 16) * 1.6, 0, 145); a.v += clamp(want - a.v, -520 * dt, 120 * dt); a.x += a.v * dt; if (a.x - a.w > s.w + 20) a.x = Math.min(-40, ...cars.map(o => o.x - o.w - 90 - i * 24));
      });
      const crossing = red && since > .9; walker = crossing ? Math.min(1, walker + dt / 3.4) : walker >= 1 || walker < .02 ? 0 : Math.min(1, walker + dt / 2);
      if (walker > 0 && walker < 1) { const px = stop + 47, py = mix(y - 50, y + 22, walker), sw = Math.sin(t * 9) * 5; line(c, '#f3e7cf', 5, px, py - 17, px - sw, py); line(c, '#f3e7cf', 5, px, py - 17, px + sw, py); box(c, px - 7, py - 36, 14, 22, 6, '#e2553b'); dot(c, px, py - 43, 7, '#f0c9a0'); }
      for (const a of cars) car(c, a.x, y + 17, a.w, a.color, 1, k);
      const lx = stop + 88, ly = y - 55; line(c, '#23212c', 7, lx, ly + 4, lx, ly - 128); box(c, lx - 19, ly - 202, 38, 86, 10, '#23212c');
      glow(c, lx, ly - (red ? 179 : 139), 62, red ? 'rgba(255,80,60,.75)' : 'rgba(120,230,120,.65)'); dot(c, lx, ly - 179, 13, red ? '#ff5a42' : '#54302f'); dot(c, lx, ly - 139, 13, red ? '#2e4a33' : '#7ee07a');
    }
  };
}

// ---- AWS music store: pluck a string, the note goes up to the cloud
function music() {
  const strings = Array.from({length: 6}, () => ({a: 0, p: 0})), notes = []; let next = 1.2, audio, last = null;
  const cloud = (c, x, y, k, color) => { c.fillStyle = color; c.beginPath(); for (const [a, b, r] of [[-62, 4, 28], [-28, -16, 38], [18, -22, 44], [58, -2, 31]]) { c.moveTo(x + (a + r) * k, y + b * k); c.arc(x + a * k, y + b * k, r * k, 0, TAU); } c.fill(); c.beginPath(); c.roundRect(x - 90 * k, y + 1 * k, 179 * k, 31 * k, 16 * k); c.fill(); };
  const place = s => { const top = s.y + s.bh * .5; return {x0: s.x + s.bw * .03, x1: s.x + s.bw * .97, y: i => top + i * (s.h - 78 - top) / 5.4}; };
  const pluck = (i, s, x, sound) => { strings[i].a = 1; strings[i].p = 0; notes.push({x, y: place(s).y(i), i, t: 0, k: Math.random()}); if (notes.length > 26) notes.shift();
    if (!sound) return; try { audio ||= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime; o.type = 'triangle'; o.frequency.value = [659.3, 493.9, 392, 293.7, 220, 164.8][i]; g.gain.setValueAtTime(.16, now); g.gain.exponentialRampToValueAtTime(.001, now + 1.3); o.connect(g).connect(audio.destination); o.start(); o.stop(now + 1.35); } catch {} };
  return {
    hint: 'strum the strings (tap for sound)', name: 'strum',
    buttons: [{name: 'strum', press: s => { for (let i = 0; i < 6; i++) setTimeout(() => pluck(i, s, s.x + s.bw * (.3 + i * .08), true), i * 85); }}],
    tap: s => { const p = place(s), i = strings.findIndex((_, n) => Math.abs(p.y(n) - s.my) < 17); if (i >= 0 && s.mx > p.x0 && s.mx < p.x1) pluck(i, s, s.mx, true); },
    draw(c, s) {
      const {t, dt} = s, p = place(s), u = clamp(s.bw / 470, .66, 1.1), cx = s.x + s.bw * .52, cy = s.y + s.bh * .15;
      for (const [a, b, k, v] of [[.08, .2, .55, 5], [.42, .1, .42, 8], [.7, .34, .5, 6]]) { c.globalAlpha = .38; cloud(c, (a * s.w + t * v) % (s.w + 260) - 120, s.h * b + 30, k, '#fff1e2'); } c.globalAlpha = 1;
      if ((next -= dt) < 0) { next = 1.1 + Math.random() * 1.5; pluck(Math.floor(Math.random() * 6), s, mix(p.x0 + 60, p.x1 - 60, Math.random())); }
      if (s.over && last !== null && s.mx > p.x0 && s.mx < p.x1) strings.forEach((_, i) => { const y = p.y(i); if ((last - y) * (s.my - y) < 0) pluck(i, s, s.mx); }); last = s.over ? s.my : null;
      let puff = 0; for (let i = notes.length; i--;) { const n = notes[i]; n.t += dt / 2.8; if (n.t >= 1) { notes.splice(i, 1); continue; } if (n.t > .85) puff = Math.max(puff, 1 - (n.t - .85) / .15); }
      strings.forEach((q, i) => { const y = p.y(i); q.a *= Math.exp(-dt * 1.9); q.p += dt; c.strokeStyle = '#ffe9c4'; c.lineWidth = 1.6 + i * .62; c.beginPath(); for (let x = p.x0; x <= p.x1; x += 6) { const k = (x - p.x0) / (p.x1 - p.x0); c.lineTo(x, y + Math.sin(k * Math.PI) * Math.sin(k * Math.PI * 3 + q.p * 7) * Math.sin(q.p * (62 - i * 5)) * q.a * 15); } c.stroke(); });
      for (const x of [p.x0, p.x1]) { box(c, x - 6, p.y(0) - 18, 12, p.y(5) - p.y(0) + 36, 6, '#6b3a22'); strings.forEach((_, i) => dot(c, x, p.y(i), 4, '#ffd98f')); }
      for (const n of notes) { const k = ease(n.t), x = mix(n.x, cx, k * k) + Math.sin(n.t * 9 + n.k * 6) * 20 * (1 - n.t), y = mix(n.y, cy + 8, k), z = u * (1.15 - .5 * k); c.save(); c.translate(x, y); c.rotate(Math.sin(n.t * 7 + n.k * 5) * .25); c.scale(z, z); c.globalAlpha = Math.min(1, n.t * 9, (1 - n.t) * 7); const col = ['#fff3d6', '#ffd27a', '#ffb08a'][n.i % 3]; c.fillStyle = col; c.beginPath(); c.ellipse(-4, 9, 7.5, 5.6, -.4, 0, TAU); c.fill(); line(c, col, 3, 2.5, 8, 2.5, -16, n.i % 2 ? 13 : 2.5, n.i % 2 ? -11 : -16); c.restore(); }
      c.globalAlpha = 1; glow(c, cx, cy, 150 * u, 'rgba(255,214,150,.55)', .5 + puff * .5); cloud(c, cx, cy + Math.sin(t) * 4, u * (1.02 + puff * .06), '#fffaf0');
    }
  };
}

// ---- NESSO: a worker, a wearable, and a threshold
function worker() {
  const trace = Array(260).fill(.12); let slip = 0, acc = 0, feed = 0, flagged = 0, say = 'walking normally';
  const go = () => { if (!slip) slip = .001; };
  return {
    buttons: [{name: 'simulate a slip', press: go}], hint: 'an illustration, not recorded data', tap: go,
    draw(c, s) {
      const {t, dt} = s, u = clamp(s.bw / 470, .66, 1.05), gy = s.y + s.bh * .6, x = s.x + s.bw * .3, w = s.bw, ch = s.h - 60 - (gy + 34);
      if (slip) { slip += dt / 2.6; if (slip >= 1) slip = 0; }
      const k = slip, fall = k ? Math.sin(clamp(k / .28) * Math.PI / 2) * (1 - ease(clamp((k - .6) / .4))) : 0, step = k ? 0 : t * 5.5;
      acc = k && k < .32 ? .92 * Math.abs(Math.sin(k * 40)) : .11 + Math.abs(Math.sin(t * 5.5)) * .13 + Math.sin(t * 13) * .02;
      feed += dt * 62; while (feed > 1) { trace.push(acc); trace.shift(); feed--; } flagged = Math.max(0, flagged - dt / 3.2); if (k > .06 && k < .1) flagged = 1;
      c.fillStyle = 'rgba(42,26,34,.35)'; for (let i = 0; i < 4; i++) { const px = s.x + w * (.62 + i * .13); line(c, 'rgba(255,220,170,.33)', 5, px, gy, px, gy - 190 * u); } for (let j = 1; j < 4; j++) line(c, 'rgba(255,220,170,.33)', 5, s.x + w * .6, gy - j * 56 * u, s.x + w * 1.05, gy - j * 56 * u);
      c.fillStyle = '#5a3a34'; c.fillRect(0, gy, s.w, s.h - gy); for (let i = -1; i < s.w / 60; i++) { const px = i * 60 - (k ? 0 : t * 52 % 60); c.fillStyle = 'rgba(255,205,130,.22)'; c.beginPath(); c.moveTo(px, gy); c.lineTo(px + 26, gy); c.lineTo(px + 14, gy + 11); c.lineTo(px - 12, gy + 11); c.fill(); }
      c.save(); c.translate(x, gy); c.scale(u * 1.25, u * 1.25); c.rotate(-fall * 1.25); const a = Math.sin(step) * .55 + fall * .9, b = -Math.sin(step) * .55 - fall * .5;
      const limb = (px, py, an, len, col, th, bend) => { const kx = px + Math.sin(an) * len, ky = py + Math.cos(an) * len; line(c, col, th, px, py, kx, ky, kx + Math.sin(an - bend) * len, ky + Math.cos(an - bend) * len); return [kx + Math.sin(an - bend) * len, ky + Math.cos(an - bend) * len]; };
      limb(-2, -96, -a * .9, 19, '#d97b32', 9, -.5); limb(0, -58, b, 29, '#33405e', 13, Math.max(0, -b) * 1.1 + .1); limb(0, -58, a, 29, '#3f4f73', 13, Math.max(0, -a) * 1.1 + .1);
      box(c, -14, -108, 28, 54, 11, '#f08c3a'); c.fillStyle = '#fff2b8'; c.fillRect(-14, -84, 28, 6); c.fillRect(-14, -70, 28, 6);
      const h = limb(2, -98, a * .9 + fall, 20, '#f08c3a', 9, -.6); box(c, h[0] - 8, h[1] - 7, 16, 11, 3, '#1f2430'); dot(c, h[0], h[1] - 1.5, 3, flagged ? '#ff5a42' : '#8fe07f');
      dot(c, 2, -122, 13, '#e6b48a'); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(2, -125, 15, Math.PI, 0); c.fill(); box(c, -14, -127, 36, 5, 2, '#ffd23f'); c.restore();
      const cy = gy + 30, top = cy + ch * .22; c.fillStyle = 'rgba(24,18,30,.62)'; c.beginPath(); c.roundRect(s.x, cy, w, ch, 12); c.fill();
      c.setLineDash([7, 7]); line(c, '#ffcf6a', 2, s.x + 12, top + ch * .2, s.x + w - 12, top + ch * .2); c.setLineDash([]);
      c.fillStyle = '#ffcf6a'; c.font = '600 14px "TikTok Sans", sans-serif'; c.textAlign = 'left'; c.fillText('threshold', s.x + 14, top + ch * .2 - 8);
      c.save(); c.beginPath(); c.roundRect(s.x, cy, w, ch, 12); c.clip(); c.strokeStyle = '#9fe88f'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath(); trace.forEach((v, i) => c.lineTo(s.x + i / 259 * w, cy + ch * (.9 - v * .84))); c.stroke(); c.restore();
      if (flagged > 0) { c.globalAlpha = clamp(flagged * 3); const pop = 1 + Math.max(0, flagged - .9) * 2; c.save(); c.translate(s.x + w * .72, gy - 96 * u); c.scale(pop, pop); c.rotate(-.05); box(c, -74, -22, 148, 44, 5, '#fff3dc'); c.fillStyle = '#c23a22'; c.textAlign = 'center'; c.font = '700 18px "Courier Prime", monospace'; c.fillText('slip flagged', 0, 6); c.restore(); c.globalAlpha = 1; }
    }
  };
}

// ---- Smart household: the four real functions, in one small house
function house() {
  let hour = 20, target = 20, soil = 0, drip = 0, visitor = 0, idle = 0;
  const water = () => { drip = 1; soil = (soil + 1) % 3; }, visit = () => { if (!visitor) visitor = .001; };
  return {
    range: {name: 'Time of day', min: 0, max: 24, step: .1, value: 20, input: v => { target = +v; idle = -1e9; }}, buttons: [{name: 'water the plant', press: water}, {name: 'visit the door', press: visit}], hint: 'try the house',
    draw(c, s, ui) {
      const {t, dt} = s; idle += dt; if (idle > 0 && !s.still) { target = (target + dt * 1.1) % 24; ui.range.value = target; } if (Math.abs(target - hour) > 12) hour = target; hour += (target - hour) * Math.min(1, dt * 7);
      const day = clamp(Math.sin((hour - 6) / 12 * Math.PI) * 1.5 + .12), temp = 25 + 6.5 * clamp(Math.sin((hour - 8) / 13 * Math.PI)), fan = temp >= 29, lights = day < .45, u = clamp(Math.min(s.bw / 450, s.bh / 420), .58, 1.02), gy = s.h - 62, cx = s.x + s.bw * .5, W = 330 * u, H = 170 * u, L = cx - W / 2, T = gy - H;
      const g = c.createLinearGradient(0, 0, 0, s.h); const col = (a, b) => `rgb(${a.map((v, i) => mix(v, b[i], day) | 0)})`; g.addColorStop(0, col([24, 28, 62], [92, 152, 205])); g.addColorStop(1, col([104, 70, 96], [250, 224, 170])); c.fillStyle = g; c.fillRect(0, 0, s.w, s.h);
      const an = (hour - 6) / 12 * Math.PI, sun = [cx - Math.cos(an) * s.bw * .52, gy - 40 - Math.sin(an) * (s.bh * .78)], moon = [cx + Math.cos(an) * s.bw * .52, gy - 40 + Math.sin(an) * (s.bh * .78)];
      glow(c, ...sun, 105, 'rgba(255,240,170,.9)', day); dot(c, ...sun, 25, '#fff3b0'); dot(c, ...moon, 19, '#f4ecd8'); const r = seeded(3); for (let i = 0; i < 55; i++) { const x = r() * s.w, y = r() * s.h * .6; c.globalAlpha = (1 - day) * (.3 + .6 * Math.abs(Math.sin(t + i))); dot(c, x, y, 1.2, '#fff'); } c.globalAlpha = 1;
      hills(c, s, gy - 2, 13, col([54, 62, 44], [128, 160, 78]), 1, 1); c.fillStyle = col([42, 50, 38], [104, 140, 66]); c.fillRect(0, gy, s.w, 90);
      box(c, L, T, W, H + 3, 3, '#f7ead0'); const room = (x, w) => { c.fillStyle = lights ? '#ffe39a' : col([92, 84, 104], [240, 226, 196]); c.fillRect(L + x * W, T + 11 * u, w * W, H - 20 * u); if (lights) glow(c, L + (x + w / 2) * W, T + 30 * u, 86 * u, 'rgba(255,250,214,.95)'); }; room(.035, .44); room(.51, .455);
      c.fillStyle = '#a1492c'; c.beginPath(); c.moveTo(L - 24 * u, T + 3); c.lineTo(cx, T - 92 * u); c.lineTo(L + W + 24 * u, T + 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(L - 24 * u, T + 3); c.lineTo(cx, T - 92 * u); c.lineTo(cx - 40 * u, T + 3); c.fill();
      for (const x of [.255, .74]) { line(c, '#5c4630', 2, L + x * W, T + 11 * u, L + x * W, T + 25 * u); dot(c, L + x * W, T + 31 * u, 7 * u, lights ? '#fffbe0' : '#a79a86'); }
      const f = this.spin = (this.spin || 0) + dt * (this.rate = mix(this.rate || 0, fan ? 13 : 0, Math.min(1, dt * 2))), fx = L + .3 * W, fy = T + 78 * u; line(c, '#5c4630', 4 * u, fx, fy, fx, gy - 9 * u); box(c, fx - 19 * u, gy - 14 * u, 38 * u, 6 * u, 3, '#5c4630'); c.save(); c.translate(fx, fy); dot(c, 0, 0, 29 * u, 'rgba(255,255,255,.5)'); c.rotate(f); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = '#4f7f9e'; c.beginPath(); c.ellipse(0, -14 * u, 6.5 * u, 14 * u, .35, 0, TAU); c.fill(); } dot(c, 0, 0, 5 * u, '#33526a'); c.restore();
      if (this.rate > 1) for (let i = 0; i < 3; i++) { const k = (t * .8 + i / 3) % 1; c.globalAlpha = Math.sin(k * Math.PI) * .75; line(c, '#6a9cb8', 2.5, fx + (34 + k * 22) * u, fy + (i * 14 - 14) * u, fx + (48 + k * 22) * u, fy + (i * 14 - 14) * u); } c.globalAlpha = 1;
      box(c, L + .06 * W, T + 40 * u, 58 * u, 29 * u, 5, '#2e2a26'); c.fillStyle = fan ? '#ff9a6a' : '#a8e08c'; c.font = `700 ${Math.max(12, 17 * u)}px "Courier Prime", monospace`; c.textAlign = 'center'; c.fillText(temp.toFixed(0) + '°C', L + .06 * W + 29 * u, T + 60 * u);
      const px = L + .6 * W, ring = ['#ff5a42', '#7ddc6c', '#58a8ff'][soil]; glow(c, px, gy - 24 * u, 38 * u, ring); c.fillStyle = '#b5623a'; c.beginPath(); c.moveTo(px - 15 * u, gy - 35 * u); c.lineTo(px + 15 * u, gy - 35 * u); c.lineTo(px + 10 * u, gy - 9 * u); c.lineTo(px - 10 * u, gy - 9 * u); c.fill(); line(c, ring, 5 * u, px - 16 * u, gy - 35 * u, px + 16 * u, gy - 35 * u);
      const perk = this.perk = mix(this.perk ?? .35, soil ? 1 : .35, Math.min(1, dt * 2)); for (const d of [-1, -.4, .4, 1]) { const lx = px + d * 25 * u, ly = gy - (37 + (1.3 - Math.abs(d)) * 37 * perk) * u; c.strokeStyle = '#4c8a3a'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(px, gy - 36 * u); c.quadraticCurveTo(px + d * 5 * u, ly - 5 * u, lx, ly); c.stroke(); }
      if (drip > 0) { drip -= dt / 1.1; for (let i = 0; i < 6; i++) { const k = (1 - drip + i * .13) % 1; c.globalAlpha = clamp(drip * 3); dot(c, px + (i * 7 - 17) * u, mix(T + 40 * u, gy - 44 * u, k), 3.2 * u, '#58a8ff'); } c.globalAlpha = 1; }
      const dx = L + .87 * W; box(c, dx - 21 * u, gy - 82 * u, 42 * u, 84 * u, 3, '#7a4a2c'); dot(c, dx + 12 * u, gy - 40 * u, 3 * u, '#ffd98f');
      if (visitor) { visitor += dt / 6.5; if (visitor >= 1) visitor = 0; const k = visitor, home = L + W + 26 * u, vx = k < .25 ? mix(s.x + s.bw + 40, home, ease(k / .25)) : k > .82 ? mix(home, s.x + s.bw + 60, ease((k - .82) / .18)) : home, w = k < .25 || k > .82 ? Math.sin(t * 10) * 7 * u : 0; line(c, '#33405e', 7 * u, vx, gy - 25 * u, vx - w, gy + 2); line(c, '#33405e', 7 * u, vx, gy - 25 * u, vx + w, gy + 2); box(c, vx - 10 * u, gy - 57 * u, 20 * u, 36 * u, 8 * u, '#c9503a'); dot(c, vx, gy - 67 * u, 10 * u, '#e6b48a');
        if (k > .25 && k < .82) for (let i = 0; i < 3; i++) { const q = (t * 1.1 + i / 3) % 1; c.globalAlpha = (1 - q) * .8; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(dx + 14 * u, gy - 52 * u, q * 34 * u, -.7, .7); c.stroke(); } c.globalAlpha = 1;
        if (k > .52 && k < .82) for (let i = 0; i < 3; i++) { const q = (t * .7 + i / 3) % 1, nx = dx + Math.sin(q * 6 + i) * 11 * u, ny = gy - (88 + q * 46) * u; c.globalAlpha = Math.sin(q * Math.PI); c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(nx, ny, 5 * u, 4 * u, -.4, 0, TAU); c.fill(); line(c, '#ffe08a', 2, nx + 4 * u, ny, nx + 4 * u, ny - 14 * u); } c.globalAlpha = 1; }
      ui.say(visitor > .52 && visitor < .82 ? 'someone waited 3 seconds: the door alert plays' : `${temp.toFixed(0)}°C, fan ${fan ? 'on' : 'off'}. ${lights ? 'Dark out, lights on' : 'Enough daylight, lights off'}. Soil ${['dry', 'moist', 'wet'][soil]}`);
    }
  };
}

// ---- Tri-star wheel: it really climbs
function wheel() {
  let clock = 0;
  return {
    buttons: [{name: 'climb again', press: () => { clock = 0; }}], hint: 'three small wheels around one hub',
    draw(c, s) {
      const {t, dt} = s; clock += dt; const u = clamp(s.bw / 470, .62, 1.05), R = 50 * u, r = 24 * u, d = R * Math.sqrt(3), H = 38 * u, gy = s.h - 62, steps = 2, first = s.x + s.bw * .3, run = d * 2 + 5 * u;
      hills(c, s, gy - 40, 46, 'rgba(90,60,70,.45)', 1, 3);
      const top = x => { let n = 0; for (let i = 0; i < steps; i++) if (x > first + i * run) n = i + 1; return gy - n * H; };
      c.fillStyle = '#8f7f78'; c.beginPath(); c.moveTo(0, s.h); c.lineTo(0, gy); for (let i = 0; i < steps; i++) { c.lineTo(first + i * run, gy - i * H); c.lineTo(first + i * run, gy - (i + 1) * H); } c.lineTo(s.w, gy - steps * H); c.lineTo(s.w, s.h); c.fill();
      for (let i = 0; i < steps; i++) { box(c, first + i * run - 1, gy - (i + 1) * H, (i === steps - 1 ? s.w : run) + 2, 7 * u, 1, '#d8c9bd'); }
      // Roll up to the riser, pivot over the front wheel onto the step, pivot again to level out, roll on.
      const tilt = Math.asin(clamp(H / d)), full = TAU / 3, speed = 105 * u, spin = 2, start = s.x - 90 * u, moves = [];
      let F = [start, gy - r], a0 = 0;
      const roll = to => { moves.push({time: Math.max(0, to - F[0]) / speed, from: F, a: 0, roll: 1}); F = [Math.max(to, F[0]), F[1]]; };
      const pivot = (by, land, after) => { moves.push({time: by / spin, from: F, a: a0, turn: 1}); F = land; a0 = after; };
      for (let i = 0; i < steps; i++) { roll(first + i * run - r); pivot(full - tilt, [F[0] + d * Math.cos(tilt), F[1] - H], -tilt); pivot(full + tilt, [F[0] + d, F[1]], 0); }
      roll(s.w + 170 * u);
      let left = clock, state = null;
      for (const m of moves) { if (left < m.time) { const k = left / m.time; state = m.roll ? {f: [m.from[0] + left * speed, m.from[1]], a: 0, roll: left * speed / r} : {f: m.from, a: m.a + m.time * spin * (k * .35 + ease(k) * .65), roll: 0}; break; } left -= m.time; }
      if (!state) { clock = 0; state = {f: [start, gy - r], a: 0, roll: 0}; } if (s.still) state = {f: [first - r, gy - r], a: .8, roll: 0};
      const {f, a} = state, back = Math.PI + Math.PI / 6 + a, hx = f[0] + Math.cos(back) * R * 1 , hy = f[1] + Math.sin(back) * R, hub = [hx, hy], w = [0, 1, 2].map(i => { const q = back + Math.PI + i * TAU / 3; return [hx + Math.cos(q) * R, hy + Math.sin(q) * R]; });
      c.globalAlpha = .28; c.fillStyle = '#2a1c1c'; c.beginPath(); c.ellipse(hx, top(hx) + 4, 74 * u, 6, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
      line(c, '#3b2c2c', 11 * u, hx, hy, hx - 34 * u, hy - 92 * u, hx - 130 * u, hy - 98 * u); line(c, '#b7402e', 6 * u, hx, hy, hx - 34 * u, hy - 92 * u, hx - 130 * u, hy - 98 * u);
      for (const [x, y] of w) line(c, '#5a4a3e', 13 * u, hx, hy, x, y); for (const [x, y] of w) line(c, '#ead9be', 4 * u, hx, hy, x, y);
      for (const [x, y] of w) { dot(c, x, y, r, '#2f2725'); dot(c, x, y, r * .72, '#d9b888'); c.save(); c.translate(x, y); c.rotate(state.roll || a * 1.5); for (let i = 0; i < 3; i++) { c.rotate(TAU / 6); line(c, '#8a6238', 3 * u, -r * .6, 0, r * .6, 0); } c.restore(); dot(c, x, y, r * .2, '#2f2725'); }
      dot(c, ...hub, 16 * u, '#2f2725'); dot(c, ...hub, 9 * u, '#ffb765'); if (state.a) { c.globalAlpha = .8; c.strokeStyle = '#fff1d6'; c.lineWidth = 3; c.setLineDash([2, 9]); c.beginPath(); c.arc(hx, hy, R + r + 13 * u, -1.9 + t * 2, -.4 + t * 2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    }
  };
}

// ---- Internship: meters report to the gateway; one of them may need you
function meters() {
  const list = Array.from({length: 6}, (_, i) => ({ok: true, n: 1200 + i * 137, wait: i * .4, bump: 0})), packets = [], rings = []; let trouble = 5;
  const at = (s, i) => { const u = clamp(s.bw / 470, .68, 1.05), gap = s.bw / 3; return [s.x + gap * (i % 3 + .5), s.h - (i < 3 ? 236 : 118) * u - 8, u]; };
  const fix = i => { list[i].ok = !list[i].ok; list[i].bump = 1; trouble = 9; };
  return {
    buttons: [{name: 'fix the offline meter', press: () => { const i = list.findIndex(m => !m.ok); fix(i < 0 ? 4 : i); }}], hint: 'tap a meter to unplug or fix it',
    tap: s => { const i = list.findIndex((_, n) => { const [x, y, u] = at(s, n); return Math.hypot(s.mx - x, s.my - y) < 50 * u; }); if (i >= 0) fix(i); },
    draw(c, s, ui) {
      const {t, dt} = s, gy = s.h - 34, gx = s.x + s.bw * .5, top = s.y + s.bh * .1; if ((trouble -= dt) < 0 && !s.still) { trouble = 11; const m = list[Math.floor(t * 7) % 6]; if (list.every(q => q.ok)) { m.ok = false; m.bump = 1; } }
      for (const [a, b, k, v] of [[.1, .24, .6, 6], [.5, .12, .42, 9], [.85, .3, .5, 5]]) { const x = (a * s.w + t * v) % (s.w + 240) - 120, y = b * s.h; c.globalAlpha = .75; c.fillStyle = '#fff'; c.beginPath(); for (const [p, q, r] of [[-50, 4, 24], [-14, -13, 33], [32, -5, 28]]) { c.moveTo(x + (p + r) * k, y + q * k); c.arc(x + p * k, y + q * k, r * k, 0, TAU); } c.roundRect(x - 74 * k, y + 2, 134 * k, 26 * k, 13 * k); c.fill(); } c.globalAlpha = 1;
      hills(c, s, gy - 26, 25, '#8cb86a', 1, 1); hills(c, s, gy - 4, 15, '#6b9a4c', 1.4, 3);
      line(c, '#5d6a70', 6, gx, gy, gx, top + 8); line(c, '#5d6a70', 3, gx - 17, top + 36, gx + 17, top + 36); box(c, gx - 21, top - 9, 42, 24, 6, '#fff8e6'); dot(c, gx - 8, top + 3, 4, '#58b04a'); dot(c, gx + 7, top + 3, 4, Math.sin(t * 9) > 0 ? '#58b04a' : '#bcd6ae');
      for (let i = rings.length; i--;) { const q = rings[i]; if ((q.t += dt / 1.2) > 1) { rings.splice(i, 1); continue; } c.globalAlpha = (1 - q.t) * .8; c.strokeStyle = '#fff8e6'; c.lineWidth = 3; c.beginPath(); c.arc(gx, top, 18 + q.t * 62, 0, TAU); c.stroke(); } c.globalAlpha = 1;
      list.forEach((m, i) => {
        const [x, y0, u] = at(s, i); m.bump = Math.max(0, m.bump - dt * 2.4); const y = y0 + Math.sin(m.bump * 16) * m.bump * 6;
        if (m.ok) { m.n += dt * (3 + i); if ((m.wait -= dt) < 0) { m.wait = 1.4 + (i * .37 % 1); packets.push({x, y: y - 34 * u, t: 0, i}); } }
        line(c, '#5d6a70', 8 * u, x - 62 * u, y + 14 * u, x + 62 * u, y + 14 * u); box(c, x - 45 * u, y - 43 * u, 90 * u, 86 * u, 16 * u, m.ok ? '#fff8e6' : '#ffe2d6'); dot(c, x, y - 9 * u, 25 * u, m.ok ? '#dcebcf' : '#f6c1ad');
        c.save(); c.translate(x, y - 9 * u); c.rotate(m.ok ? m.n * .35 : -2.2); line(c, m.ok ? '#2c6424' : '#c23a22', 4 * u, 0, 6 * u, 0, -19 * u); c.restore(); dot(c, x, y - 9 * u, 4.5 * u, '#3b3426');
        c.fillStyle = '#3b3426'; c.font = `700 ${Math.max(12, 16 * u)}px "Courier Prime", monospace`; c.textAlign = 'center'; c.fillText(m.ok ? String(Math.floor(m.n)).padStart(5, '0') : 'offline', x, y + 33 * u); dot(c, x + 33 * u, y - 31 * u, 5 * u, m.ok ? '#58b04a' : Math.sin(t * 10) > 0 ? '#ff4d33' : '#8c3b2c');
      });
      for (let i = packets.length; i--;) { const p = packets[i]; if ((p.t += dt / 1.15) >= 1) { packets.splice(i, 1); rings.push({t: 0}); continue; } const k = ease(p.t), x = mix(p.x, gx, k), y = mix(p.y, top, k) - Math.sin(k * Math.PI) * 26; glow(c, x, y, 19, 'rgba(255,240,150,.95)'); dot(c, x, y, 5, '#ffcf3f'); }
      const bad = list.findIndex(m => !m.ok); ui.say(bad < 0 ? 'all six meters reporting' : `meter ${bad + 1} has gone quiet, tap it to fix it`);
    }
  };
}

// ---- Achievements: rosettes and confetti
function awards() {
  const bits = [], hang = [['2×', 'Director’s List', '#c23a6b'], ['NASA', 'Space Apps 2026', '#3b6fb5'], ['2025', 'SINDA Excellence', '#c98a1c']].map(a => ({a, v: 0, q: 0}));
  const pop = (x, y, n = 70) => { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 260 + Math.random() * 420; bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 5 + Math.random() * 7, c: ['#ff8fb4', '#ffd45e', '#7cc6ff', '#fff', '#9fdc7f'][i % 5], r: Math.random() * 6, w: 4 + Math.random() * 8, t: 0}); } };
  let first = true;
  return {
    buttons: [{name: 'celebrate', press: s => { pop(s.x + s.bw * .5, s.h - 40, 130); hang.forEach(h => { h.v += 3; }); }}], hint: 'go on, tap it', tap: s => pop(s.mx, s.my),
    draw(c, s) {
      const {t, dt} = s, u = clamp(s.bw / 400, .62, 1.34), y0 = s.y + s.bh * .1; if (first && !s.still && t > .8) { first = false; pop(s.x + s.bw * .5, s.h - 40, 110); }
      for (const [a, b, k, v] of [[.2, .7, .5, 6], [.6, .8, .6, 4]]) { const x = (a * s.w + t * v) % (s.w + 240) - 120, y = b * s.h; c.globalAlpha = .8; c.fillStyle = '#fff'; c.beginPath(); for (const [p, q, r] of [[-50, 4, 24], [-14, -13, 33], [32, -5, 28]]) { c.moveTo(x + (p + r) * k, y + q * k); c.arc(x + p * k, y + q * k, r * k, 0, TAU); } c.roundRect(x - 74 * k, y + 2, 134 * k, 26 * k, 13 * k); c.fill(); } c.globalAlpha = 1;
      c.strokeStyle = '#8a5a34'; c.lineWidth = 3; c.beginPath(); c.moveTo(s.x - 20, y0); c.quadraticCurveTo(s.x + s.bw / 2, y0 + 46, s.x + s.bw + 40, y0 - 6); c.stroke();
      hang.forEach((h, i) => {
        const k = (i + .5) / 3, x = s.x + s.bw * k, y = y0 + Math.sin(k * Math.PI) * 23, [big, small, color] = h.a, R = 47 * u; if (s.over && Math.abs(s.mx - x) < R && Math.abs(s.my - y - 90 * u) < R * 1.6) h.v += (s.dx || 0) * .004;
        h.v += (-h.q * 13 - h.v * .9 + Math.sin(t * .9 + i) * .25) * dt; h.q += h.v * dt; c.save(); c.translate(x, y); c.rotate(h.q); line(c, '#8a5a34', 2, 0, 0, 0, 40 * u); c.translate(0, 87 * u);
        for (const d of [-1, 1]) { c.fillStyle = color; c.globalAlpha = .85; c.beginPath(); c.moveTo(d * 4 * u, 18 * u); c.lineTo(d * 35 * u, 98 * u); c.lineTo(d * 18 * u, 89 * u); c.lineTo(d * 6 * u, 102 * u); c.lineTo(-d * 8 * u, 24 * u); c.fill(); } c.globalAlpha = 1;
        c.save(); c.rotate(t * .12 * (i % 2 ? 1 : -1)); c.fillStyle = color; c.beginPath(); for (let n = 0; n <= 36; n++) { const a = n / 36 * TAU, q = n % 2 ? R : R * .88; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.restore(); dot(c, 0, 0, R * .74, '#fffaf0'); c.strokeStyle = color; c.lineWidth = 2; c.setLineDash([3, 5]); c.beginPath(); c.arc(0, 0, R * .64, 0, TAU); c.stroke(); c.setLineDash([]);
        c.fillStyle = color; c.textAlign = 'center'; c.font = `400 ${Math.round((big.length > 3 ? 18 : 23) * u)}px Caprasimo, serif`; c.fillText(big, 0, 7 * u); c.rotate(-h.q); c.fillStyle = '#5a2440'; c.font = `600 ${Math.max(13, 16 * u)}px "TikTok Sans", sans-serif`; const words = small.split(' '); c.fillText(words[0], 0, 124 * u); c.fillText(words.slice(1).join(' '), 0, 124 * u + 19); c.restore();
      });
      for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; b.vy += 520 * dt; b.vx *= Math.exp(-dt * 1.1); b.vy *= Math.exp(-dt * .9); b.x += (b.vx + Math.sin(b.t * 5 + b.r) * 30) * dt; b.y += b.vy * dt; if (b.y > s.h + 20) { bits.splice(i, 1); continue; } c.save(); c.translate(b.x, b.y); c.rotate(b.r + b.t * b.w * .5); c.scale(1, Math.cos(b.t * b.w)); c.fillStyle = b.c; c.fillRect(-b.s / 2, -b.s * .3, b.s, b.s * .6); c.restore(); }
    }
  };
}

const SCENES = {'outpost-07': outpost, 'machine-learning': voice, 'road-safety': road, 'cloud-computing': music, 'data-engineering': worker, 'iot-sustainable-living': house, 'engineering-exploration': wheel, internship: meters, certificates: awards};

export function playScene(still) {
  const make = SCENES[document.body.dataset.page], title = document.querySelector('.title'), show = document.querySelector('.show'), canvas = document.querySelector('.stage');
  if (!make || !canvas) return;
  const scene = make(), c = canvas.getContext('2d'), panel = title.querySelector('.play'), said = document.createElement('p'), s = {t: 0, dt: 0, mx: -1e4, my: -1e4, over: false, still: still.matches}, ui = {say: text => { if (said.textContent !== text) said.textContent = text; }};
  said.className = 'play-say'; said.textContent = scene.buttons?.find(b => b.on)?.say || scene.hint;
  if (scene.range) { const {name, min, max, step, value, input} = scene.range, label = document.createElement('label'), range = ui.range = Object.assign(document.createElement('input'), {type: 'range', min, max, step, value}); label.className = 'play-range'; label.append(name, range); range.addEventListener('input', () => { input(range.value); kick(); }); panel.append(label); }
  const row = document.createElement('div'); row.className = 'play-row'; panel.append(row);
  for (const b of scene.buttons || []) { const el = document.createElement('button'); el.type = 'button'; el.className = 'tag hand'; el.textContent = b.name; if (scene.pick) el.setAttribute('aria-pressed', !!b.on); el.addEventListener('click', () => { b.press(s); if (b.say) ui.say(b.say); if (scene.pick) row.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === el)); kick(); }); row.append(el); }
  panel.append(said);
  let seen = true, frame = 0, last = 0;
  const size = () => { const r = Math.min(devicePixelRatio || 1, innerWidth < 768 ? 2 : 1.75), a = title.getBoundingClientRect(), b = show.getBoundingClientRect(); s.w = a.width; s.h = a.height; s.x = b.left - a.left; s.y = b.top - a.top; s.bw = b.width; s.bh = b.height; canvas.width = s.w * r; canvas.height = s.h * r; c.setTransform(r, 0, 0, r, 0, 0); paint(); };
  const paint = () => { if (!s.w) return; c.clearRect(0, 0, s.w, s.h); c.globalAlpha = 1; c.save(); scene.draw(c, s, ui); c.restore(); s.dx = 0; };
  const tick = now => { frame = 0; s.dt = Math.min(.05, (now - last) / 1000); last = now; s.t += s.dt; paint(); wake(); };
  const wake = () => { if (!frame && seen && !document.hidden && !s.still) { if (performance.now() - last > 200) last = performance.now(); frame = requestAnimationFrame(tick); } };
  // Without motion the picture only changes when someone uses it.
  const kick = () => { if (s.still) for (let i = 0; i < 40; i++) { s.dt = .05; s.t += .05; paint(); } };
  const move = e => { const a = title.getBoundingClientRect(), x = e.clientX - a.left; s.dx = x - s.mx; if (Math.abs(s.dx) > 300) s.dx = 0; s.mx = x; s.my = e.clientY - a.top; s.over = true; };
  title.addEventListener('pointermove', move, {passive: true}); title.addEventListener('pointerleave', () => { s.over = false; s.mx = s.my = -1e4; });
  show.addEventListener('click', e => { if (e.target.closest('button, label, input')) return; move(e); scene.tap?.(s); kick(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(title); document.addEventListener('visibilitychange', wake); still.addEventListener('change', () => { s.still = still.matches; wake(); });
  new ResizeObserver(size).observe(title); document.fonts.ready.then(paint); wake();
}
