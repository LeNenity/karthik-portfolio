// Drawn things that several pictures share: trees that differ from one another, bushes and clouds.
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
export const seeded = n => () => ((n = Math.imul(n ^ n >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

// ---- clouds: seven different ones, each painted once per colour. A cloud is a few lumps on a soft, flat foot.
const CLOUDS = [
  [[50, 74, 20], [82, 58, 27], [122, 44, 35], [164, 56, 28], [200, 70, 21], [228, 80, 13]],
  [[40, 80, 13], [68, 70, 20], [104, 62, 24], [142, 66, 21], [180, 58, 26], [214, 70, 19], [244, 80, 12]],
  [[62, 72, 22], [96, 50, 31], [136, 60, 27], [172, 72, 20]],
  [[34, 82, 10], [60, 76, 15], [92, 70, 19], [128, 74, 16], [160, 78, 13], [192, 72, 18], [226, 78, 14], [254, 84, 8]],
  [[52, 78, 16], [80, 66, 24], [112, 74, 18], [150, 54, 31], [190, 64, 25], [220, 78, 15]],
  [[70, 76, 17], [104, 64, 25], [140, 74, 18], [168, 80, 13]],
  [[44, 80, 13], [74, 62, 26], [108, 40, 36], [150, 48, 33], [186, 66, 24], [216, 78, 15]]
], painted = new Map();
export function cloud(c, x, y, k, kind = 0, top = '#ffffff', low = '#ffffff') {
  kind = Math.abs(Math.round(kind)) % 7; const key = kind + top + low; let el = painted.get(key);
  if (!el) {
    el = document.createElement('canvas'); el.width = 580; el.height = 212; const g = el.getContext('2d'), parts = CLOUDS[kind], l = parts[0][0] - parts[0][2] * .7, r = parts.at(-1)[0] + parts.at(-1)[2] * .7; g.scale(2, 2);
    const body = (dx, dy, q) => { g.beginPath(); for (const [a, b, s] of parts) { g.moveTo(a + dx + s * q, b + dy); g.arc(a + dx, b + dy, s * q, 0, TAU); } g.fill(); };
    g.fillStyle = low; body(0, 0, 1); g.beginPath(); g.roundRect(l - 8, 74, r - l + 16, 20, 10); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = top; body(-3, -7, .97); g.globalCompositeOperation = 'destination-out'; const f = g.createLinearGradient(0, 66, 0, 98); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = f; g.fillRect(0, 60, 290, 46);
    painted.set(key, el);
  }
  c.drawImage(el, x - 145 * k, y - 62 * k, 290 * k, 106 * k);
}

// ---- trees
// The edge of a crown: small uneven lobes, so it reads as leaves and not as a ball.
const crown = (c, x, y, rx, ry, color, r, lobes = 13, rough = .16) => {
  const turn = r() * TAU, pts = Array.from({length: lobes}, (_, i) => { const a = turn + (i + (r() - .5) * .5) / lobes * TAU, q = 1 - r() * rough; return [x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q]; });
  c.fillStyle = color; c.beginPath(); c.moveTo(...pts[0]);
  for (let i = 0; i < lobes; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % lobes], mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(mx - x, my - y) || 1, out = Math.hypot(bx - ax, by - ay) * .52; c.quadraticCurveTo(mx + (mx - x) / l * out, my + (my - y) / l * out, bx, by); }
  c.fill();
};
const flecks = (c, x, y, rx, ry, color, r, n, size) => { c.fillStyle = color; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * .82; c.beginPath(); c.ellipse(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, size * (.7 + r() * .7), size * .42, r() * 3, 0, TAU); c.fill(); } };
const wood = (c, color, x, y, high, w, lean = 0) => { c.fillStyle = color; c.beginPath(); c.moveTo(x - w, y + 2); c.quadraticCurveTo(x - w * .45, y - high * .3, x + lean - w * .32, y - high); c.lineTo(x + lean + w * .32, y - high); c.quadraticCurveTo(x + w * .5, y - high * .3, x + w, y + 2); c.fill(); };
const twig = (c, color, w, ...p) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke(); };
/** kind: wide, tall, round, pine, birch, bare. `leaf` is [shade, middle, light]. Stands on (x, y), about 100 z high. */
export function plant(c, kind, x, y, z, leaf, seed = 1, bark = '#6f4b34') {
  const r = seeded(seed * 97 + 5), [a, b, d] = leaf; for (let i = 0; i < 3; i++) r();
  if (kind === 'wide') {
    wood(c, bark, x, y, 52 * z, 6 * z); twig(c, bark, 4 * z, x, y - 34 * z, x - 9 * z, y - 48 * z, x - 26 * z, y - 56 * z); twig(c, bark, 4 * z, x, y - 38 * z, x + 10 * z, y - 50 * z, x + 25 * z, y - 60 * z);
    crown(c, x - 27 * z, y - 60 * z, 25 * z, 17 * z, a, r); crown(c, x + 28 * z, y - 63 * z, 25 * z, 18 * z, a, r); crown(c, x + 3 * z, y - 74 * z, 36 * z, 23 * z, b, r, 16); crown(c, x - 13 * z, y - 82 * z, 19 * z, 11 * z, d, r, 11); flecks(c, x, y - 70 * z, 40 * z, 20 * z, d, r, 10, 2.6 * z);
  } else if (kind === 'tall') {
    wood(c, bark, x, y, 40 * z, 4.6 * z); crown(c, x, y - 58 * z, 17 * z, 41 * z, a, r, 17, .13); crown(c, x - 3 * z, y - 63 * z, 12.5 * z, 34 * z, b, r, 14, .15); crown(c, x - 6 * z, y - 74 * z, 6 * z, 17 * z, d, r, 9); flecks(c, x, y - 58 * z, 13 * z, 32 * z, d, r, 8, 2.2 * z);
  } else if (kind === 'pine') {
    wood(c, bark, x, y, 30 * z, 4.4 * z); for (let i = 0; i < 4; i++) { const w = (29 - i * 6) * z, top = y - (48 + i * 19) * z, low = y - (17 + i * 18) * z; c.fillStyle = i % 2 ? b : a; c.beginPath(); c.moveTo(x, top - 6 * z); c.quadraticCurveTo(x + w * .35, mix(top, low, .55), x + w, low); for (let n = 5; n >= -5; n--) c.lineTo(x + n / 5.4 * w, low + (n % 2 ? 4.5 : -1) * z); c.quadraticCurveTo(x - w * .35, mix(top, low, .55), x, top - 6 * z); c.fill(); } c.fillStyle = d; c.beginPath(); c.moveTo(x, y - 111 * z); c.lineTo(x - 7 * z, y - 91 * z); c.lineTo(x - 1 * z, y - 93 * z); c.fill();
  } else if (kind === 'birch') {
    wood(c, '#efe6d6', x, y, 78 * z, 3.6 * z, 5 * z); c.fillStyle = '#6b5a4c'; for (let i = 0; i < 6; i++) c.fillRect(x - 1.6 * z + i * .7 * z, y - (10 + i * 9) * z, 3 * z, 1.5 * z); twig(c, '#d9cdb9', 2 * z, x + 3 * z, y - 46 * z, x + 8 * z, y - 56 * z, x + 20 * z, y - 62 * z); twig(c, '#d9cdb9', 2 * z, x + 2 * z, y - 38 * z, x - 5 * z, y - 48 * z, x - 14 * z, y - 52 * z);
    for (const [dx, dy, w, h, q] of [[-14, -54, 12, 9, a], [21, -64, 13, 10, a], [4, -78, 19, 15, b], [-9, -70, 13, 10, b], [1, -86, 10, 7, d]]) crown(c, x + dx * z, y + dy * z, w * z, h * z, q, r, 10, .2);
  } else if (kind === 'bare') {
    wood(c, bark, x, y, 46 * z, 5.4 * z, 2 * z); for (const [h, tx, ty, w] of [[28, -24, -58, 3], [34, 26, -66, 3], [44, -9, -88, 3.2], [44, 13, -84, 2.6]]) { twig(c, bark, w * z, x + 1.4 * z, y - h * z, x + tx * .3 * z, y + (ty * .72) * z, x + tx * z, y + ty * z); for (const q of [-1, 1]) twig(c, bark, 1.3 * z, x + tx * .66 * z, y + ty * .86 * z, x + (tx * .8 + q * 4) * z, y + (ty * .96) * z, x + (tx + q * 10) * z, y + (ty - 7 + q * 2) * z); }
    flecks(c, x, y - 70 * z, 25 * z, 17 * z, b, r, 11, 3 * z); flecks(c, x, y - 70 * z, 25 * z, 17 * z, d, r, 6, 3 * z);
  } else {
    wood(c, bark, x, y, 44 * z, 5 * z); twig(c, bark, 3 * z, x, y - 30 * z, x + 5 * z, y - 42 * z, x + 13 * z, y - 48 * z); crown(c, x, y - 62 * z, 29 * z, 30 * z, a, r, 17); crown(c, x - 4 * z, y - 67 * z, 23 * z, 23 * z, b, r, 14); crown(c, x - 9 * z, y - 76 * z, 12 * z, 11 * z, d, r, 10); flecks(c, x, y - 62 * z, 26 * z, 26 * z, d, r, 9, 2.4 * z);
  }
}
export const shrub = (c, x, y, z, a, b, seed = Math.round(x)) => { const r = seeded(seed + 11); crown(c, x - 16 * z, y - 9 * z, 15 * z, 12 * z, a, r, 9); crown(c, x + 17 * z, y - 9 * z, 16 * z, 12 * z, a, r, 9); crown(c, x, y - 14 * z, 20 * z, 16 * z, b, r, 11); c.fillStyle = a; c.fillRect(x - 28 * z, y - 7 * z, 56 * z, 8 * z); };
export const LEAF = {
  autumn: [['#c2512a', '#de7434', '#f0984a'], ['#b23d2b', '#d15a37', '#e8804e'], ['#c98a2c', '#e2ac3f', '#f4cb63'], ['#9b7a35', '#b99845', '#d3b663'], ['#a5472c', '#c4653a', '#dc8850']],
  summer: [['#4f8a45', '#68a552', '#8cc46a'], ['#3f7d4c', '#559a5a', '#7bb871'], ['#6b9a3f', '#86b44d', '#a9cd68'], ['#4a8a63', '#62a676', '#86c08f']],
  spring: [['#e58fae', '#f2adc3', '#fbd0dc'], ['#5f9a55', '#7bb365', '#a0cd7f'], ['#eda0b0', '#f7bfc6', '#fddedf'], ['#79a950', '#95c062', '#b9d985']],
  night: [['#2f2c5c', '#3c3870', '#504a88'], ['#28305e', '#343f74', '#47548e'], ['#3a2f63', '#4a3c78', '#614f92']]
};
