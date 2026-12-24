// The tree itself: how its limbs grow, the shape of its bark, where its leaves sit, and how much light
// reaches each of them. Pure geometry and textures; TreeScene.js lights it and changes its seasons.
import {BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Vector3} from './vendor/three.min.js';

const TAU = Math.PI * 2, STEP = .17;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const CROWN = {x: .1, y: 4.35, z: 0, wide: 5.1, tall: 3.35, low: 1.9};

/* -------------------------------------------------------------------- limbs */
// A trunk, seven great limbs that leave it at different heights, and three generations of branches that
// divide off them. Every branch curves up towards the light and thins as it goes, so the bare tree in
// winter reads as well as the full one.
export function growTree(random, hill) {
  const nodes = [{x: 0, y: -.35, z: 0, parent: -1}];
  const trunk = [];
  for (let i = 1; i < 18; i++) { nodes.push({x: Math.sin(i * .24) * .16, y: -.35 + i * STEP, z: Math.sin(i * .19 + 1) * .1 - .08, parent: i - 1}); trunk.push(i); }
  // How far a branch can go from here before it leaves the crown.
  const room = (n, d) => { let been = false; for (let s = .4; s < 7; s += .25) { const x = (n.x + d[0] * s - CROWN.x) / CROWN.wide, y = n.y + d[1] * s - CROWN.y, z = (n.z + d[2] * s) / CROWN.wide; if (x * x + z * z + (y / (y > 0 ? CROWN.tall : CROWN.low)) ** 2 > 1) { if (been || s > 3) return s; } else been = true; } return 7; };
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function branch(from, dir, length, depth, lift) {
    const steps = Math.max(3, Math.round(length / STEP)), wob = [random() * 9, random() * 9], every = [0, 4.4, 3.4, 2.6][depth] || 9;
    let at = from, d = unit(dir), side = random() < .5 ? 1 : -1, next = depth === 1 ? steps * .3 : steps * .22;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, q = nodes[at], bend = .1 + .05 * depth;
      d = unit([d[0] + Math.sin(i * .55 + wob[0]) * bend * .55 + (random() - .5) * bend * .5, d[1] + lift * (.35 + t) + (random() - .5) * bend * .4, d[2] + Math.sin(i * .47 + wob[1]) * bend * .55 + (random() - .5) * bend * .5]);
      nodes.push({x: q.x + d[0] * STEP, y: q.y + d[1] * STEP, z: q.z + d[2] * STEP, parent: at}); at = nodes.length - 1;
      if (depth < 4 && i > next && i < steps - 1) {
        // Children leave alternately, at an open angle, leaning up and out.
        next += every * (.75 + random() * .5); side = -side;
        const s = unit(cross(d, [0, 1, 0])), open = (.62 + random() * .45) * (depth === 1 ? 1 : 1.1), out = unit([nodes[at].x, .25, nodes[at].z]);
        const v = unit([d[0] + s[0] * side * open + out[0] * .16, d[1] + .16 + (random() - .35) * .45, d[2] + s[2] * side * open + out[2] * .16]);
        branch(at, v, Math.min(room(nodes[at], v), (length - i * STEP) * (.62 + random() * .3) + .5), depth + 1, .045);
      }
    }
    nodes[at].tip = true;
    if (depth < 4) for (const s of [-1, 1]) { const v = unit([d[0] + (random() - .5) * .8 + s * d[2] * .5, d[1] + .12 + random() * .2, d[2] + (random() - .5) * .8 - s * d[0] * .5]); branch(at, v, Math.min(room(nodes[at], v), .55 + random() * .5), 4, .03); }
  }
  //  where on the trunk, direction round it, steepness, how much it turns up
  const LIMBS = [[10, .35, .62, .03], [11, 2.55, .58, .034], [12, 4.5, .62, .03], [13, 1.45, .85, .024], [14, 3.5, .8, .026], [15, 5.45, .9, .024], [17, .9, 1.9, .01], [17, 4, 1.6, .012]];
  for (const [i, a, steep, lift] of LIMBS) { const from = trunk[i - 1], d = unit([Math.cos(a), steep, Math.sin(a)]); branch(from, d, room(nodes[from], unit([d[0], d[1] + .5, d[2]])) * .86, 1, lift); }

  let reach = 0;
  nodes.forEach((n, i) => { n.born = i ? nodes[n.parent].born + STEP : 0; reach = Math.max(reach, n.born); n.w = 0; });
  for (const n of nodes) n.born /= reach;
  // Pipe model: a limb is as thick as everything it carries.
  const power = 2.35, kids = new Uint8Array(nodes.length);
  nodes.forEach((n, i) => { if (i) kids[n.parent] = 1; });
  for (let i = nodes.length - 1; i > 0; i--) { const n = nodes[i]; if (!kids[i]) n.w = Math.pow(.0085, power); nodes[n.parent].w += n.w; }
  const thick = Math.pow(nodes[0].w, 1 / power);
  for (const n of nodes) n.r = Math.pow(n.w, 1 / power) * (.46 / thick) + .003;
  // Roots that ride over the ground before they dive into it. They are never `tip`s, so no leaves.
  for (let k = 0; k < 9; k++) {
    let a = k / 9 * TAU + random() * .45, parent = 0;
    const length = 1.2 + random() * 1.5, girth = .12 + random() * .08, steps = Math.round(length / .15);
    let x = Math.cos(a) * .22, z = Math.sin(a) * .22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, r = girth * Math.pow(1 - t, .7) + .008;
      nodes.push({x, y: hill(x, z) + .24 * Math.pow(1 - t, 3) + r * .25 + Math.sin(i * 1.3 + k) * .012 - t * t * .09, z, parent, r, born: t * .22 + .01, root: true});
      parent = nodes.length - 1; a += (random() - .5) * .42; x += Math.cos(a) * .15; z += Math.sin(a) * .15;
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
  const tips = nodes.filter(n => n.tip && n.y > 1.9), clumps = [];
  // Rounded clumps at the ends of branches. Gaps between them let the sky through.
  for (let tries = 0; tries < 9000 && clumps.length < 110; tries++) {
    const tip = tips[Math.floor(random() * tips.length)], r = .6 + random() * .62, out = Math.hypot((tip.x - CROWN.x) / CROWN.wide, (tip.y - CROWN.y) / (tip.y > CROWN.y ? CROWN.tall : CROWN.low), tip.z / CROWN.wide);
    if (out < .5 && random() < .85) continue;
    if (tip.y < 3.5 && Math.hypot(tip.x, tip.z) < 3.1 || tip.y < 2.5) continue;
    if (clumps.some(q => Math.hypot(q.x - tip.x, (q.y - tip.y) * 1.2, q.z - tip.z) < (q.r + r) * .46)) continue;
    clumps.push({x: tip.x, y: tip.y + r * .12, z: tip.z, r, seed: random(), born: tip.born});
  }
  const at = new Float32Array(total * 3), out = new Float32Array(total * 3), rnd = new Float32Array(total * 4), clump = new Float32Array(total * 2), born = new Float32Array(total), sums = [];
  let sum = 0; for (const q of clumps) sums.push(sum += q.r * q.r);
  const n = new Vector3(), o = new Vector3(), p = new Vector3();
  for (let i = 0; i < total; i++) {
    const pick = random() * sum, q = clumps[sums.findIndex(w => w >= pick)], a = random() * TAU, y = Math.pow(random(), .8) * 1.72 - .72, ring = Math.sqrt(Math.max(0, 1 - y * y));
    n.set(Math.cos(a) * ring, y, Math.sin(a) * ring); let rank = random(); born[i] = q.born * .92 + i % 97 / 97 * .13;
    // The last sprays to fall sit right on the twigs, for winter.
    if (i % 6 === 0) { const tip = tips[Math.floor(random() * tips.length)]; p.set(tip.x, tip.y + .03, tip.z); born[i] = tip.born * .94; rank *= .2; }
    else { const r = q.r * (.6 + .42 * Math.sqrt(random())); p.set(q.x + n.x * r * 1.12, q.y + n.y * r * .78, q.z + n.z * r * 1.12); rank = .16 + rank * .84; }
    o.set(p.x - CROWN.x, (p.y - 3.9) * 1.35, p.z); const depth = clamp(o.length() / 4.9); o.normalize().multiplyScalar(.4).addScaledVector(n, .95).normalize();
    at.set([p.x, p.y, p.z], i * 3); out.set([o.x, o.y, o.z], i * 3); rnd.set([rank, random(), random(), .27 + random() * .19], i * 4); clump.set([q.seed, clamp(depth * .75 + (n.y * .5 + .5) * .35)], i * 2);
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
