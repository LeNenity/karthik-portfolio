// The tree itself: how its limbs grow, the shape of its bark, where its leaves sit, and how much light
// reaches each of them. Pure geometry and textures; TreeScene.js lights it and changes its seasons.
import {BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Vector3} from './vendor/three.min.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* -------------------------------------------------------------------- limbs */
// Space colonisation: limbs grow towards free points in the crown, which is how
// real trees fill space, so the bare winter silhouette stays believable.
export function growTree(random, hill) {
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
  // How far each point is from the root, 0 … 1: the order in which the tree grows.
  let reach = 0;
  nodes.forEach((n, i) => { n.born = i ? nodes[n.parent].born + step : 0; reach = Math.max(reach, n.born); });
  for (const n of nodes) n.born /= reach;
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
  // Roots that ride over the ground before they dive into it. They are never `tip`s, so no leaves.
  for (let k = 0; k < 9; k++) {
    let a = k / 9 * TAU + random() * .45, parent = 0;
    const length = 1 + random() * 1.25, girth = .1 + random() * .07, steps = Math.round(length / .15);
    let x = Math.cos(a) * .2, z = Math.sin(a) * .2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, r = girth * Math.pow(1 - t, .7) + .008;
      nodes.push({x, y: hill(x, z) + .2 * Math.pow(1 - t, 3) + r * .25 + Math.sin(i * 1.3 + k) * .012 - t * t * .09, z, parent, kids: 0, r, born: .42 + t * .3, root: true});
      parent = nodes.length - 1;
      a += (random() - .5) * .42;
      x += Math.cos(a) * .15; z += Math.sin(a) * .15;
    }
  }
  return nodes;
}

export function limbGeometry(nodes) {
  const children = nodes.map(() => []);
  nodes.forEach((n, i) => { if (i) children[n.parent].push(i); });
  const paths = [], stack = [[-1, 0]];
  while (stack.length) {
    const [origin, first] = stack.pop(), path = origin >= 0 ? [origin, first] : [first];
    let at = first;
    while (children[at].length) { const kids = children[at].slice().sort((a, b) => nodes[b].r - nodes[a].r); for (const kid of kids.slice(1)) stack.push([at, kid]); path.push(at = kids[0]); }
    paths.push(path);
  }
  const position = [], normal = [], index = [], limb = [], axis = [], along = [], t = new Vector3(), side = new Vector3(), up = new Vector3();
  for (const path of paths) {
    if (path.length < 2) continue;
    const trunk = path[0] === 0 && path[1] === 1;
    let pts = path.map(i => new Vector3(nodes[i].x, nodes[i].y, nodes[i].z));
    // A branch starts a little wider than it goes on, like a collar, and inside the limb it leaves.
    const radii = path.map((i, k) => trunk ? nodes[i].r : k < 4 ? Math.min(nodes[i].r, nodes[path[Math.min(1, path.length - 1)]].r * (1.5 - k * .16)) : nodes[i].r);
    if (!trunk) { const n = radii.length; if (n > 3) { radii[n - 1] *= .25; radii[n - 2] *= .55; radii[n - 3] *= .8; } }
    for (let pass = 0; pass < 2; pass++) pts = pts.map((p, i) => i && i < pts.length - 1 ? p.clone().multiplyScalar(.5).addScaledVector(pts[i - 1], .25).addScaledVector(pts[i + 1], .25) : p);
    const wide = radii[Math.min(2, radii.length - 1)], sides = trunk ? 28 : wide > .12 ? 14 : wide > .05 ? 9 : wide > .02 ? 6 : 4, base = position.length / 3;
    // Whole repeats of the bark round each limb, so there is no seam.
    const round = Math.max(1, Math.round(wide * TAU / (trunk ? 1.1 : .62))), stretch = 1 / (wide * TAU / round) * .72;
    let s0 = random0(path[1]) * 7; side.set(1, 0, 0);
    pts.forEach((p, i) => {
      t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
      if (!i && Math.abs(t.x) > .9) side.set(0, 0, 1);
      if (i) s0 += p.distanceTo(pts[i - 1]) * Math.min(stretch, 2.4);
      side.addScaledVector(t, -side.dot(t)).normalize(); up.crossVectors(t, side);
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * TAU; let r = radii[i];
        if (trunk) { const foot = Math.exp(-Math.max(0, p.y + .1) * 1.75); r *= 1 + foot * (.95 + .5 * Math.sin(a * 5 + .7) + .16 * Math.sin(a * 3)) + .07 * Math.sin(a * 5 + .7 + p.y * .5) * Math.exp(-Math.max(0, p.y) * .5); }
        const c = Math.cos(a), q = Math.sin(a), nx = side.x * c + up.x * q, ny = side.y * c + up.y * q, nz = side.z * c + up.z * q;
        position.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); normal.push(nx, ny, nz);
        limb.push(s / sides * round, radii[i], s0); along.push(t.x, t.y, t.z); axis.push(p.x, p.y, p.z, nodes[path[i]].born);
      }
      if (i) for (let s = 0; s < sides; s++) { const a = base + (i - 1) * (sides + 1) + s, b = a + sides + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    });
  }
  const g = new BufferGeometry(), set = (name, data, n) => g.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
  set('position', position, 3); set('normal', normal, 3); set('aAxis', axis, 4); set('aLimb', limb, 3); set('aAlong', along, 3); g.setIndex(index);
  return g;
}
const random0 = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };

/* ----------------------------------------------------------------- textures */
const texture = (data, w, h) => { const t = new DataTexture(data, w, h); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});

/** Height in red, taken from assets/seasons/bark.webp. */
export function barkTexture(image) {
  const c = canvasOf(image.naturalWidth, image.naturalHeight).getContext('2d'); c.drawImage(image, 0, 0);
  const t = texture(new Uint8Array(c.getImageData(0, 0, image.naturalWidth, image.naturalHeight).data.buffer), image.naturalWidth, image.naturalHeight); t.wrapS = t.wrapT = RepeatWrapping; return t;
}

/**
 * Sprays of leaves, painted from the leaf sheets (assets/seasons/sprays.webp): two of leaves, two of blossom.
 * The upper half is light and veins, the lower half tells one leaf from the next. They become red and green.
 */
export function sprayTexture(image, S = 512) {
  const c = canvasOf(S * 4, S * 2).getContext('2d', {willReadFrequently: true}); c.imageSmoothingQuality = 'high'; c.drawImage(image, 0, 0, S * 4, S * 2);
  const all = c.getImageData(0, 0, S * 4, S * 2).data, out = new Uint8Array(S * S * 16), row = S * 16;
  // Rows run upwards in the scene. Behind the cut-out stays mid grey, so filtered edges pick up no outline.
  for (let y = 0; y < S; y++) for (let x = 0, a = y * row, b = (y + S) * row, o = (S - 1 - y) * row; x < S * 4; x++, a += 4, b += 4, o += 4) { const solid = all[a + 3] > 90; out[o] = solid ? all[a] : 130; out[o + 1] = solid ? all[b] : 128; out[o + 3] = all[a + 3]; }
  return texture(out, S * 4, S);
}

/* ------------------------------------------------------------------- leaves */
/** Where every spray sits, which way it faces, when it opens, and how much light gets to it from each side. */
export function leafSprays(nodes, total, random) {
  const tips = nodes.filter(n => n.tip && n.y > 1.9);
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
    clumps.push({x: tip.x, y: tip.y, z: tip.z, r, seed: random(), born: tip.born});
  }
  // Under the middle of the crown, where the trunk goes in.
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .55 + i * .14 : 0; clumps.push({x: Math.cos(a) * r, y: (i < 4 ? 2.72 : 2.98) + (i % 3) * .1, z: Math.sin(a) * r, r: .82, seed: random(), born: .8 + i % 3 * .06}); }
  const at = new Float32Array(total * 3), out = new Float32Array(total * 3), rnd = new Float32Array(total * 4), clump = new Float32Array(total * 2), born = new Float32Array(total), sums = [];
  let sum = 0; for (const q of clumps) sums.push(sum += q.r * q.r);
  const n = new Vector3(), o = new Vector3(), p = new Vector3();
  for (let i = 0; i < total; i++) {
    const pick = random() * sum, q = clumps[sums.findIndex(w => w >= pick)], a = random() * TAU, y = Math.pow(random(), .8) * 1.75 - .75, ring = Math.sqrt(Math.max(0, 1 - y * y));
    n.set(Math.cos(a) * ring, y, Math.sin(a) * ring); let rank = random(); born[i] = q.born * .92 + i % 97 / 97 * .13;
    // The last sprays to fall sit right on the twigs, for winter.
    if (i % 6 === 0) { const tip = tips[Math.floor(random() * tips.length)]; p.set(tip.x, tip.y + .03, tip.z); born[i] = tip.born * .94; rank *= .2; }
    else { const r = q.r * (.62 + .42 * Math.sqrt(random())); p.set(q.x + n.x * r * 1.12, q.y + n.y * r * .8, q.z + n.z * r * 1.12); rank = .16 + rank * .84; }
    o.set(p.x - .1, (p.y - 3.9) * 1.35, p.z); const depth = clamp(o.length() / 4.9); const twig = i % 6 === 0;   // these sit among other leaves, so they take the light the crown takes there
    o.normalize().multiplyScalar(twig ? 1 : .45).addScaledVector(n, twig ? .2 : .9).normalize();
    at.set([p.x, p.y, p.z], i * 3); out.set([o.x, o.y, o.z], i * 3); rnd.set([rank, random(), random(), .2 + random() * .2], i * 4); clump.set([twig ? .5 : q.seed, clamp(depth * .75 + ((twig ? o.y : n.y) * .5 + .5) * .35)], i * 2);
  }
  return {at, out, rnd, clump, born, ...lightInside(at, total)};
}

// Light is let through the crown along six directions once, then blended for wherever the sun stands.
export function lightInside(at, total, size = 1) {
  const N = 26, lo = [-6.2, .6, -6.2], cell = [12.4 / N, 8.4 / N, 12.4 / N], grid = new Float32Array(N * N * N), plus = new Float32Array(total * 3).fill(1), minus = new Float32Array(total * 3).fill(1);
  const slot = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= N || y >= N || z >= N ? -1 : (y * N + z) * N + x, per = 60 / total;
  const index = i => [0, 1, 2].map(k => (at[i * 3 + k] - lo[k]) / cell[k]);
  for (let i = 0; i < total; i++) { const [x, y, z] = index(i), s = slot(x | 0, y | 0, z | 0); if (s >= 0) grid[s] += per; }
  for (let i = 0; i < total; i++) { const c = index(i); for (let k = 0; k < 3; k++) for (const d of [1, -1]) { let thick = 0; const q = c.slice(); for (let n = 0; n < 9; n++) { q[k] += d * (n ? 1 : .8); const s = slot(q[0] | 0, q[1] | 0, q[2] | 0); if (s < 0) break; thick += grid[s] * cell[k]; } (d > 0 ? plus : minus)[i * 3 + k] = Math.exp(-thick * 1.9 * size); } }
  return {plus, minus};
}
