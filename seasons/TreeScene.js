// Self-contained 3D scene: procedural tree, instanced canopy, hill, sky, particles, camera.
// Content never touches this file; it only receives a stop position (0 … STOPS.length - 1).
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DirectionalLight, DoubleSide, FogExp2,
  HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshDepthMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, RGBADepthPacking, Scene,
  ShaderMaterial, SphereGeometry, BackSide, Vector3, Vector4, WebGLRenderer
} from './vendor/three.min.js';
import {PLANTS, plantTexture} from './Plants.js';
import {Seedling} from './Seedling.js';
import {Landscape, PATH_GLSL, pathMask} from './Landscape.js';
import {SKY_FRAGMENT} from './Sky.js';
import {Life} from './Life.js';
import {Snowmen} from './Snowmen.js';
import {SEASONS, STOPS, MOTION, CAMERA, QUALITY, DAWN} from './seasons.js';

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
      nodes.push({x, y: hill(x, z) + .2 * Math.pow(1 - t, 3) + r * .25 + Math.sin(i * 1.3 + k) * .012 - t * t * .09, z, parent, kids: 0, r, born: t * .22 + .01, root: true});
      parent = nodes.length - 1;
      a += (random() - .5) * .42;
      x += Math.cos(a) * .15; z += Math.sin(a) * .15;
    }
  }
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
  const position = [], normal = [], index = [], along = [], axis = [];
  const t = new Vector3(), side = new Vector3(), up = new Vector3(), last = new Vector3();
  for (const path of paths) {
    if (path.length < 2) continue;
    let pts = path.map(i => new Vector3(nodes[i].x, nodes[i].y, nodes[i].z));
    const radii = path.map((i, k) => k === 0 && !(path[0] === 0 && path[1] === 1) ? Math.min(nodes[i].r, nodes[path[1]].r * 1.25) : nodes[i].r);
    for (let pass = 0; pass < 2; pass++) {
      pts = pts.map((p, i) => i && i < pts.length - 1 ? p.clone().multiplyScalar(.5).addScaledVector(pts[i - 1], .25).addScaledVector(pts[i + 1], .25) : p);
    }
    const trunk = path[0] === 0 && path[1] === 1;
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
        axis.push(p.x, p.y, p.z, nodes[path[i]].born);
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
  g.setAttribute('aAxis', new BufferAttribute(new Float32Array(axis), 4));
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

/* ----------------------------------------------------------------- shaders */
// The season change travels through the world as a soft wave. `phase` is 0 … 1.
const SWEEP = `
  uniform float uMix, uSweep;
  float sweep(float phase) { return smoothstep(0., 1., clamp(uMix * (1. + uSweep) - phase * uSweep, 0., 1.)); }`;

const WIND = `
  uniform float uTime, uWind;
  // Gusts cross the hill as fronts, so leaves and grass bow in turn instead of all together.
  float gustAt(vec3 p) {
    float front = sin(p.x * .42 + p.z * .2 + p.y * .1 - uTime * .95) * .5 + .5, lull = sin(p.x * .09 - p.z * .06 - uTime * .21) * .5 + .5;
    return .42 + 1.05 * front * front * mix(.25, 1., lull);
  }
  vec3 wind(vec3 p, float phase) {
    float gust = gustAt(p);
    return uWind * gust * vec3(
      sin(uTime * 1.05 + p.x * .55 + phase * 6.) * .6 + sin(uTime * 2.3 + p.y * 1.3 + phase * 11.) * .25,
      sin(uTime * 1.4 + p.z * .8 + phase * 9.) * .28,
      cos(uTime * .85 + p.z * .6 + phase * 4.) * .45 + sin(uTime * 2.7 + p.x * 1.1 + phase * 7.) * .18);
  }`;

// uGrow runs from 0 (seed) to 1.2 (grown). Limbs lengthen from the root and thicken with age.
const GROWTH = `
  attribute vec4 aAxis; uniform float uGrow, uTreeScale;
  vec3 grown(vec3 p) {
    float girth = smoothstep(0., .1, uGrow - aAxis.w) * (.2 + .8 * smoothstep(.1, 1., uGrow));
    return (aAxis.xyz + (p - aAxis.xyz) * girth) * uTreeScale;
  }`;

const LEAF_VERTEX = `
  attribute vec3 aAt, aOut;
  attribute float aBorn;
  uniform float uGrow, uTreeScale, uRing;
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
    float open = clamp((uGrow - aBorn) / .13, 0., 1.);
    // The lowest leaves draw back while lanterns hang among them.
    size *= 1. - clamp(uRing * 2., 0., 1.) * step(1.4, aAt.y) * smoothstep(3.05, 2.6, aAt.y);
    // Leaves overshoot a touch as they burst open.
    size *= uTreeScale * open * (1. + sin(open * 3.1416) * .35);
    vec3 sway = wind(aAt, aClump.x) * .085 * (.4 + length(aAt.xz) * .2);
    float spin = aRandom.z * 6.2832 + sin(uTime * 1.9 + aRandom.y * 40.) * .07 * uWind;
    vec2 corner = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy * size;
    vLeafUv = vec2((uv.x + blossom) * .5, uv.y);
    vec4 view = viewMatrix * vec4(aAt * uTreeScale + sway, 1.);
    view.xy += corner;
    return view;
  }`;

export class TreeScene {
  constructor(canvas, {level = 0, mobile = false, still = false} = {}) {
    this.canvas = canvas;
    this.level = level;
    this.light = this.mobile = mobile;   // light: smaller planting budgets; mobile: how it is framed now
    this.still = still;
    this.position = this.target = 0;
    this.dawn = 0;   // 1 at the first light of the opening scene
    this.time = 0;
    this.frameCount = 0;
    this.trash = [];

    this.renderer = new WebGLRenderer({canvas, antialias: level < 2, powerPreference: 'high-performance'});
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
      uHorizon: {value: c()}, uFog: {value: .01}, uEvening: {value: 0}, uBloomed: {value: 99}, uGrow: {value: 1.2}, uTreeScale: {value: 1},
      uLamp: {value: new Vector4()}, uRing: {value: 0}
    };
    const random = seeded(20261);
    this.buildLights();
    this.buildSky();
    this.buildTree(random);
    this.buildCanopy(random);
    this.buildGround(random);
    this.buildSprites(random);
    this.buildPlanting(seeded(77));
    this.life = new Life(this.scene, thing => this.keep(thing), this.shared, seeded(31), hill, this.mobile);
    this.snowmen = new Snowmen(this.scene, thing => this.keep(thing), hill, mobile);
    this.landscape = new Landscape(this.scene, thing => this.keep(thing), this.nodes, this.shared);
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
      uTop: {value: new Color()}, uMid: {value: new Color()}, uLow: {value: new Color()}, uSunColor: {value: new Color()}, uGlow: {value: 1},
      uRays: {value: 0}, uWisps: {value: 0},
      uRainbow: {value: 0}, uAurora: {value: 0}, uBow: {value: new Vector3()}
    });
    const sky = new Mesh(this.keep(new SphereGeometry(120, 40, 24)), this.keep(new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: SKY_FRAGMENT
    })));
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.sky = sky;
    // The rainbow stands over the spring stop, its foot behind the tree.
    const bow = (STOPS.find(s => s.season === 'spring').azimuth + 180) * RAD;
    this.skyUniforms.uBow.value.set(Math.sin(bow), .035, Math.cos(bow)).normalize();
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
    this.barkUniforms = this.uniforms({uSnowA: {value: 0}, uSnowB: {value: 0}, uMossA: {value: 0}, uMossB: {value: 0},
      uLeafyA: {value: 0}, uLeafyB: {value: 0}, uTwigA: {value: new Color()}, uTwigB: {value: new Color()}});
    const material = this.surface({}, this.barkUniforms, {
      head: `${GROWTH}
 attribute vec2 aLimb; varying vec2 vLimb; varying vec3 vAt, vUp;\n`,
      body: `vec3 transformed = grown(position);
        vLimb = aLimb; vAt = position; vUp = objectNormal;`
    }, {
      head: `uniform float uSnowA, uSnowB, uMossA, uMossB, uLeafyA, uLeafyB; uniform vec3 uTwigA, uTwigB; varying vec2 vLimb; varying vec3 vAt, vUp; ${SWEEP}
        float bh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }\n`,
      body: `
        float around = abs(vLimb.x * 2. - 1.);
        float ridge = bn(vec2(around * 26. + bn(vAt.xy * 1.7) * 3., vAt.y * 2.6)) * .65 + bn(vec2(around * 60., vAt.y * 8.)) * .35;
        float plate = bn(vec2(around * 9. + bn(vAt.zy * 1.3) * 2., vAt.y * 1.1));
        vec3 bark = mix(vec3(.045, .027, .018), vec3(.31, .205, .135), smoothstep(.2, .85, ridge));
        bark = mix(bark, bark * vec3(1.25, 1.12, .95) + .012, smoothstep(.45, .8, plate));
        bark = mix(vec3(.12, .08, .055), bark, smoothstep(.02, .12, vLimb.y));
        bark *= mix(.55, 1., smoothstep(0., .5, vAt.y + .1));
        float turned = sweep(clamp((7.6 - vAt.y) / 7.6, 0., 1.));
        float snow = mix(uSnowA, uSnowB, turned);
        // Inside a full crown, twigs take on the colour of the leaves around them.
        float leafy = mix(uLeafyA, uLeafyB, turned) * smoothstep(.13, .05, vLimb.y);
        bark = mix(bark, mix(uTwigA, uTwigB, turned), leafy);
        // Moss settles on top of roots and limbs, and climbs the shaded side of the trunk.
        float damp = vUp.y * .62 + smoothstep(1.7, .0, vAt.y) * .38 + vUp.x * -.2 + (plate - .5) * .7 + (ridge - .5) * .45;
        bark = mix(bark, mix(vec3(.075, .115, .022), vec3(.235, .31, .07), ridge), smoothstep(.42, .8, damp) * mix(uMossA, uMossB, turned) * smoothstep(.02, .07, vLimb.y));
        float lies = smoothstep(.12, .62, vUp.y + (ridge - .5) * .45) * snow;
        diffuseColor.rgb = mix(mix(bark, bark * 1.25 + vec3(.05, .06, .075), snow * .6), vec3(.86, .92, .98), lies);`
    });
    const mesh = new Mesh(this.keep(limbGeometry(this.nodes)), material);
    const depth = this.keep(new MeshDepthMaterial({depthPacking: RGBADepthPacking}));
    depth.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.barkUniforms);
      shader.vertexShader = GROWTH + '\n' + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = grown(position);');
    };
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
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

  foliageGeometry(at, out, rnd, clump, born = new Float32Array(at.length / 3)) {
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', new InstancedBufferAttribute(at, 3));
    g.setAttribute('aOut', new InstancedBufferAttribute(out, 3));
    g.setAttribute('aRandom', new InstancedBufferAttribute(rnd, 4));
    g.setAttribute('aClump', new InstancedBufferAttribute(clump, 2));
    g.setAttribute('aBorn', new InstancedBufferAttribute(born, 1));
    return g;
  }

  foliageMesh(geometry, uniforms) {
    const material = this.keep(new ShaderMaterial({
      uniforms, side: DoubleSide,
      vertexShader: `${LEAF_VERTEX}
        varying vec3 vOut, vWorld; varying vec4 vRandom; varying vec2 vClump; varying float vDistance, vGust;
        void main() {
          vec4 view = leafPosition(); vGust = gustAt(aAt) * uWind;
          vOut = aOut; vWorld = aAt; vRandom = aRandom; vClump = aClump; vDistance = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uColorsA[3], uColorsB[3], uKeyDirection, uSunDirection, uKeyColor, uAmbient, uBounce, uHorizon;
        uniform float uFog, uVarietyA, uVarietyB, uBloomingA, uBloomingB;
        uniform vec3 uBloomA[2], uBloomB[2]; uniform vec4 uLamp; uniform float uRing;
        varying vec2 vLeafUv, vClump; varying float vSeason, vDistance, vGust; varying vec3 vOut, vWorld; varying vec4 vRandom;
        void main() {
          vec4 t = texture2D(uMap, vLeafUv);
          // Hold leaf coverage steady as mip levels blur the alpha edge.
          float a = clamp((t.a - .42) / max(fwidth(t.a), .001) + .5, 0., 1.);
          if (a < .5) discard;
          vec3 n = normalize(vOut);
          float key = dot(n, uKeyDirection);
          float open = mix(.25, 1., smoothstep(.3, .95, vClump.y)) * mix(.42, 1., smoothstep(-.6, .5, n.y));
          // A passing gust turns the leaves over and shows their pale side.
          float light = clamp(key * .62 + .5 + (vGust - .7) * .13 * (.4 + vRandom.y), 0., 1.) * open;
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
          float through = pow(max(dot(-toEye, uSunDirection), 0.), 4.) * smoothstep(.36, .95, vClump.y);
          float skin = pow(max(dot(-toEye, uSunDirection), 0.), 1.6) * smoothstep(.55, 1., vClump.y) * detail;
          vec3 lamp = uAmbient * mix(.7, 1., n.y * .5 + .5) + uBounce * max(-n.y, 0.) * .5 + uKeyColor * light;
          col *= lamp;
          // Lantern light from underneath: a pool around the nearest one, a wash from the ring.
          vec3 toLamp = uLamp.xyz - vWorld;
          float pool = uLamp.w * 1.35 / (.7 + dot(toLamp, toLamp) * .95);
          float wash = uRing * smoothstep(3.9, 2.2, vWorld.y) * smoothstep(7.5, 4.5, length(vWorld.xz)) * .2;
          col += mix(body, lit, .4) * vec3(1., .58, .26) * (pool + wash) * mix(.5, 1.1, detail);
          col = col / (1. + max(max(col.r, max(col.g, col.b)) - .72, 0.) * .85);
          col += lit * uKeyColor * (through * .46 + skin * .13);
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
    this.bushUniforms = {...this.foliageUniforms(), uGrow: {value: 9}, uTreeScale: {value: 1}};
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
      vertexShader: `attribute vec4 aSpot, aRandom; uniform float uBloomed; uniform float uCellsA[4], uCellsB[4], uAmountA, uAmountB;
        varying vec2 vUv; varying float vDistance, vRise, vTint; ${SWEEP} ${WIND}
        void main() {
          float m = sweep(clamp(length(aSpot.xz) / 24. + aRandom.x * .25, 0., 1.));
          int k = int(aSpot.w + .5);
          float cellA = uCellsA[k], cellB = uCellsB[k];
          float cell = m < .5 ? cellA : cellB;
          float grown = clamp(((m < .5 ? uAmountA : uAmountB) * 1.08 - aRandom.x) / .08, 0., 1.);
          // One plant dies back into the grass before the next season's comes up.
          if (abs(cellA - cellB) > .5) grown *= smoothstep(0., .8, abs(m * 2. - 1.));
          float open = clamp((uBloomed - length(aSpot.xz) - aRandom.y) / 2.4, 0., 1.);
          float tall = (.46 + aRandom.y * .3) * grown * open * (1. + sin(open * 3.1416) * .22);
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
    // Pebbles kicked to the edges of the path and gathered around the roots.
    for (let i = 0; i < 46; i++) {
      const by = i < 26, d = by ? 1.3 + random() * 11 : .75 + random() * 1.7, a = random() * TAU;
      const z = by ? d : Math.sin(a) * d, x = by ? Math.sin(z * .34 + .3) * 1.25 * Math.min(1, z / 7) + (random() < .5 ? -1 : 1) * (.34 + z * .02 + random() * .22) : Math.cos(a) * d;
      const r = .028 + random() * .055, base = position.length / 3, turn = random() * TAU, long = 1 + random() * .6, y0 = hill(x, z) + r * .3;
      for (let v = 0; v <= 5; v++) for (let u = 0; u <= 7; u++) {
        const t = v / 5 * Math.PI, f = u % 7 / 7 * TAU, px = Math.sin(t) * Math.cos(f) * r * long, pz = Math.sin(t) * Math.sin(f) * r;
        position.push(x + px * Math.cos(turn) - pz * Math.sin(turn), y0 + Math.cos(t) * r * .62, z + px * Math.sin(turn) + pz * Math.cos(turn));
        if (v && u) { const b = base + v * 8 + u, c = b - 8; index.push(c - 1, c, b, c - 1, b, b - 1); }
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
    const total = this.light ? 9000 : QUALITY[0].leaves;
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
      clumps.push({x: tip.x, y: tip.y, z: tip.z, r, seed: random(), born: tip.born});
    }
    const at = new Float32Array(total * 3), out = new Float32Array(total * 3);
    const rnd = new Float32Array(total * 4), clump = new Float32Array(total * 2);
    const weights = [], born = new Float32Array(total);
    let sum = 0;
    for (const q of clumps) weights.push(sum += q.r * q.r);
    const n = new Vector3(), p = new Vector3(), o = new Vector3();
    for (let i = 0; i < total; i++) {
      const pick = random() * sum;
      const q = clumps[weights.findIndex(w => w >= pick)];
      const a = random() * TAU, y = Math.pow(random(), .8) * 1.75 - .75, ring = Math.sqrt(Math.max(0, 1 - y * y));
      n.set(Math.cos(a) * ring, y, Math.sin(a) * ring);
      let rank = random();
      born[i] = q.born * .92 + i % 97 / 97 * .13;
      if (i % 6 === 0) {
        // The last clusters to fall sit right on the twigs, for winter.
        const tip = tips[Math.floor(random() * tips.length)];
        p.set(tip.x, tip.y + .03, tip.z);
        born[i] = tip.born * .94;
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
    const g = this.foliageGeometry(at, out, rnd, clump, born);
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
    const count = this.light ? 13000 : QUALITY[0].grass;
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
        uniform float uHeightA, uHeightB, uTuft; varying float vTall, vTint, vRoll; varying vec3 vGround; ${SWEEP} ${WIND} ${PHASE}\n`,
      body: `
        float grown = mix(uHeightA, uHeightB, sweep(groundPhase(aSpot.xz))) * mix(.42, 1., smoothstep(.6, 2.4, length(aSpot.xz)));
        float gc = cos(aSpot.w), gs = sin(aSpot.w);
        vec3 transformed = vec3(mat2(gc, gs, -gs, gc) * position.xz * aVary.z * 1.25 * uTuft, 0.).xzy;
        transformed.y = position.y * aVary.x * grown;
        float roll = gustAt(aSpot.xyz) * .75 * uWind;
        transformed.xz += (wind(aSpot.xyz, aVary.y * .3).xz * .09 + vec2(.05, .02) * roll * uWind) * aTall * aTall * grown;
        transformed += aSpot.xyz;
        vTall = aTall; vTint = aVary.y; vGround = aSpot.xyz; vRoll = roll;`
    }, {
      head: FIELD + 'varying float vTall, vTint, vRoll;\n', body: `
        float m = sweep(groundPhase(vGround.xz));
        float patches = gn(vGround.xz * .55);
        vec3 root = mix(uRootA, uRootB, m), tip = mix(uTipA, uTipB, m);
        diffuseColor.rgb = mix(root, tip, clamp(vTall * .85 + patches * .3 + (vTint - .5) * .35, 0., 1.));
        diffuseColor.rgb = mix(diffuseColor.rgb, tip * 1.12, step(.93, vTint) * vTall * .5);
        diffuseColor.rgb *= 1. + (vRoll - .5) * .3 * vTall;`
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
    this.flowers = sprite(this.light ? 420 : QUALITY[0].flowers, onHill(.5, 21, .2, 3), {uCell: {value: 0}, uA: {value: 0}, uB: {value: 0}}, `
      uniform float uA, uB, uBloomed;
      void main() {
        float grown = mix(uA, uB, sweep(aRandom.x)) * step(.02, mix(uA, uB, sweep(aRandom.x))) * clamp((uBloomed - length(aAt.xz) - aRandom.w) / 2., 0., 1.);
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
    this.litter = sprite(this.light ? 800 : QUALITY[0].litter, onHill(.62, 12, .13), {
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
    const layer = (count, cell, c1, c2, o) => sprite(Math.round(count * (this.light ? .5 : 1)), air, {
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
    const share = this.light ? .72 : 1;
    this.leaves.geometry.instanceCount = Math.round(q.leaves * share);
    this.grass.geometry.instanceCount = Math.round(Math.min(q.grass, this.light ? 13000 : 1e9) * share);
    this.flowers.geometry.instanceCount = Math.round(q.flowers * (this.light ? .6 : 1));
    this.plants.geometry.instanceCount = Math.round(q.plants * (this.light ? .7 : 1));
    this.bushes.geometry.instanceCount = Math.round(q.bushes * share);
    this.bushBoost = Math.pow(QUALITY[0].bushes / this.bushes.geometry.instanceCount, .45);
    this.litter.geometry.instanceCount = Math.round(q.litter * (this.light ? .5 : 1));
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
    if (this.mobile !== w < 768) this.snowmen?.layout(w < 768);
    this.mobile = w < 768;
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

  /** Plays the opening once: a seed falls, a seedling, a sapling, the tree. Calls `gust` as the crown fills and `done` on the last frame. */
  startOpening(done, gust) {
    this.opening = {at: 0, speed: 1, view: 0, turn: 0, watch: 1, bloom: 0, done, gust};
    this.seedling = new Seedling(this.scene, this.shared, thing => this.keep(thing));
  }

  skipOpening() { if (this.opening) { this.opening.speed = 7; this.opening.gust = null; } }

  advanceOpening(delta) {
    const o = this.opening, part = (from, to) => ease(clamp((o.at - from) / (to - from)));
    o.at += delta * o.speed;
    // It branches out while still small, so there is a leafy sapling before there is a tree.
    const steady = clamp((o.at - 3.95) / 2.95), grow = mix(steady, Math.sqrt(steady), .5);
    this.shared.uGrow.value = grow * 1.2;
    this.shared.uTreeScale.value = .13 + .87 * Math.pow(part(4.05, 7.3), 1.25);
    o.view = part(3.1, 7.6);
    o.turn = 1 - part(0, 7.7);
    o.watch = 1 - part(1.5, 2.3);          // the camera follows the seed down
    o.bloom = part(5, 7.4);
    this.shared.uBloomed.value = o.at < 7.7 ? Math.pow(clamp((o.at - 4.7) / 2.9), 1.5) * 30 : 99;
    // Gusts pick up as the crown fills out.
    o.breeze = 1 + 1.5 * part(5.4, 6.2) * (1 - part(6.6, 7.7));
    this.dawn = 1 - part(3.6, 7);
    this.seedling.light(clamp(o.at / 1.75), part(1.72, 2.05), clamp((o.at - 1.85) / 1.1), clamp((o.at - 3.3) / .75), this.time);
    this.seedling.update(part(2.2, 3.35), part(3.6, 4.9), part(4.6, 5.3), this.time);
    if (o.at > 6 && o.gust) { o.gust(); o.gust = null; }
    // The swing drops from its branch and settles.
    const drop = clamp((o.at - 6.9) / .8), bounce = drop < .6 ? (drop / .6) ** 2 : 1 - Math.sin((drop - .6) / .4 * Math.PI) * .12;
    this.landscape.swing.visible = o.at > 6.9;
    this.landscape.swing.scale.setScalar(Math.max(.001, bounce));
    if (o.at < 7.75) return;
    this.shared.uGrow.value = 1.2;
    this.shared.uTreeScale.value = 1;
    this.shared.uBloomed.value = 99;
    this.dawn = 0;
    this.landscape.swing.scale.setScalar(1);
    this.seedling.remove();
    this.opening = null;
    o.done?.();
  }

  update(delta) {
    this.delta = (this.delta || 0) + delta;
    if (this.still) {
      this.position = this.target;
    } else {
      this.time += delta * MOTION.windSpeed;
      this.position += (this.target - this.position) * (1 - Math.exp(-MOTION.damping * delta));
    }
    if (this.opening) this.advanceOpening(delta);
    const i = Math.min(STOPS.length - 2, Math.floor(this.position));
    const raw = this.position - i, t = ease(raw);
    const a = STOPS[i], b = STOPS[i + 1];
    this.festival?.update(this.still ? 0 : delta);
    this.applySeason(SEASONS[a.season], SEASONS[b.season], t);
    this.applyCamera(a, b, t);
    this.shared.uTime.value = this.time;
    this.shared.uWind.value = this.still ? 0 : MOTION.windStrength * (this.opening?.breeze || 1);
  }

  applySeason(a, b, t) {
    const dawn = this.dawn;
    const pair = this.pair ||= {x: new Color(), y: new Color()};
    const blend = (out, x, y) => out.copy(pair.x.set(x)).lerp(pair.y.set(y), t);
    const num = (x, y) => mix(x, y, t);
    const s = this.shared, sky = this.skyUniforms;
    s.uMix.value = t;
    this.winter = num(a.snow, b.snow);
    const dust = this.landscape.dust, lies = (season, part) => part * ((SEASONS[season] === a ? 1 - t : 0) + (SEASONS[season] === b ? t : 0));
    for (const season in dust) { const amount = clamp(lies(season, 1) * 1.6 - .6); dust[season].visible = amount > .01; dust[season].scale.setScalar(Math.max(.01, amount)); }
    s.uEvening.value = num(a.sky.evening || 0, b.sky.evening || 0);
    blend(sky.uTop.value, a.sky.top, b.sky.top).lerp(pair.x.set(DAWN.top), dawn);
    blend(sky.uMid.value, a.sky.mid, b.sky.mid).lerp(pair.x.set(DAWN.mid), dawn);
    blend(sky.uLow.value, a.sky.low, b.sky.low).lerp(pair.x.set(DAWN.low), dawn);
    blend(s.uHorizon.value, a.sky.horizon, b.sky.horizon).lerp(pair.x.set(DAWN.horizon), dawn);
    blend(sky.uSunColor.value, a.sun.color, b.sun.color).lerp(pair.x.set(DAWN.light), dawn);
    sky.uGlow.value = num(a.sun.glow, b.sun.glow);
    sky.uRays.value = num(a.sun.rays || 0, b.sun.rays || 0) + dawn * .5;
    sky.uWisps.value = num(a.sky.wisps || 0, b.sky.wisps || 0);
    sky.uRainbow.value = num(a.sky.rainbow || 0, b.sky.rainbow || 0);
    sky.uAurora.value = num(a.sky.aurora || 0, b.sky.aurora || 0);
    const cloud = this.landscape.clouds.material.uniforms;
    cloud.uCover.value = num(a.sky.clouds || 0, b.sky.clouds || 0);
    blend(cloud.uLit.value, a.sky.cloud[0], b.sky.cloud[0]).lerp(pair.x.set(DAWN.cloud[0]), dawn);
    blend(cloud.uBody.value, a.sky.cloud[1], b.sky.cloud[1]).lerp(pair.x.set(DAWN.cloud[1]), dawn);
    blend(cloud.uShade.value, a.sky.cloud[2], b.sky.cloud[2]).lerp(pair.x.set(DAWN.cloud[2]), dawn);
    this.landscape.clouds.visible = cloud.uCover.value > .01;
    const alive = this.still ? 0 : 1;
    this.life.show(num(a.particles.butterflies || 0, b.particles.butterflies || 0) * alive, num(a.particles.fireflies || 0, b.particles.fireflies || 0) * alive);
    this.sunHeight = num(a.sun.height, b.sun.height);
    this.keyHeight = num(a.key.height, b.key.height);

    blend(this.key.color, a.key.color, b.key.color).lerp(pair.x.set(DAWN.light), dawn);
    this.key.intensity = num(a.key.intensity, b.key.intensity) * (1 + dawn * .12);
    blend(this.hemi.color, a.hemi.sky, b.hemi.sky).lerp(pair.x.set('#e9c9d6'), dawn);
    blend(this.hemi.groundColor, a.hemi.ground, b.hemi.ground).lerp(pair.x.set('#a98a63'), dawn);
    this.hemi.intensity = num(a.hemi.intensity, b.hemi.intensity) * (1 + dawn * .75);
    s.uKeyColor.value.copy(this.key.color).multiplyScalar(this.key.intensity * .3);
    s.uAmbient.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * .4);
    s.uBounce.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity * .35);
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
    const bloom = this.opening ? this.opening.bloom : 1;
    u.uScaleA.value = u.uScaleB.value = this.bushBoost * (.35 + .65 * bloom);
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

    this.barkUniforms.uMossA.value = a.moss || 0; this.barkUniforms.uMossB.value = b.moss || 0;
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
      const w = this.still ? 0 : num(a.particles[name], b.particles[name]);
      mesh.material.uniforms.uWeight.value = w;
      mesh.visible = w > .002;
    }
  }

  applyCamera(a, b, t) {
    const m = this.mobile || this.width / this.height < .9;
    // Without motion the camera stays put, except to stand among the lanterns.
    if (this.still) { const at = STOPS[Math.round(this.position)]; b = a = at.id === 'projects' ? at : STOPS[0]; t = 0; }
    const angle = mix(a.azimuth, b.azimuth, t) * RAD + (this.festival?.orbit || 0);
    let distance = mix(a.distance, b.distance, t);
    // The camera swings a little wide between stops, like a crane move.
    distance += Math.sin(t * Math.PI) * 1.6 * (a === b ? 0 : 1);
    if (m) distance *= CAMERA.mobile.distance;
    // On squarer windows step back a little, so the whole ring of lanterns fits beside the note.
    else distance *= 1 + Math.max(0, 1.68 / (this.width / this.height) - 1) * mix(a.wide || 0, b.wide || 0, t);
    const x = Math.sin(angle) * distance, z = Math.cos(angle) * distance;
    const y = Math.max(mix(a.height, b.height, t), hill(x, z) + 1.1);
    if (this.opening) {
      // Start low in the grass beside the seedling, then rise and draw back as it grows.
      const o = this.opening, k = o.view, near = 2.35, far = near * Math.pow(distance / near, k), turn = angle + o.turn * 1.5;
      // Height follows distance, so the plant keeps its place in the frame all the way out.
      const away = (far - near) / (distance - near);
      const eye = Math.max(mix(.62 + o.watch * .3, y, away) + Math.sin(Math.sqrt(away) * Math.PI) * 1.9, hill(Math.sin(turn) * far, Math.cos(turn) * far) + .55);
      this.camera.position.set(Math.sin(turn) * far, eye, Math.cos(turn) * far);
      this.camera.lookAt(0, mix(mix(.36, Math.max(.3, this.seedling.fall(clamp(o.at / 1.75))[1] * .8), o.watch), a.look ?? CAMERA.lookHeight, away), 0);
    } else {
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, m ? mix(a.mobileLook ?? CAMERA.lookHeight, b.mobileLook ?? CAMERA.lookHeight, t) : mix(a.look ?? CAMERA.lookHeight, b.look ?? CAMERA.lookHeight, t), 0);
    }
    this.sky.position.copy(this.camera.position);
    const shift = m ? CAMERA.mobile.tree : mix(a.tree, b.tree, t);
    this.camera.setViewOffset(this.width, this.height, -shift * this.width / 2,
      m ? mix(a.mobileLift ?? CAMERA.mobile.lift, b.mobileLift ?? CAMERA.mobile.lift, t) * this.height * (this.opening ? this.opening.view : 1) + (this.festival?.lift || 0) : 0, this.width, this.height);

    const sun = angle + Math.PI - mix(a.sun, b.sun, t) * RAD;
    if (a.sunHeight || b.sunHeight) this.sunHeight = mix(a.sunHeight ?? SEASONS[a.season].sun.height, b.sunHeight ?? SEASONS[b.season].sun.height, t);
    this.shared.uSunDirection.value.set(Math.sin(sun), this.sunHeight, Math.cos(sun)).normalize();
    const key = angle + Math.PI - mix(a.key, b.key, t) * RAD;
    const dir = this.shared.uKeyDirection.value.set(Math.sin(key), this.keyHeight, Math.cos(key)).normalize();
    this.key.position.copy(dir).multiplyScalar(28).add(this.key.target.position.set(0, 2.2, 0));
  }

  render() {
    const wind = this.still ? 0 : MOTION.windStrength, delta = this.delta || 0; this.delta = 0;
    this.landscape.update(this.time, wind, delta);
    this.snowmen.update(this.winter, this.time, delta, wind, this.still);
    this.camera.updateMatrixWorld();
    this.title?.update(this.camera, this.canvas);
    if (this.frameCount++ % QUALITY[this.level].shadowEvery === 0 || this.still) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.onRender?.();
  }

  dispose() {
    this.title?.dispose();
    for (const thing of this.trash) thing.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
  }
}
