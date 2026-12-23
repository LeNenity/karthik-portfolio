// Self-contained 3D scene: procedural tree, instanced canopy, hill, sky, particles, camera.
// Content never touches this file; it only receives a stop position (0 … STOPS.length - 1).
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DirectionalLight, DoubleSide, FogExp2,
  HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshDepthMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, RGBADepthPacking, Scene,
  ShaderMaterial, SphereGeometry, BackSide, Vector3, WebGLRenderer
} from './vendor/three.min.js';
import {Landscape, PATH_GLSL, pathMask} from './Landscape.js';
import {SEASONS, STOPS, MOTION, CAMERA, QUALITY, NIGHT} from './seasons.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ terrain */
const hill = (x, z) => {
  const r2 = x * x + z * z;
  const away = clamp(r2 / 60);
  return -r2 / 118 + away * (.13 * Math.sin(x * .31 + 1.2) * Math.cos(z * .27) + .06 * Math.sin(x * .8 + z * .6));
};

/* --------------------------------------------------------------- tree growth */
// Space colonisation: limbs grow towards free points in the crown, which is how
// real trees fill space, so the bare winter silhouette stays believable.
function growTree(random) {
  const points = [];
  while (points.length < 2700) {
    const a = random() * TAU, u = random(), r = Math.pow(random(), .4);
    const wide = 4.95 * (1 + .13 * Math.sin(a * 2 + .6) + .08 * Math.sin(a * 5 + 2));
    const up = u * 2 - 1;
    const ring = Math.sqrt(1 - up * up);
    const y = 4.2 + up * r * (up > 0 ? 3.25 : 1.9) - ring * r * .35;
    points.push({x: Math.cos(a) * ring * r * wide + .15, y, z: Math.sin(a) * ring * r * wide, near: 0, d: 1e9});
  }
  const nodes = [{x: 0, y: -.35, z: 0, parent: -1, kids: 0}];
  const step = .22;
  for (let i = 1; i < 10; i++) {
    nodes.push({x: Math.sin(i * .42) * .12, y: -.35 + i * step, z: Math.sin(i * .3 + 1) * .07 - .06, parent: i - 1, kids: 0});
  }
  let from = 0;
  for (let pass = 0; pass < 90; pass++) {
    for (const p of points) {
      for (let n = Math.max(from, 7); n < nodes.length; n++) {
        const q = nodes[n], d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
        if (d < p.d) { p.d = d; p.near = n; }
      }
    }
    from = nodes.length;
    const pull = new Map();
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      if (p.d < .13) { points.splice(i, 1); continue; }
      if (p.d > 16) continue;
      const q = nodes[p.near], d = Math.sqrt(p.d);
      const v = pull.get(p.near) || [0, 0, 0];
      v[0] += (p.x - q.x) / d; v[1] += (p.y - q.y) / d; v[2] += (p.z - q.z) / d;
      pull.set(p.near, v);
    }
    if (!pull.size) break;
    for (const [index, v] of pull) {
      const q = nodes[index];
      if (q.kids > 2) continue;
      const back = nodes[q.parent] || q;
      // Keep some of the parent's heading so limbs curve instead of kinking.
      let x = v[0] + (q.x - back.x) / step * .9 + (random() - .5) * .5;
      let y = v[1] + (q.y - back.y) / step * .9 + .12 + (random() - .5) * .4;
      let z = v[2] + (q.z - back.z) / step * .9 + (random() - .5) * .5;
      const l = Math.hypot(x, y, z) || 1;
      nodes.push({x: q.x + x / l * step, y: q.y + y / l * step, z: q.z + z / l * step, parent: index, kids: 0});
      q.kids++;
    }
  }
  // Pipe model: a limb is as thick as everything it carries.
  const power = 2.2;
  for (const n of nodes) n.w = 0;
  for (let i = nodes.length - 1; i > 0; i--) {
    const n = nodes[i];
    if (!n.w) { n.w = Math.pow(.0085, power); n.tip = true; }
    nodes[n.parent].w += n.w;
  }
  const thick = Math.pow(nodes[0].w, 1 / power);
  for (const n of nodes) n.r = Math.pow(n.w, 1 / power) * (.4 / thick) + .003;
  return nodes;
}

function limbGeometry(nodes) {
  const children = nodes.map(() => []);
  nodes.forEach((n, i) => { if (i) children[n.parent].push(i); });
  const paths = [];
  const stack = [[-1, 0]];
  while (stack.length) {
    const [origin, first] = stack.pop();
    const path = origin >= 0 ? [origin, first] : [first];
    let at = first;
    while (children[at].length) {
      const kids = children[at].slice().sort((a, b) => nodes[b].r - nodes[a].r);
      for (const kid of kids.slice(1)) stack.push([at, kid]);
      path.push(at = kids[0]);
    }
    paths.push(path);
  }
  const position = [], normal = [], index = [], along = [];
  const t = new Vector3(), side = new Vector3(), up = new Vector3(), last = new Vector3();
  for (const path of paths) {
    if (path.length < 2) continue;
    let pts = path.map(i => new Vector3(nodes[i].x, nodes[i].y, nodes[i].z));
    const radii = path.map((i, k) => k === 0 && path[0] ? Math.min(nodes[i].r, nodes[path[1]].r * 1.25) : nodes[i].r);
    for (let pass = 0; pass < 2; pass++) {
      pts = pts.map((p, i) => i && i < pts.length - 1 ? p.clone().multiplyScalar(.5).addScaledVector(pts[i - 1], .25).addScaledVector(pts[i + 1], .25) : p);
    }
    const trunk = path[0] === 0;
    const sides = trunk ? 18 : radii[0] > .1 ? 9 : radii[0] > .035 ? 6 : 4;
    const base = position.length / 3;
    side.set(1, 0, 0);
    pts.forEach((p, i) => {
      t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
      if (!i) { if (Math.abs(t.x) > .9) side.set(0, 0, 1); }
      side.addScaledVector(t, -side.dot(t)).normalize();
      up.crossVectors(t, side);
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * TAU;
        let r = radii[i];
        if (trunk) {
          const foot = Math.exp(-Math.max(0, p.y + .1) * 1.75);
          r *= 1 + foot * (.95 + .5 * Math.sin(a * 5 + .7) + .16 * Math.sin(a * 3)) + .05 * Math.sin(a * 6 + p.y * 1.6);
        }
        const c = Math.cos(a), q = Math.sin(a);
        const nx = side.x * c + up.x * q, ny = side.y * c + up.y * q, nz = side.z * c + up.z * q;
        position.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
        normal.push(nx, ny, nz);
        along.push(a / TAU, radii[i]);
      }
      if (i) for (let s = 0; s < sides; s++) {
        const a = base + (i - 1) * (sides + 1) + s, b = a + sides + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    });
    last.copy(t);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('aLimb', new BufferAttribute(new Float32Array(along), 2));
  g.setIndex(index);
  return g;
}

/* ---------------------------------------------------------------- textures */
// Left half: broad leaves. Right half: five-petal blossom. Red = light, alpha = shape.
function foliageTexture(random) {
  const size = 256, canvas = document.createElement('canvas');
  canvas.width = size * 2; canvas.height = size;
  const c = canvas.getContext('2d');
  const shade = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  for (let i = 0; i < 40; i++) {
    const a = random() * TAU, d = Math.sqrt(random()) * 98, l = 27 + random() * 15;
    const v = Math.round(130 + i / 40 * 95 + random() * 30);
    c.save();
    c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    c.rotate(a + (random() - .5) * 1.7);
    c.fillStyle = shade(v);
    c.beginPath();
    c.moveTo(-l * .5, 0);
    c.bezierCurveTo(-l * .2, -l * .42, l * .3, -l * .34, l * .6, 0);
    c.bezierCurveTo(l * .3, l * .34, -l * .2, l * .42, -l * .5, 0);
    c.fill();
    c.strokeStyle = shade(Math.min(255, v + 26), .7);
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-l * .45, 0); c.lineTo(l * .5, 0); c.stroke();
    c.restore();
  }
  for (let i = 0; i < 34; i++) {
    const a = random() * TAU, d = Math.sqrt(random()) * 92, s = 13 + random() * 7;
    const v = Math.round(160 + i / 34 * 75 + random() * 18);
    c.save();
    c.translate(size + 128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    c.rotate(random() * TAU);
    c.scale(1, .72 + random() * .28);
    for (let p = 0; p < 5; p++) {
      c.rotate(TAU / 5);
      c.fillStyle = shade(v - (p % 2) * 9);
      c.beginPath(); c.ellipse(s * .78, 0, s * .72, s * .52, 0, 0, TAU); c.fill();
    }
    c.fillStyle = shade(120);
    c.beginPath(); c.arc(0, 0, s * .23, 0, TAU); c.fill();
    c.restore();
  }
  // Keep grey behind the cut-out so filtered edges never pick up a dark or bright outline.
  const drawn = c.getImageData(0, 0, size * 2, size).data, data = new Uint8Array(drawn.length);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = drawn[i + 3] > 200 ? drawn[i] : 128;
    data[i + 3] = drawn[i + 3];
  }
  const texture = new DataTexture(data, size * 2, size);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Four cells: daisy, petal, leaf, soft dot.
function spriteTexture() {
  const s = 128, canvas = document.createElement('canvas');
  canvas.width = s * 4; canvas.height = s;
  const c = canvas.getContext('2d');
  c.translate(64, 64);
  for (let i = 0; i < 13; i++) {
    c.rotate(TAU / 13);
    c.fillStyle = i % 2 ? '#ffffff' : '#ece9e2';
    c.beginPath(); c.ellipse(36, 0, 23, 8.5, 0, 0, TAU); c.fill();
  }
  c.fillStyle = '#f0b52c'; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill();
  c.fillStyle = '#d8921a'; c.beginPath(); c.arc(3, 4, 8, 0, TAU); c.fill();
  c.setTransform(1, 0, 0, 1, s + 64, 64);
  let g = c.createLinearGradient(-50, 0, 50, 0);
  g.addColorStop(0, '#dcdcdc'); g.addColorStop(1, '#ffffff');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-50, 0);
  c.bezierCurveTo(-26, -42, 30, -46, 48, -14); c.lineTo(38, 0); c.lineTo(48, 14);
  c.bezierCurveTo(30, 46, -26, 42, -50, 0); c.fill();
  c.setTransform(1, 0, 0, 1, s * 2 + 64, 64);
  c.fillStyle = '#e9e9e9';
  c.beginPath(); c.moveTo(-54, 0); c.bezierCurveTo(-24, -40, 22, -36, 54, 0); c.bezierCurveTo(22, 36, -24, 40, -54, 0); c.fill();
  c.strokeStyle = '#a8a8a8'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-56, 0); c.lineTo(46, 0);
  for (const x of [-26, -4, 18]) { c.moveTo(x, 0); c.lineTo(x + 14, -17); c.moveTo(x, 0); c.lineTo(x + 14, 17); }
  c.stroke();
  c.setTransform(1, 0, 0, 1, s * 3 + 64, 64);
  g = c.createRadialGradient(0, 0, 0, 0, 0, 58);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(-64, -64, 128, 128);
  return canvas;
}

// Whole plants, stem and all, painted into sixteen 128 x 256 cells. The foot is at the bottom centre.
const PLANTS = ['daisy', 'poppy', 'cornflower', 'lavender', 'buttercup', 'tulip', 'bluebell', 'narcissus',
  'goldenrod', 'toadstool', 'mushroom', 'seedhead', 'fern', 'snowdrop', 'berries', 'frosted'];

function plantTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d');
  c.lineCap = 'round';
  const oval = (x, y, rx, ry, turn, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); };
  const line = (color, width, ...p) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke();
  };
  const blade = (x, y, tx, ty, w, fill) => {
    c.fillStyle = fill; c.beginPath(); c.moveTo(x - w * .4, y);
    c.quadraticCurveTo((x + tx) / 2 - w, (y + ty) / 2, tx, ty); c.quadraticCurveTo((x + tx) / 2 + w, (y + ty) / 2, x + w * .4, y); c.fill();
  };
  const petals = (x, y, n, reach, rx, ry, fills, squash = .72) => {
    c.save(); c.translate(x, y); c.scale(1, squash);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + .3; oval(Math.cos(a) * reach, Math.sin(a) * reach, rx, ry, a, fills[i % fills.length]); }
    c.restore();
  };
  // Three stems of different heights make each plant read as a small clump.
  const stems = [[64, 74, 60], [34, 128, 48], [96, 112, 70]];
  const clump = (green, leaf, head, scale = [1, .78, .86]) => {
    stems.forEach(([x, y, bend], i) => line(green, 5, 64 + (x - 64) * .2, 256, bend, 180, x, y));
    if (leaf) leaf();
    stems.forEach(([x, y], i) => { c.save(); c.translate(x, y); c.scale(scale[i], scale[i]); head(i); c.restore(); });
  };
  const grassy = (fill, w = 9) => () => { blade(58, 256, 18, 168, w, fill); blade(70, 256, 112, 160, w, fill); blade(64, 256, 50, 140, w, fill); };
  const draw = {
    daisy: () => clump('#4f8a34', grassy('#5d9a3c', 7), () => { petals(0, 0, 12, 19, 13, 5.5, ['#ffffff', '#eceae4']); oval(0, 0, 9, 7, 0, '#f2b62e'); }),
    poppy: () => clump('#4c7a35', grassy('#588a3c', 7), () => {
      petals(0, 0, 4, 13, 20, 19, ['#d92f22', '#ee4a30'], .8); petals(0, 3, 3, 8, 14, 13, ['#f4593a', '#e03a26'], .8); oval(0, 2, 7, 6, 0, '#2a1a1c'); }),
    cornflower: () => clump('#5b8250', grassy('#6b935c', 6), () => { petals(0, 0, 9, 17, 12, 6, ['#3f62d8', '#5b83ee']); petals(0, 0, 6, 8, 7, 4, ['#7a4fd0', '#9068e0']); }),
    lavender: () => clump('#6d8a5e', grassy('#7d9a6c', 5), () => {
      for (let i = 0; i < 9; i++) { const y = -20 + i * 9; oval(-6, y, 7.5, 5.5, .5, i % 2 ? '#8662cf' : '#9d7be2'); oval(6, y + 4, 7.5, 5.5, -.5, i % 2 ? '#a88bea' : '#7a57c4'); } oval(0, -27, 5, 8, 0, '#b59af0'); }),
    buttercup: () => clump('#56913a', grassy('#64a044', 7), () => { petals(0, 0, 5, 11, 11, 10, ['#ffd21f', '#f6bd12']); oval(0, 0, 6, 5, 0, '#e09a10'); }),
    tulip: () => clump('#4f8f3c', grassy('#5fa24a', 15), i => {
      const [a, b, d] = [['#e8437a', '#f66d98', '#c92f63'], ['#f7a531', '#ffc35a', '#e0851c'], ['#f4eef4', '#ffffff', '#e4c8dc']][i];
      oval(-11, -4, 11, 24, -.14, d); oval(11, -4, 11, 24, .14, d); oval(0, -2, 14, 26, 0, a); oval(-3, -5, 6, 18, 0, b); }),
    bluebell: () => clump('#4b7f49', grassy('#5a9456', 11), i => {
      for (let k = 0; k < 5; k++) { const s = k % 2 ? 1 : -1, y = -14 + k * 14; line('#5a8f5c', 3, 0, y - 6, s * 8, y - 8, s * 12, y); oval(s * 12, y + 6, 8, 10, s * -.2, k % 2 ? '#6f7fe8' : '#5566d6'); oval(s * 12, y + 13, 9, 3.5, 0, '#8f9cf5'); } }),
    narcissus: () => clump('#4f8f45', grassy('#60a254', 11), i => { petals(0, 0, 6, 16, 14, 8, i ? ['#fffbe8', '#f6efcf'] : ['#ffe45c', '#fbd63c'], .85); oval(0, 1, 11, 9, 0, '#f79a1c'); oval(0, 2, 6.5, 5, 0, '#d9740e'); }),
    goldenrod: () => clump('#7c7a35', grassy('#8f8a3c', 7), () => {
      for (let i = 0; i < 34; i++) { const t = i / 34, s = i % 2 ? 1 : -1; oval(s * (4 + t * 21) * random(), -28 + t * 58, 6, 5, 0, ['#f0b429', '#dd9a18', '#ffcb4d'][i % 3]); } }),
    toadstool: () => { for (const [x, y, k] of [[56, 176, 1], [96, 212, .62], [22, 222, .5]]) {
      c.save(); c.translate(x, y); c.scale(k, k);
      c.fillStyle = '#f1e6d2'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.lineTo(13, (256 - y) / k); c.lineTo(-13, (256 - y) / k); c.fill(); oval(0, 17, 15, 5, 0, '#dccdb2');
      c.fillStyle = '#cf2a1e'; c.beginPath(); c.moveTo(-41, 6); c.bezierCurveTo(-36, -46, 36, -46, 41, 6); c.quadraticCurveTo(0, 17, -41, 6); c.fill();
      for (const [a, b, q] of [[-18, -9, 6], [3, -23, 6.5], [21, -7, 5.5], [1, -3, 5], [-31, 2, 4], [32, 3, 3.5]]) oval(a, b, q, q * .8, 0, '#fff4e4'); c.restore(); } },
    mushroom: () => { for (const [x, y, k] of [[50, 190, .9], [84, 208, .8], [26, 222, .6]]) {
      c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#e4d2b4'; c.fillRect(-7, 0, 14, (256 - y) / k);
      c.fillStyle = '#9a6236'; c.beginPath(); c.moveTo(-32, 6); c.bezierCurveTo(-28, -30, 28, -30, 32, 6); c.quadraticCurveTo(0, 14, -32, 6); c.fill(); oval(-8, -9, 11, 5, -.3, '#ba8050'); c.restore(); } },
    seedhead: () => clump('#a4824a', grassy('#b5954f', 6), () => { for (let i = 0; i < 9; i++) { const y = -30 + i * 8; oval(-6, y, 5, 9, .5, '#c9a25c'); oval(6, y + 3, 5, 9, -.5, '#a87f40'); } }),
    fern: () => { for (const [tx, ty] of [[14, 128], [44, 78], [88, 86], [118, 136]]) for (let i = 2; i <= 11; i++) {
      const t = i / 11, x = 64 + (tx - 64) * t * t * .6 + (tx - 64) * t * .4, y = 256 + (ty - 256) * (1 - (1 - t) ** 1.6), l = 13 * (1.15 - t);
      const a = Math.atan2(ty - 256, tx - 64); for (const s of [1, -1]) oval(x + Math.cos(a + s) * l * .8, y + Math.sin(a + s) * l * .8, l, 3.6, a + s, i % 2 ? '#b8652a' : '#d18436'); } },
    snowdrop: () => clump('#5c8a5c', grassy('#6d9d6c', 8), () => { line('#5c8a5c', 4, 0, 0, 6, -14, 13, -2); oval(13, 4, 5, 5, 0, '#7cb07a'); oval(6, 17, 6.5, 15, .28, '#ffffff'); oval(20, 17, 6.5, 15, -.28, '#e9f0f6'); oval(13, 18, 6.5, 15, 0, '#ffffff'); }, [.95, .85, .9]),
    berries: () => { for (const [x, y, bx] of [[60, 60, 78], [22, 104, 44], [108, 92, 84], [92, 146, 74]]) { line('#5a4038', 5, 64, 256, bx, 170, x, y);
      for (let i = 0; i < 7; i++) { const t = i / 7; oval(x + (random() - .5) * 26 + (64 - x) * t * .4, y + t * 70, 7.5, 7.5, 0, i % 2 ? '#cf2032' : '#a81428'); } oval(x, y - 5, 11, 5, 0, '#ffffff'); } },
    frosted: () => clump('#a9a296', grassy('#c9d3da', 6), () => { for (let i = 0; i < 9; i++) { const a = -Math.PI + i / 8 * Math.PI; line('#c4c6c4', 3, 0, 8, Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 25, Math.sin(a) * 25); oval(Math.cos(a) * 26, Math.sin(a) * 26, 6, 5, 0, '#ffffff'); } })
  };
  PLANTS.forEach((name, i) => {
    c.save(); c.translate(i % 8 * 128, Math.floor(i / 8) * 256);
    c.beginPath(); c.rect(2, 2, 124, 254); c.clip();
    draw[name](); c.restore();
  });
  return canvas;
}

/* ----------------------------------------------------------------- shaders */
// The season change travels through the world as a soft wave. `phase` is 0 … 1.
const SWEEP = `
  uniform float uMix, uSweep;
  float sweep(float phase) { return smoothstep(0., 1., clamp(uMix * (1. + uSweep) - phase * uSweep, 0., 1.)); }`;

const WIND = `
  uniform float uTime, uWind;
  vec3 wind(vec3 p, float phase) {
    float gust = .6 + .4 * sin(uTime * .37 + p.x * .22 + p.z * .13);
    return uWind * gust * vec3(
      sin(uTime * 1.05 + p.x * .55 + phase * 6.) * .6 + sin(uTime * 2.3 + p.y * 1.3 + phase * 11.) * .25,
      sin(uTime * 1.4 + p.z * .8 + phase * 9.) * .28,
      cos(uTime * .85 + p.z * .6 + phase * 4.) * .45 + sin(uTime * 2.7 + p.x * 1.1 + phase * 7.) * .18);
  }`;

const LEAF_VERTEX = `
  attribute vec3 aAt, aOut;
  attribute vec4 aRandom;   // rank, tint, spin, size
  attribute vec2 aClump;    // clump seed, depth in crown
  uniform float uDensityA, uDensityB, uScaleA, uScaleB, uBlossomA, uBlossomB;
  ${SWEEP} ${WIND}
  varying vec2 vLeafUv;
  varying float vSeason;
  vec4 leafPosition() {
    float phase = clamp((7.6 - aAt.y) / 6.5 * .72 + aClump.x * .28, 0., 1.);
    float m = sweep(phase);
    vSeason = m;
    float density = mix(uDensityA, uDensityB, m);
    float grown = smoothstep(density + .035, density - .035, aRandom.x);
    // Clusters close briefly as they change, so the shape swap is never visible.
    float blossom = step(.5, mix(uBlossomA, uBlossomB, step(.5, m)));
    float swap = 1. - abs(uBlossomA - uBlossomB) * .55 * pow(1. - abs(m * 2. - 1.), 2.);
    float size = aRandom.w * grown * mix(uScaleA, uScaleB, m) * swap;
    vec3 sway = wind(aAt, aClump.x) * .085 * (.4 + length(aAt.xz) * .2);
    float spin = aRandom.z * 6.2832 + sin(uTime * 1.9 + aRandom.y * 40.) * .07 * uWind;
    vec2 corner = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy * size;
    vLeafUv = vec2((uv.x + blossom) * .5, uv.y);
    vec4 view = viewMatrix * vec4(aAt + sway, 1.);
    view.xy += corner;
    return view;
  }`;

export class TreeScene {
  constructor(canvas, {level = 0, mobile = false, still = false, dark = false} = {}) {
    this.canvas = canvas;
    this.level = level;
    this.mobile = mobile;
    this.still = still;
    this.position = this.target = 0;
    this.night = this.nightTarget = dark ? 1 : 0;
    this.time = 0;
    this.frameCount = 0;
    this.trash = [];

    this.renderer = new WebGLRenderer({canvas, antialias: level < 2 || devicePixelRatio < 2, powerPreference: 'high-performance'});
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new Scene();
    this.scene.fog = new FogExp2('#ffffff', .01);
    this.camera = new PerspectiveCamera(CAMERA.fov, 1, .3, 240);

    const c = () => new Color();
    this.shared = {
      uTime: {value: 0}, uWind: {value: 1}, uMix: {value: 0}, uSweep: {value: MOTION.sweep},
      uSunDirection: {value: new Vector3()}, uKeyDirection: {value: new Vector3()},
      uKeyColor: {value: c()}, uAmbient: {value: c()}, uBounce: {value: c()},
      uHorizon: {value: c()}, uFog: {value: .01}, uNight: {value: 0}
    };
    const random = seeded(20261);
    this.buildLights();
    this.buildSky();
    this.buildTree(random);
    this.buildCanopy(random);
    this.buildGround(random);
    this.buildSprites(random);
    this.buildPlanting(seeded(77));
    this.landscape = new Landscape(this.scene, this.shared, SWEEP, seeded(41), thing => this.keep(thing), this.nodes);
    this.setQuality(level);
    this.update(0);
  }

  keep(thing) { this.trash.push(thing); return thing; }
  uniforms(extra = {}) { return {...this.shared, ...extra}; }

  buildLights() {
    this.key = new DirectionalLight('#fff', 3);
    this.key.castShadow = true;
    const s = this.key.shadow;
    Object.assign(s.camera, {left: -9, right: 9, top: 8, bottom: -7, near: 1, far: 60});
    s.bias = -.0012; s.normalBias = .05; s.radius = 3.2;
    this.hemi = new HemisphereLight('#fff', '#888', 1);
    this.scene.add(this.key, this.key.target, this.hemi);
  }

  buildSky() {
    this.skyUniforms = this.uniforms({
      uTop: {value: new Color()}, uMid: {value: new Color()}, uSunColor: {value: new Color()}, uGlow: {value: 1}
    });
    const sky = new Mesh(this.keep(new SphereGeometry(120, 40, 24)), this.keep(new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHorizon, uSunColor, uSunDirection; uniform float uGlow, uNight;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y + .035;
          float facing = dot(normalize(d.xz), normalize(uSunDirection.xz)) * .5 + .5;
          // Warm air pools around the sun and thins out away from it.
          float low = exp(-max(h, 0.) * mix(11., 7.4, facing));
          vec3 col = mix(uMid, uTop, smoothstep(.05, .44, h));
          col = mix(col, uHorizon, clamp(low * mix(.66, 1., facing), 0., 1.));
          float s = max(dot(d, uSunDirection), 0.);
          float day = 1. - uNight * .75;
          col += uSunColor * uGlow * day * (pow(s, 7.) * .13 + pow(s, 60.) * .28 + pow(s, 700.) * .7);
          col = mix(col, vec3(1., .985, .94), smoothstep(.99945, .9997, s) * clamp(uGlow, 0., 1.) * (1. - uNight * .4));
          vec3 cell = floor(d * 190.);
          float star = step(.9982, hash(cell)) * smoothstep(.5, .1, length(fract(d * 190.) - .5));
          col += star * uNight * smoothstep(.08, .4, h) * .9;
          col += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.;
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`
    })));
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);
  }

  // Lambert surfaces keep Three's shadows and fog; only their colour is replaced.
  surface(options, uniforms, vertex, fragment) {
    const material = this.keep(new MeshLambertMaterial(options));
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = vertex.head + shader.vertexShader
        .replace('#include <beginnormal_vertex>', vertex.normal || '#include <beginnormal_vertex>')
        .replace('#include <begin_vertex>', vertex.body);
      shader.fragmentShader = fragment.head + shader.fragmentShader
        .replace('#include <color_fragment>', fragment.body);
    };
    material.customProgramCacheKey = () => fragment.body;
    return material;
  }

  buildTree(random) {
    this.nodes = growTree(random);
    this.barkUniforms = this.uniforms({uSnowA: {value: 0}, uSnowB: {value: 0},
      uLeafyA: {value: 0}, uLeafyB: {value: 0}, uTwigA: {value: new Color()}, uTwigB: {value: new Color()}});
    const material = this.surface({}, this.barkUniforms, {
      head: `attribute vec2 aLimb; varying vec2 vLimb; varying vec3 vAt, vUp;\n`,
      body: `#include <begin_vertex>
        vLimb = aLimb; vAt = position; vUp = objectNormal;`
    }, {
      head: `uniform float uSnowA, uSnowB, uLeafyA, uLeafyB; uniform vec3 uTwigA, uTwigB; varying vec2 vLimb; varying vec3 vAt, vUp; ${SWEEP}
        float bh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }\n`,
      body: `
        float around = abs(vLimb.x * 2. - 1.);
        float ridge = bn(vec2(around * 26. + bn(vAt.xy * 1.7) * 3., vAt.y * 2.6)) * .65 + bn(vec2(around * 60., vAt.y * 8.)) * .35;
        vec3 bark = mix(vec3(.052, .031, .02), vec3(.29, .195, .13), smoothstep(.2, .85, ridge));
        bark = mix(vec3(.12, .08, .055), bark, smoothstep(.02, .12, vLimb.y));
        bark *= mix(.55, 1., smoothstep(0., .5, vAt.y + .1));
        float turned = sweep(clamp((7.6 - vAt.y) / 7.6, 0., 1.));
        float snow = mix(uSnowA, uSnowB, turned);
        // Inside a full crown, twigs take on the colour of the leaves around them.
        float leafy = mix(uLeafyA, uLeafyB, turned) * smoothstep(.13, .05, vLimb.y);
        bark = mix(bark, mix(uTwigA, uTwigB, turned), leafy);
        float lies = smoothstep(.12, .62, vUp.y + (ridge - .5) * .45) * snow;
        diffuseColor.rgb = mix(mix(bark, bark * 1.25 + vec3(.05, .06, .075), snow * .6), vec3(.86, .92, .98), lies);`
    });
    const mesh = new Mesh(this.keep(limbGeometry(this.nodes)), material);
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  foliageUniforms() {
    const three = () => ({value: [new Color(), new Color(), new Color()]});
    const two = () => ({value: [new Color(), new Color()]});
    return this.uniforms({
      uMap: {value: this.foliageMap}, uColorsA: three(), uColorsB: three(), uBloomA: two(), uBloomB: two(),
      uDensityA: {value: 1}, uDensityB: {value: 1}, uScaleA: {value: 1}, uScaleB: {value: 1}, uBloomingA: {value: 0}, uBloomingB: {value: 0},
      uBlossomA: {value: 0}, uBlossomB: {value: 0}, uVarietyA: {value: 0}, uVarietyB: {value: 0}
    });
  }

  foliageGeometry(at, out, rnd, clump) {
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', new InstancedBufferAttribute(at, 3));
    g.setAttribute('aOut', new InstancedBufferAttribute(out, 3));
    g.setAttribute('aRandom', new InstancedBufferAttribute(rnd, 4));
    g.setAttribute('aClump', new InstancedBufferAttribute(clump, 2));
    return g;
  }

  foliageMesh(geometry, uniforms) {
    const material = this.keep(new ShaderMaterial({
      uniforms, side: DoubleSide,
      vertexShader: `${LEAF_VERTEX}
        varying vec3 vOut, vWorld; varying vec4 vRandom; varying vec2 vClump; varying float vDistance;
        void main() {
          vec4 view = leafPosition();
          vOut = aOut; vWorld = aAt; vRandom = aRandom; vClump = aClump; vDistance = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uColorsA[3], uColorsB[3], uKeyDirection, uSunDirection, uKeyColor, uAmbient, uBounce, uHorizon;
        uniform float uFog, uNight, uVarietyA, uVarietyB, uBloomingA, uBloomingB;
        uniform vec3 uBloomA[2], uBloomB[2];
        varying vec2 vLeafUv, vClump; varying float vSeason, vDistance; varying vec3 vOut, vWorld; varying vec4 vRandom;
        void main() {
          vec4 t = texture2D(uMap, vLeafUv);
          // Hold leaf coverage steady as mip levels blur the alpha edge.
          float a = clamp((t.a - .42) / max(fwidth(t.a), .001) + .5, 0., 1.);
          if (a < .5) discard;
          vec3 n = normalize(vOut);
          float key = dot(n, uKeyDirection);
          float open = mix(.25, 1., smoothstep(.3, .95, vClump.y)) * mix(.42, 1., smoothstep(-.6, .5, n.y));
          float light = clamp(key * .62 + .5, 0., 1.) * open;
          float detail = t.r;
          float variety = mix(uVarietyA, uVarietyB, vSeason);
          float tone = clamp(light + (vClump.x - .5) * variety + (detail - .74) * .7 + (vRandom.y - .5) * .2, 0., 1.);
          vec3 dark = mix(uColorsA[0], uColorsB[0], vSeason);
          vec3 body = mix(uColorsA[1], uColorsB[1], vSeason);
          vec3 lit = mix(uColorsA[2], uColorsB[2], vSeason);
          vec3 col = mix(dark * .5, dark, smoothstep(0., .24, tone));
          col = mix(col, body, smoothstep(.2, .52, tone + (vClump.x - .5) * .16));
          col = mix(col, lit, smoothstep(.5, .92, tone + (vRandom.y - .5) * .15));
          // Some clusters carry flowers or berries; which of the two colours depends on the bush.
          float bloom = step(fract(vRandom.y * 7.31 + vRandom.z), mix(uBloomingA, uBloomingB, vSeason));
          vec3 petal = vClump.x < .5 ? mix(uBloomA[0], uBloomB[0], vSeason) : mix(uBloomA[1], uBloomB[1], vSeason);
          col = mix(col, petal * mix(.6, 1.05, tone), bloom * smoothstep(.42, .6, detail));
          vec3 toEye = normalize(cameraPosition - vWorld);
          // Sun coming through thin leaves at the rim.
          float through = pow(max(dot(-toEye, uSunDirection), 0.), 4.) * smoothstep(.5, 1., vClump.y);
          vec3 lamp = uAmbient * mix(.7, 1., n.y * .5 + .5) + uBounce * max(-n.y, 0.) * .5 + uKeyColor * light;
          col *= lamp;
          col = col / (1. + max(max(col.r, max(col.g, col.b)) - .72, 0.) * .85);
          col += lit * uKeyColor * through * .38;
          col = mix(uHorizon, col, exp(-uFog * uFog * vDistance * vDistance));
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`
    }));
    const depth = this.keep(new MeshDepthMaterial({depthPacking: RGBADepthPacking, side: DoubleSide}));
    depth.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = LEAF_VERTEX + '\n' + shader.vertexShader.replace('#include <project_vertex>',
        'vec4 mvPosition = leafPosition(); gl_Position = projectionMatrix * mvPosition;');
      shader.fragmentShader = 'uniform sampler2D uMap; varying vec2 vLeafUv;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', 'if (texture2D(uMap, vLeafUv).a < .45) discard;');
    };
    const mesh = new Mesh(geometry, material);
    mesh.customDepthMaterial = depth;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  // Bushes, rocks and drifts of seasonal plants scattered over the hill.
  buildPlanting(random) {
    const spots = [];
    for (let tries = 0; tries < 900 && spots.length < 18; tries++) {
      const a = random() * TAU, d = 3.6 + Math.pow(random(), .8) * 10.4, r = .34 + Math.pow(random(), 1.5) * .52;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      // Leave the trunk in clear view from every place the camera stops.
      if (STOPS.some(q => { const s = Math.sin(q.azimuth * RAD), c = Math.cos(q.azimuth * RAD); return x * s + z * c > 0 && Math.abs(x * c - z * s) < 1.9; })) continue;
      if (spots.some(q => Math.hypot(q.x - x, q.z - z) < 2.5)) continue;
      spots.push({x, z, r, seed: random()});
    }
    const mounds = [];
    for (const q of spots) {
      const parts = 3 + Math.floor(random() * 3), turn = random() * TAU;
      for (let i = 0; i < parts; i++) {
        const a = turn + i / parts * TAU, off = i ? q.r * (.65 + random() * .4) : 0, r = q.r * (i ? .62 + random() * .25 : 1);
        const x = q.x + Math.cos(a) * off, z = q.z + Math.sin(a) * off;
        mounds.push({x, z, y: hill(x, z) + r * .55, r, seed: q.seed});
      }
    }
    const total = QUALITY[0].bushes, sums = [];
    let sum = 0;
    for (const m of mounds) sums.push(sum += m.r * m.r);
    const at = new Float32Array(total * 3), out = new Float32Array(total * 3), rnd = new Float32Array(total * 4), clump = new Float32Array(total * 2);
    for (let i = 0; i < total; i++) {
      const pick = random() * sum, m = mounds[sums.findIndex(w => w >= pick)];
      const a = random() * TAU, y = random() * 1.35 - .35, ring = Math.sqrt(Math.max(0, 1 - y * y)), r = m.r * (.72 + random() * .3);
      const n = [Math.cos(a) * ring, y, Math.sin(a) * ring];
      at.set([m.x + n[0] * r * 1.1, m.y + n[1] * r * .85, m.z + n[2] * r * 1.1], i * 3);
      out.set(n, i * 3);
      rnd.set([random(), random(), random(), .13 + random() * .1], i * 4);
      clump.set([m.seed, clamp(.45 + y * .6)], i * 2);
    }
    this.bushUniforms = this.foliageUniforms();
    this.bushes = this.foliageMesh(this.foliageGeometry(at, out, rnd, clump), this.bushUniforms);
    this.buildRocks(random);

    const count = QUALITY[0].plants, list = [];
    while (list.length < count) {
      const a = random() * TAU, d = 2.4 + Math.pow(random(), .6) * 18, kind = Math.floor(random() * 4), spread = .4 + random() * 1.3;
      for (let i = 4 + Math.floor(random() * 15); i--;) {
        const b = random() * TAU, e = Math.sqrt(random()) * spread;
        const x = Math.cos(a) * d + Math.cos(b) * e, z = Math.sin(a) * d + Math.sin(b) * e;
        if (pathMask(x, z) > .05) continue;
        // A few strays from other drifts keep the edges loose.
        list.push([x, hill(x, z) - .03, z, random() < .12 ? Math.floor(random() * 4) : kind]);
      }
    }
    for (let i = list.length; i-- > 1;) { const k = Math.floor(random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
    const map = this.keep(new CanvasTexture(plantTexture(random)));
    map.anisotropy = 4;
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSpot', new InstancedBufferAttribute(new Float32Array(list.slice(0, count).flat()), 4));
    g.setAttribute('aRandom', new InstancedBufferAttribute(new Float32Array(count * 4).map(() => random()), 4));
    this.plants = new Mesh(g, this.keep(new ShaderMaterial({
      side: DoubleSide,
      uniforms: this.uniforms({uMap: {value: map}, uCellsA: {value: [0, 0, 0, 0]}, uCellsB: {value: [0, 0, 0, 0]}, uAmountA: {value: 1}, uAmountB: {value: 1}}),
      vertexShader: `attribute vec4 aSpot, aRandom; uniform float uCellsA[4], uCellsB[4], uAmountA, uAmountB;
        varying vec2 vUv; varying float vDistance, vRise, vTint; ${SWEEP} ${WIND}
        void main() {
          float m = sweep(clamp(length(aSpot.xz) / 24. + aRandom.x * .25, 0., 1.));
          int k = int(aSpot.w + .5);
          float cellA = uCellsA[k], cellB = uCellsB[k];
          float cell = m < .5 ? cellA : cellB;
          float grown = step(aRandom.x, m < .5 ? uAmountA : uAmountB);
          // One plant dies back into the grass before the next season's comes up.
          if (abs(cellA - cellB) > .5) grown *= smoothstep(0., .8, abs(m * 2. - 1.));
          float tall = (.46 + aRandom.y * .3) * grown;
          vec3 toEye = cameraPosition - aSpot.xyz;
          vec3 right = normalize(vec3(toEye.z, 0., -toEye.x)) * (aRandom.z < .5 ? -1. : 1.);
          vec3 p = aSpot.xyz + right * position.x * tall * .5 + vec3(0., position.y * tall, 0.);
          p.xz += wind(aSpot.xyz, aRandom.w).xz * .075 * position.y * position.y;
          vec4 view = viewMatrix * vec4(p, 1.);
          vUv = vec2((mod(cell, 8.) + .02 + (position.x + .5) * .96) / 8., (1. - floor(cell / 8.) + .004 + position.y * .99) * .5);
          vDistance = -view.z; vRise = position.y; vTint = aRandom.y;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uHorizon, uAmbient, uKeyColor; uniform float uFog;
        varying vec2 vUv; varying float vDistance, vRise, vTint;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          if (t.a < .4) discard;
          vec3 col = pow(min(t.rgb / max(t.a, .4), 1.), vec3(2.2)) * mix(.88, 1.1, vTint);
          col *= (uAmbient + uKeyColor * .78) * mix(.5, 1., smoothstep(.05, .5, vRise));
          col = mix(uHorizon, col, exp(-uFog * uFog * vDistance * vDistance));
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`
    })));
    this.plants.frustumCulled = false;
    this.scene.add(this.plants);
  }

  buildRocks(random) {
    const position = [], index = [];
    for (let group = 0; group < 9; group++) {
      const a = group / 9 * TAU + random() * .5, d = 4.5 + random() * 9;
      for (let i = 0; i < 1 + Math.floor(random() * 3); i++) {
        const x = Math.cos(a) * d + (random() - .5) * 1.5, z = Math.sin(a) * d + (random() - .5) * 1.5, r = (i ? .13 : .24) + random() * .2;
        const phase = random() * 20, wide = 1.1 + random() * .5, turn = random() * TAU, base = position.length / 3, y0 = hill(x, z) + r * .22;
        for (let v = 0; v <= 9; v++) for (let u = 0; u <= 13; u++) {
          const t = v / 9 * Math.PI, f = u % 13 / 13 * TAU, nx = Math.sin(t) * Math.cos(f), ny = Math.cos(t), nz = Math.sin(t) * Math.sin(f);
          const lump = r * (1 + .17 * Math.sin(nx * 4 + phase) + .13 * Math.sin(nz * 5 + phase * 2) + .1 * Math.sin(ny * 6 + nx * 3 + phase));
          const px = nx * lump * wide, pz = nz * lump;
          position.push(x + px * Math.cos(turn) - pz * Math.sin(turn), y0 + ny * lump * .72, z + px * Math.sin(turn) + pz * Math.cos(turn));
          if (v && u) { const b = base + v * 14 + u, c = b - 14; index.push(c - 1, c, b, c - 1, b, b - 1); }
        }
      }
    }
    const g = this.keep(new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const rocks = new Mesh(g, this.surface({side: DoubleSide}, this.barkUniforms, {
      head: 'varying vec3 vAt, vUp;\n', body: '#include <begin_vertex>\n vAt = position; vUp = objectNormal;'
    }, {
      head: `uniform float uSnowA, uSnowB; varying vec3 vAt, vUp; ${SWEEP}
        float rh(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 113.7))) * 43758.5); }
        float rn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(rh(i), rh(i + vec3(1,0,0)), f.x), mix(rh(i + vec3(0,1,0)), rh(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(rh(i + vec3(0,0,1)), rh(i + vec3(1,0,1)), f.x), mix(rh(i + vec3(0,1,1)), rh(i + 1.), f.x), f.y), f.z); }\n`,
      body: `
        float grain = rn(vAt * 5.) * .6 + rn(vAt * 19.) * .4, top = abs(vUp.y) * step(0., vUp.y * sign(vUp.y));
        vec3 stone = mix(vec3(.25, .24, .22), vec3(.6, .575, .53), grain);
        stone = mix(stone, vec3(.13, .2, .055), smoothstep(.55, .85, top * .6 + grain * .55) * .8);
        float snow = mix(uSnowA, uSnowB, sweep(clamp(length(vAt.xz) / 24., 0., 1.)));
        diffuseColor.rgb = mix(stone, vec3(.88, .92, .97), smoothstep(.45, .75, top + (grain - .5) * .4) * snow);`
    }));
    rocks.castShadow = rocks.receiveShadow = true;
    this.scene.add(rocks);
  }

  buildCanopy(random) {
    const total = this.mobile ? 9000 : QUALITY[0].leaves;
    const crown = new Vector3(.1, 3.9, 0);
    const tips = this.nodes.filter(n => n.tip && n.y > 1.9);
    // Rounded clumps around the outer twigs give the crown its billowing outline.
    const clumps = [];
    for (let tries = 0; tries < 6000 && clumps.length < 120; tries++) {
      const tip = tips[Math.floor(random() * tips.length)];
      const r = .62 + random() * .6;
      const out = Math.hypot(tip.x / 5, (tip.y - 4.1) / 3.2, tip.z / 5);
      if (out > .99 || (out < .6 && random() < .8)) continue;
      // Keep the middle of the underside open so the great limbs show.
      if (tip.y < 3.3 && Math.hypot(tip.x, tip.z) < 2.5) continue;
      if (clumps.some(q => Math.hypot(q.x - tip.x, (q.y - tip.y) * 1.15, q.z - tip.z) < (q.r + r) * .43)) continue;
      clumps.push({x: tip.x, y: tip.y, z: tip.z, r, seed: random()});
    }
    const at = new Float32Array(total * 3), out = new Float32Array(total * 3);
    const rnd = new Float32Array(total * 4), clump = new Float32Array(total * 2);
    const weights = [];
    let sum = 0;
    for (const q of clumps) weights.push(sum += q.r * q.r);
    const n = new Vector3(), p = new Vector3(), o = new Vector3();
    for (let i = 0; i < total; i++) {
      const pick = random() * sum;
      const q = clumps[weights.findIndex(w => w >= pick)];
      const a = random() * TAU, y = Math.pow(random(), .8) * 1.75 - .75, ring = Math.sqrt(Math.max(0, 1 - y * y));
      n.set(Math.cos(a) * ring, y, Math.sin(a) * ring);
      let rank = random();
      if (i % 6 === 0) {
        // The last clusters to fall sit right on the twigs, for winter.
        const tip = tips[Math.floor(random() * tips.length)];
        p.set(tip.x, tip.y + .03, tip.z);
        rank *= .2;
      } else {
        const r = q.r * (.62 + .42 * Math.sqrt(random()));
        p.set(q.x + n.x * r * 1.12, q.y + n.y * r * .8, q.z + n.z * r * 1.12);
        rank = .16 + rank * .84;
      }
      o.copy(p).sub(crown); o.y *= 1.35;
      const depth = clamp(o.length() / 4.9);
      o.normalize().multiplyScalar(.45).addScaledVector(n, .9).normalize();
      at.set([p.x, p.y, p.z], i * 3);
      out.set([o.x, o.y, o.z], i * 3);
      rnd.set([rank, random(), random(), .2 + random() * .2], i * 4);
      clump.set([q.seed, clamp(depth * .75 + (n.y * .5 + .5) * .35)], i * 2);
    }
    const g = this.foliageGeometry(at, out, rnd, clump);
    const map = this.keep(foliageTexture(random));
    this.foliageMap = map;
    this.leafUniforms = this.foliageUniforms();
    this.leaves = this.foliageMesh(g, this.leafUniforms);
  }

  buildGround(random) {
    const colors = () => ({value: new Color()});
    this.groundUniforms = this.uniforms({
      uRootA: colors(), uRootB: colors(), uTipA: colors(), uTipB: colors(),
      uSnowA: {value: 0}, uSnowB: {value: 0}, uHeightA: {value: 1}, uHeightB: {value: 1}, uTuft: {value: 1}
    });
    const PHASE = `float groundPhase(vec2 p) { return clamp(length(p) / 24. + .1 * sin(p.x * .9) * cos(p.y * .7), 0., 1.); }`;

    const rings = 72, spokes = 144, position = [], index = [];
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= spokes; s++) {
      const d = Math.pow(r / rings, 1.7) * 62, a = s / spokes * TAU;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      position.push(x, hill(x, z), z);
      if (r && s) {
        const b = r * (spokes + 1) + s, t = b - spokes - 1;
        index.push(t - 1, t, b, t - 1, b, b - 1);
      }
    }
    const g = this.keep(new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(400) < 0) { for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; g.setIndex(index); g.computeVertexNormals(); }
    const FIELD = `uniform vec3 uRootA, uRootB, uTipA, uTipB; uniform float uSnowA, uSnowB; varying vec3 vGround; ${SWEEP} ${PHASE} ${PATH_GLSL}
      float gh(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + 1.), f.x), f.y); }\n`;
    const ground = new Mesh(g, this.surface({}, this.groundUniforms, {
      head: 'varying vec3 vGround;\n', body: '#include <begin_vertex>\n vGround = position;'
    }, {
      head: FIELD, body: `
        float m = sweep(groundPhase(vGround.xz));
        float patches = gn(vGround.xz * .55) * .6 + gn(vGround.xz * 2.7) * .25 + gn(vGround.xz * 11.) * .15;
        vec3 root = mix(uRootA, uRootB, m), tip = mix(uTipA, uTipB, m);
        float snow = mix(uSnowA, uSnowB, m);
        vec3 field = mix(root, tip, .25 + patches * .5);
        vec3 cover = mix(root, tip, .62 + patches * .38);
        diffuseColor.rgb = mix(field, cover, snow);
        float worn = pathMask(vGround.xz) * (.72 + gn(vGround.xz * 6.) * .5);
        vec3 earth = mix(vec3(.2, .125, .065), vec3(.42, .29, .165), gn(vGround.xz * 9.) * .6 + patches * .4);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(earth, cover * .86, snow * .9), clamp(worn, 0., 1.));
        diffuseColor.rgb *= 1. - .35 * exp(-length(vGround.xz) * 1.5);`
    }));
    ground.receiveShadow = true;
    this.scene.add(ground);

    // One instance is a tuft of five blades.
    const blades = [], tall = [], tris = [];
    for (let b = 0; b < 5; b++) {
      const a = b / 5 * TAU + b, lean = .1 + b * .018, w = .021, h = .7 + (b * 37 % 10) / 22;
      const x = Math.cos(a) * .06, z = Math.sin(a) * .06, sx = -Math.sin(a) * w, sz = Math.cos(a) * w, o = blades.length / 3;
      blades.push(x - sx, 0, z - sz, x + sx, 0, z + sz,
        x + Math.cos(a) * lean * .4 - sx * .7, h * .55, z + Math.sin(a) * lean * .4 - sz * .7,
        x + Math.cos(a) * lean * .4 + sx * .7, h * .55, z + Math.sin(a) * lean * .4 + sz * .7,
        x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
      tall.push(0, 0, .55, .55, 1);
      tris.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4);
    }
    const count = this.mobile ? 13000 : QUALITY[0].grass;
    const spot = new Float32Array(count * 4), vary = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      let x, z, d;
      do {
        const a = random() * TAU;
        d = .3 + Math.pow(random(), .56) * 25; x = Math.cos(a) * d; z = Math.sin(a) * d;
      } while (pathMask(x, z) > .25 + random() * .6);
      spot.set([x, hill(x, z) - .02, z, random() * TAU], i * 4);
      vary.set([.2 + random() * .2, random(), 1 + clamp((d - 9) / 14) * .5], i * 3);
    }
    const grass = this.keep(new InstancedBufferGeometry());
    grass.setAttribute('position', new BufferAttribute(new Float32Array(blades), 3));
    grass.setAttribute('normal', new BufferAttribute(new Float32Array(blades.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    grass.setAttribute('aTall', new BufferAttribute(new Float32Array(tall), 1));
    grass.setIndex(tris);
    grass.setAttribute('aSpot', new InstancedBufferAttribute(spot, 4));
    grass.setAttribute('aVary', new InstancedBufferAttribute(vary, 3));
    this.grass = new Mesh(grass, this.surface({side: DoubleSide}, this.groundUniforms, {
      head: `attribute float aTall; attribute vec4 aSpot; attribute vec3 aVary;
        uniform float uHeightA, uHeightB, uTuft; varying float vTall, vTint; varying vec3 vGround; ${SWEEP} ${WIND} ${PHASE}\n`,
      body: `
        float grown = mix(uHeightA, uHeightB, sweep(groundPhase(aSpot.xz)));
        float gc = cos(aSpot.w), gs = sin(aSpot.w);
        vec3 transformed = vec3(mat2(gc, gs, -gs, gc) * position.xz * aVary.z * 1.25 * uTuft, 0.).xzy;
        transformed.y = position.y * aVary.x * grown;
        float roll = sin(uTime * .9 - aSpot.x * .5 - aSpot.z * .22) * .5 + .5;
        transformed.xz += (wind(aSpot.xyz, aVary.y * .3).xz * .09 + vec2(.05, .02) * roll * uWind) * aTall * aTall * grown;
        transformed += aSpot.xyz;
        vTall = aTall; vTint = aVary.y; vGround = aSpot.xyz;`
    }, {
      head: FIELD + 'varying float vTall, vTint;\n', body: `
        float m = sweep(groundPhase(vGround.xz));
        float patches = gn(vGround.xz * .55);
        vec3 root = mix(uRootA, uRootB, m), tip = mix(uTipA, uTipB, m);
        diffuseColor.rgb = mix(root, tip, clamp(vTall * .85 + patches * .3 + (vTint - .5) * .35, 0., 1.));
        diffuseColor.rgb = mix(diffuseColor.rgb, tip * 1.12, step(.93, vTint) * vTall * .5);`
    }));
    // Two-sided blades must be lit as the ground they stand on, not by their own facing.
    const compile = this.grass.material.onBeforeCompile;
    this.grass.material.onBeforeCompile = shader => {
      compile(shader);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    this.grass.receiveShadow = true;
    this.grass.frustumCulled = false;
    this.scene.add(this.grass);
  }

  // Daisies, fallen petals and leaves, and the four airborne layers share one quad and one atlas.
  buildSprites(random) {
    const map = this.keep(new CanvasTexture(spriteTexture()));
    map.anisotropy = 4;
    const quad = (count, fill) => {
      const g = this.keep(new InstancedBufferGeometry());
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      g.setIndex([0, 2, 1, 0, 3, 2]);
      const at = new Float32Array(count * 3), rnd = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) fill(at, rnd, i);
      g.setAttribute('aAt', new InstancedBufferAttribute(at, 3));
      g.setAttribute('aRandom', new InstancedBufferAttribute(rnd, 4));
      return g;
    };
    const FRAGMENT = `
      uniform sampler2D uMap; uniform vec3 uHorizon, uAmbient, uKeyColor; uniform float uFog, uCell, uLit;
      varying vec2 vUv; varying vec3 vTint; varying float vFade, vDistance;
      void main() {
        vec4 t = texture2D(uMap, vec2((uCell + clamp(vUv.x, .02, .98)) * .25, vUv.y));
        float a = t.a * vFade; if (a < .02) discard;
        vec3 col = t.rgb * vTint * mix(vec3(1.), uAmbient + uKeyColor * .55, uLit);
        col = mix(uHorizon, col, exp(-uFog * uFog * vDistance * vDistance));
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`;
    const sprite = (count, fill, uniforms, vertex, order) => {
      const material = this.keep(new ShaderMaterial({
        uniforms: this.uniforms({uMap: {value: map}, uLit: {value: 1}, ...uniforms}), side: DoubleSide, transparent: true, depthWrite: false,
        vertexShader: `attribute vec3 aAt; attribute vec4 aRandom; varying vec2 vUv; varying vec3 vTint; varying float vFade, vDistance;
          ${SWEEP} ${WIND} ${vertex}`, fragmentShader: FRAGMENT
      }));
      const mesh = new Mesh(quad(count, fill), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.userData.total = count;
      this.scene.add(mesh);
      return mesh;
    };
    const onHill = (power, reach, lift, near = .7) => (at, rnd, i) => {
      const a = random() * TAU, d = near + Math.pow(random(), power) * reach, x = Math.cos(a) * d, z = Math.sin(a) * d;
      at.set([x, hill(x, z) + lift, z], i * 3);
      rnd.set([random(), random(), random(), random()], i * 4);
    };
    this.flowers = sprite(this.mobile ? 420 : QUALITY[0].flowers, onHill(.5, 21, .2, 3), {uCell: {value: 0}, uA: {value: 0}, uB: {value: 0}}, `
      uniform float uA, uB;
      void main() {
        float grown = mix(uA, uB, sweep(aRandom.x)) * step(.02, mix(uA, uB, sweep(aRandom.x)));
        float s = (.055 + aRandom.y * .05) * grown, r = aRandom.z * 6.2832;
        vec3 p = vec3(mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xz * s, 0.).xzy;
        // Each head leans outwards, towards whoever walks round the hill.
        vec2 lean = normalize(aAt.xz) * (.55 + aRandom.w * .5);
        p.y -= dot(p.xz, lean);
        vec3 w = aAt + vec3(0., (aRandom.w - .35) * .14 - (1. - grown) * .15, 0.) + p + wind(aAt, aRandom.w) * .035;
        vec4 view = viewMatrix * vec4(w, 1.);
        vUv = uv; vTint = vec3(1.); vFade = 1.; vDistance = -view.z;
        gl_Position = projectionMatrix * view;
      }`, 1);
    this.litter = sprite(this.mobile ? 800 : QUALITY[0].litter, onHill(.62, 12, .13), {
      uCell: {value: 1}, uA: {value: 0}, uB: {value: 0}, uPinch: {value: 1},
      uC1: {value: new Color()}, uC2: {value: new Color()}
    }, `
      uniform float uA, uB, uPinch; uniform vec3 uC1, uC2;
      void main() {
        float s = (.045 + aRandom.y * .05) * mix(uA, uB, sweep(aRandom.x)) * uPinch, r = aRandom.z * 6.2832;
        vec3 p = vec3(mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xz * s, 0.).xzy;
        p.y += p.x * (aRandom.w - .5) * 1.4 + p.z * (aRandom.y - .5) * 1.4;
        vec4 view = viewMatrix * vec4(aAt + p, 1.);
        vUv = uv; vTint = mix(uC1, uC2, aRandom.w); vFade = 1.; vDistance = -view.z;
        gl_Position = projectionMatrix * view;
      }`, 2);

    // Airborne layers wrap inside a box around the hill, so nothing is ever respawned on the CPU.
    const air = (at, rnd, i) => {
      at.set([(random() - .5) * 30, random() * 13, (random() - .5) * 30], i * 3);
      rnd.set([random(), random(), random(), random()], i * 4);
    };
    const flying = `
      uniform float uWeight, uFall, uDrift, uSize, uSpin, uCurl, uFlat; uniform vec3 uC1, uC2;
      void main() {
        float t = uTime * (.7 + aRandom.y * .6);
        vec3 p = aAt;
        p.y = mod(p.y - uFall * t, 13.) - 3.;
        p.x = mod(p.x + uDrift * t + 15., 30.) - 15.;
        p.x += sin(t * .9 + aRandom.z * 20.) * uCurl + sin(t * 2.1 + aRandom.w * 30.) * uCurl * .3;
        p.z += cos(t * .7 + aRandom.w * 20.) * uCurl;
        float s = uSize * (.6 + aRandom.y * .8);
        float a = t * uSpin * (aRandom.z - .5) * 2. + aRandom.w * 6.28, b = t * uSpin * .8 + aRandom.z * 6.28;
        vec3 q = position * s;
        q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz;
        q.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.yz;
        vec4 view = viewMatrix * vec4(p + q * (1. - uFlat), 1.);
        view.xy += position.xz * s * uFlat;
        vDistance = -view.z;
        // Fade at the box edges, near the lens, and by how much of the season has arrived.
        vFade = smoothstep(-3., -2., p.y) * smoothstep(10., 8.5, p.y) * smoothstep(15., 13., abs(p.x))
          * smoothstep(1.5, 4., vDistance) * smoothstep(aRandom.x * .8, aRandom.x * .8 + .2, uWeight);
        vFade *= mix(1., .35 + .35 * sin(t * 1.7 + aRandom.w * 40.), step(3.5, uCurl * 10. + uFlat * 3.) * step(uFall, 0.));
        vUv = uv; vTint = mix(uC1, uC2, aRandom.w);
        gl_Position = projectionMatrix * view;
      }`;
    const layer = (count, cell, c1, c2, o) => sprite(Math.round(count * (this.mobile ? .5 : 1)), air, {
      uCell: {value: cell}, uWeight: {value: 0}, uC1: {value: new Color(c1)}, uC2: {value: new Color(c2)},
      uFall: {value: o.fall}, uDrift: {value: o.drift}, uSize: {value: o.size}, uSpin: {value: o.spin},
      uCurl: {value: o.curl}, uFlat: {value: o.flat || 0}, uLit: {value: o.lit ?? 1}
    }, flying, 3);
    this.air = {
      petals: layer(520, 1, '#f7b3c7', '#fff0f5', {fall: .42, drift: .62, size: .062, spin: 1.5, curl: .5}),
      pollen: layer(420, 3, '#ffdf94', '#fff3cf', {fall: -.1, drift: .16, size: .034, spin: 0, curl: .6, flat: 1, lit: .2}),
      leaves: layer(330, 2, '#c8451f', '#eeb03a', {fall: .62, drift: .5, size: .095, spin: 2.1, curl: .62}),
      snow: layer(1300, 3, '#ffffff', '#e8f1f8', {fall: .55, drift: .22, size: .042, spin: 0, curl: .3, flat: 1, lit: .3})
    };
  }

  /* ---------------------------------------------------------------- control */
  setQuality(level) {
    this.level = level;
    const q = QUALITY[level];
    const share = this.mobile ? .72 : 1;
    this.leaves.geometry.instanceCount = Math.round(q.leaves * share);
    this.grass.geometry.instanceCount = Math.round(Math.min(q.grass, this.mobile ? 13000 : 1e9) * share);
    this.flowers.geometry.instanceCount = Math.round(q.flowers * (this.mobile ? .6 : 1));
    this.plants.geometry.instanceCount = Math.round(q.plants * (this.mobile ? .7 : 1));
    this.bushes.geometry.instanceCount = Math.round(q.bushes * share);
    this.bushBoost = Math.pow(QUALITY[0].bushes / this.bushes.geometry.instanceCount, .45);
    this.litter.geometry.instanceCount = Math.round(q.litter * (this.mobile ? .5 : 1));
    for (const m of Object.values(this.air)) m.geometry.instanceCount = Math.round(m.userData.total * q.particles);
    // Fewer clusters, each a little larger, keeps the crown full on slower devices.
    this.leafBoost = Math.pow(QUALITY[0].leaves / this.leaves.geometry.instanceCount, .3);
    this.groundUniforms.uTuft.value = Math.pow(QUALITY[0].grass / this.grass.geometry.instanceCount, .5);
    if (this.key.shadow.mapSize.x !== q.shadow) {
      this.key.shadow.mapSize.set(q.shadow, q.shadow);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, QUALITY[this.level].pixelRatio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.title?.paint();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** @param stop position along STOPS, e.g. 2.5 is halfway between the third and fourth. */
  goTo(stop, immediate = false) {
    this.target = clamp(stop, 0, STOPS.length - 1);
    if (immediate) this.position = this.target;
  }

  update(delta) {
    if (this.still) {
      this.position = this.target;
      this.night = this.nightTarget;
    } else {
      this.time += delta * MOTION.windSpeed;
      this.position += (this.target - this.position) * (1 - Math.exp(-MOTION.damping * delta));
      this.night += (this.nightTarget - this.night) * (1 - Math.exp(-2.5 * delta));
    }
    const i = Math.min(STOPS.length - 2, Math.floor(this.position));
    const raw = this.position - i, t = ease(raw);
    const a = STOPS[i], b = STOPS[i + 1];
    this.applySeason(SEASONS[a.season], SEASONS[b.season], t);
    this.applyCamera(a, b, t);
    this.shared.uTime.value = this.time;
    this.shared.uWind.value = this.still ? 0 : MOTION.windStrength;
  }

  applySeason(a, b, t) {
    const night = this.night * NIGHT.amount;
    const pair = this.pair ||= {x: new Color(), y: new Color()};
    const blend = (out, x, y) => out.copy(pair.x.set(x)).lerp(pair.y.set(y), t);
    const num = (x, y) => mix(x, y, t);
    const s = this.shared, sky = this.skyUniforms;
    s.uMix.value = t;
    s.uNight.value = this.night;
    blend(sky.uTop.value, a.sky.top, b.sky.top).lerp(pair.x.set(NIGHT.top), night);
    blend(sky.uMid.value, a.sky.mid, b.sky.mid).lerp(pair.x.set(NIGHT.mid), night);
    blend(s.uHorizon.value, a.sky.horizon, b.sky.horizon).lerp(pair.x.set(NIGHT.horizon), night);
    blend(sky.uSunColor.value, a.sun.color, b.sun.color).lerp(pair.x.set(NIGHT.light), night);
    sky.uGlow.value = num(a.sun.glow, b.sun.glow);
    this.sunHeight = num(a.sun.height, b.sun.height);
    this.keyHeight = num(a.key.height, b.key.height);

    blend(this.key.color, a.key.color, b.key.color).lerp(pair.x.set(NIGHT.light), night);
    this.key.intensity = num(a.key.intensity, b.key.intensity) * (1 - night * .72);
    blend(this.hemi.color, a.hemi.sky, b.hemi.sky).lerp(pair.x.set('#6d86c8'), night);
    blend(this.hemi.groundColor, a.hemi.ground, b.hemi.ground).lerp(pair.x.set('#2a3554'), night);
    this.hemi.intensity = num(a.hemi.intensity, b.hemi.intensity) * (1 - night * .6);
    s.uKeyColor.value.copy(this.key.color).multiplyScalar(this.key.intensity * .3);
    s.uAmbient.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * .4);
    s.uBounce.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity * .35);
    this.landscape.season(a, b, t, this.night);
    this.landscape.cloudUniforms.uShade.value.copy(sky.uMid.value);
    this.scene.fog.color.copy(s.uHorizon.value);
    this.scene.fog.density = s.uFog.value = num(a.fog, b.fog);

    const l = this.leafUniforms;
    for (let k = 0; k < 3; k++) { l.uColorsA.value[k].set(a.canopy[k]); l.uColorsB.value[k].set(b.canopy[k]); }
    l.uDensityA.value = a.density * 1.04; l.uDensityB.value = b.density * 1.04;
    l.uScaleA.value = a.leafScale * this.leafBoost; l.uScaleB.value = b.leafScale * this.leafBoost;
    l.uVarietyA.value = a.variety; l.uVarietyB.value = b.variety;
    l.uBlossomA.value = a.blossom; l.uBlossomB.value = b.blossom;

    const u = this.bushUniforms;
    for (let k = 0; k < 3; k++) { u.uColorsA.value[k].set(a.bush.colors[k]); u.uColorsB.value[k].set(b.bush.colors[k]); }
    for (let k = 0; k < 2; k++) { u.uBloomA.value[k].set(a.bush.bloom[k]); u.uBloomB.value[k].set(b.bush.bloom[k]); }
    u.uDensityA.value = a.bush.density * 1.04; u.uDensityB.value = b.bush.density * 1.04;
    u.uBloomingA.value = a.bush.blooming; u.uBloomingB.value = b.bush.blooming;
    u.uScaleA.value = u.uScaleB.value = this.bushBoost;
    u.uVarietyA.value = u.uVarietyB.value = .3;
    const h = this.plants.material.uniforms;
    h.uCellsA.value = a.plants.kinds.map(kind => PLANTS.indexOf(kind));
    h.uCellsB.value = b.plants.kinds.map(kind => PLANTS.indexOf(kind));
    h.uAmountA.value = a.plants.amount; h.uAmountB.value = b.plants.amount;

    const g = this.groundUniforms;
    g.uRootA.value.set(a.grass.root); g.uRootB.value.set(b.grass.root);
    g.uTipA.value.set(a.grass.tip); g.uTipB.value.set(b.grass.tip);
    g.uHeightA.value = a.grass.height; g.uHeightB.value = b.grass.height;
    g.uSnowA.value = this.barkUniforms.uSnowA.value = a.snow;
    g.uSnowB.value = this.barkUniforms.uSnowB.value = b.snow;

    const k = this.barkUniforms, leafy = s => clamp((s.density - .55) / .45) * .92;
    k.uLeafyA.value = leafy(a); k.uLeafyB.value = leafy(b);
    k.uTwigA.value.set(a.canopy[1]); k.uTwigB.value.set(b.canopy[1]);

    const f = this.flowers.material.uniforms;
    f.uA.value = a.flowers; f.uB.value = b.flowers;
    this.flowers.visible = a.flowers + b.flowers > 0;
    const d = this.litter.material.uniforms, late = a.litter ? (b.litter ? t > .5 : false) : true;
    d.uA.value = a.litter; d.uB.value = b.litter;
    // Petals sink into the grass before autumn leaves take their place.
    d.uPinch.value = a.litter && b.litter && a !== b ? Math.min(1, Math.abs(t * 2 - 1) * 1.4) : 1;
    const on = late ? b : a;
    d.uC1.value.set(on.litterColors[0]); d.uC2.value.set(on.litterColors[1]);
    d.uCell.value = on.blossom ? 1 : 2;
    this.litter.visible = a.litter + b.litter > 0;
    for (const [name, mesh] of Object.entries(this.air)) {
      let w = this.still ? 0 : num(a.particles[name], b.particles[name]);
      // After dark the pollen layer becomes fireflies, in every season but winter.
      if (name === 'pollen' && !this.still) {
        w = Math.max(w, this.night * (1 - num(a.snow, b.snow)));
        mesh.material.uniforms.uSize.value = mix(.034, .06, this.night);
        mesh.material.uniforms.uC1.value.set('#ffdf94').lerp(pair.x.set('#e6ff6a'), this.night);
      }
      mesh.material.uniforms.uWeight.value = w;
      mesh.visible = w > .002;
    }
  }

  applyCamera(a, b, t) {
    const m = this.mobile || this.width / this.height < .9;
    if (this.still) { b = a = STOPS[0]; t = 0; }
    const angle = mix(a.azimuth, b.azimuth, t) * RAD;
    let distance = mix(a.distance, b.distance, t);
    // The camera swings a little wide between stops, like a crane move.
    distance += Math.sin(t * Math.PI) * 1.6 * (a === b ? 0 : 1);
    if (m) distance *= CAMERA.mobile.distance;
    const x = Math.sin(angle) * distance, z = Math.cos(angle) * distance;
    const y = Math.max(mix(a.height, b.height, t), hill(x, z) + 1.1);
    this.camera.position.set(x, y, z);
    this.sky.position.copy(this.camera.position);
    this.camera.lookAt(0, m ? CAMERA.lookHeight : mix(a.look ?? CAMERA.lookHeight, b.look ?? CAMERA.lookHeight, t), 0);
    const shift = m ? CAMERA.mobile.tree : mix(a.tree, b.tree, t);
    this.camera.setViewOffset(this.width, this.height, -shift * this.width / 2,
      m ? mix(a.mobileLift ?? CAMERA.mobile.lift, b.mobileLift ?? CAMERA.mobile.lift, t) * this.height : 0, this.width, this.height);

    const sun = angle + Math.PI - mix(a.sun, b.sun, t) * RAD;
    this.shared.uSunDirection.value.set(Math.sin(sun), this.sunHeight, Math.cos(sun)).normalize();
    const key = angle + Math.PI - mix(a.key, b.key, t) * RAD;
    const dir = this.shared.uKeyDirection.value.set(Math.sin(key), this.keyHeight, Math.cos(key)).normalize();
    this.key.position.copy(dir).multiplyScalar(28).add(this.key.target.position.set(0, 2.2, 0));
  }

  render() {
    this.landscape.update(this.time, this.still ? 0 : MOTION.windStrength);
    this.camera.updateMatrixWorld();
    this.title?.update(this.camera, this.canvas);
    if (this.frameCount++ % QUALITY[this.level].shadowEvery === 0 || this.still) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.title?.dispose();
    for (const thing of this.trash) thing.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
  }
}
