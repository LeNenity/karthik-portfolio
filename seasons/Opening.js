// The opening film: one shot, about eight seconds. A seed falls at night, sinks, and sends out roots. Its
// shoot breaks the surface at sunrise. The camera climbs round the trunk while years go by, everything
// holds still in the snow, then the crown bursts open and its leaves carry the name in.
import {BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, ShaderMaterial, Vector3} from './vendor/three.min.js';
import {Seedling} from './Seedling.js';
import {limbGeometry} from './Tree.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), part = (t, a, b) => ease(clamp((t - a) / (b - a)));
export const LENGTH = 8.5, SHORT = 2.75;      // slow devices start as the shoot comes up
const DEEP = -1.05, BURST = 6.55;
//             time, turn, distance, height, looking at, sideways drift
const PATH = [[0, .1, 3.5, 1.0, 1.15], [1.05, .06, 2.7, .3, .12], [1.6, .02, 2.2, -.78, -.92], [2.45, -.03, 3.1, -.98, -1.02], [2.92, 0, 2.05, -.2, .0], [3.28, .1, 1.8, .42, .42],
  [3.8, .62, 2.4, .62, .62], [4.4, 1.7, 4.1, 1.35, 1.5], [5.0, 2.9, 6.8, 2.5, 2.7], [5.6, 3.95, 10.4, 2.9, 3.7], [6.1, 4.5, 12.2, 1.7, 4.3], [6.55, 4.72, 11.6, 1.3, 4.4]];
// Seasons and nights that pass on the way: [time, season]; each blends into the next over the gap before it.
const YEARS = [[3.3, 'spring'], [4.1, 'spring'], [4.55, 'summer'], [4.8, 'summer'], [5.2, 'autumn'], [5.45, 'autumn'], [5.85, 'winter'], [BURST, 'winter'], [BURST + .75, 'summer']];
const NIGHTS = [4.35, 5.15, 5.75];

// A smooth line through the keys, without the wobble of an ordinary spline.
function along(keys, t, k) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], h = b[0] - a[0], u = clamp((t - a[0]) / h), slope = n => { const p = keys[n - 1], q = keys[n], r = keys[n + 1]; if (!p || !r) return 0; const d0 = (q[k] - p[k]) / (q[0] - p[0]), d1 = (r[k] - q[k]) / (r[0] - q[0]); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); };
  const m0 = slope(i) * h, m1 = slope(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
}

const GLSL_NOISE = `
  float sh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1., 0.)), f.x), mix(sh(i + vec2(0., 1.)), sh(i + 1.), f.x), f.y); }`;

export class Opening {
  constructor(tree, hill, {short = false, done, name, gust}) {
    Object.assign(this, {tree, hill, done, name, gust, at: short ? SHORT : 0, speed: 1, breeze: 1, bloom: 0, night: 1, dawn: 0, cut: 0, flash: 0});
    const keep = thing => tree.keep(thing), random = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(9041);
    this.parts = [];
    this.seedling = new Seedling(tree.scene, tree.shared, keep);
    const add = mesh => { mesh.frustumCulled = false; tree.scene.add(mesh); this.parts.push(mesh); return mesh; };
    this.u = {uSeed: {value: new Vector3(0, 1, .12)}, uGlow: {value: 1}, uDay: {value: 0}, uGrow: {value: 0}, uTreeScale: {value: 1}, uShoot: {value: 0}, uFade: {value: 1}, uSunrise: {value: new Color('#ffcf8a')}};

    // ---- the earth, cut away
    const cols = 90, rows = 2, position = [], index = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const x = (c / cols - .5) * 22; position.push(x, r ? r === 1 ? -1.4 : -9 : hill(x, 0) + .03, 0); if (r && c) { const b = r * (cols + 1) + c, a = b - cols - 1; index.push(a - 1, b - 1, a, a, b - 1, b); } }
    const wall = keep(new BufferGeometry()); wall.setAttribute('position', new BufferAttribute(new Float32Array(position), 3)); wall.setIndex(index);
    this.wall = add(new Mesh(wall, keep(new ShaderMaterial({
      side: DoubleSide, uniforms: this.u, vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 uSeed, uSunrise; uniform float uGlow, uDay, uShoot; varying vec3 vAt; ${GLSL_NOISE}
        void main() {
          vec2 p = vAt.xy; float down = -p.y - p.x * p.x / -118.;
          float big = sn(p * 1.7 + 3.) * .6 + sn(p * 4.1) * .4, mid = sn(p * 9.) * .55 + sn(p * 21.) * .45, fine = sn(p * 60.) * .5 + sn(p * 130.) * .5;
          float depth = down + (big - .5) * .5;
          vec3 top = vec3(.105, .06, .034), body = vec3(.30, .165, .085), clay = vec3(.42, .235, .12);
          vec3 col = mix(top, body, smoothstep(.12, .7, depth)); col = mix(col, clay, smoothstep(1.3, 2.4, depth + (mid - .5) * .4) * .8);
          col *= .62 + mid * .5 + fine * .28; float height = mid * .6 + fine * .3;
          // Stones, each with a lit side.
          vec2 lean = normalize(uSeed.xy - p + 1e-4);
          for (int layer = 0; layer < 2; layer++) {
            float s = layer == 0 ? 1.9 : 4.6; vec2 g = p * s + float(layer) * 17.3, i = floor(g), f = fract(g) - .5; float r = sh(i + 4.7);
            if (r > .5) { vec2 o = (vec2(sh(i), sh(i + 9.1)) - .5) * .46, q = f - o; float a = sh(i + 2.2) * 3.; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; q.y *= 1.5; float R = .13 + r * .13, d = length(q) + (sn(g * 5.) - .5) * .05;
              float inside = smoothstep(R, R - .03, d); vec3 stone = mix(vec3(.34, .29, .25), vec3(.55, .47, .39), sh(i + 6.)) * (.55 + .75 * smoothstep(-.6, .7, dot(normalize(f - o + 1e-4), lean) * d / R)) * (.85 + fine * .3);
              col = mix(col * (1. - .5 * smoothstep(R + .09, R, d)), stone, inside); }
          }
          // Fine pale root hairs under the turf.
          float hair = smoothstep(.93, 1., sn(vec2(p.x * 46. + sin(p.y * 9.) * 1.6, p.y * 5.))) * smoothstep(.55, .02, down); col += vec3(.3, .24, .16) * hair;
          float d = distance(p, uSeed.xy), warm = uGlow * (.95 / (1. + d * d * 3.4) + .5 * exp(-d * d * 9.));
          vec3 light = vec3(.075, .085, .15) + vec3(1.75, 1.02, .44) * warm + uSunrise * uDay * (1.2 * exp(-down * 1.7) + .16);
          // The light carried by the shoot on its way up.
          light += vec3(.75, 1.05, .35) * uShoot * exp(-pow(abs(p.x) * 2.6, 2.)) * smoothstep(-1.4, -.2, p.y) * .8;
          gl_FragColor = vec4(col * light * 1.55, 1.);
          #include <colorspace_fragment>
        }`
    }))));

    // ---- roots, and the shoot that goes the other way
    const nodes = [{x: 0, y: DEEP, z: .1, parent: -1, r: .034, born: 0}, {x: .001, y: DEEP, z: .1, parent: 0, r: .001, born: 0}];
    const run = (from, angle, length, r, born, depth) => {
      let at = from, a = angle; const steps = Math.max(4, Math.round(length / .055)), wob = random() * 9, share = length / 2.6;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, q = nodes[at]; a += Math.sin(i * .5 + wob) * .07 + (random() - .5) * .16; a += (angle * .92 + -Math.PI / 2 * .08 - a) * .04;
        nodes.push({x: q.x + Math.cos(a) * .055, y: Math.min(q.y + Math.sin(a) * .055, -.1), z: clamp(q.z + (random() - .48) * .022, .05, .55), parent: at, r: Math.max(.0035, r * Math.pow(1 - t, .75)), born: born + t * share}); at = nodes.length - 1;
        if (depth < 3 && i > 3 && random() < .13) run(at, a + (random() < .5 ? -1 : 1) * (.5 + random() * .6), length * (1 - t) * .75 + .16, r * (1 - t) * .7 + .004, born + t * share, depth + 1);
      }
    };
    for (let i = 0; i < 11; i++) run(0, -Math.PI * (.03 + .94 * (i + .5 + (random() - .5) * .5) / 11), 1.5 + random() * 1.5, .026 + random() * .014, .02, 1);
    let top = 0; const reach = Math.max(...nodes.map(n => n.born)); for (const n of nodes) n.born /= reach;
    this.roots = add(new Mesh(keep(limbGeometry(nodes)), keep(new ShaderMaterial({
      uniforms: this.u, vertexShader: `attribute vec4 aAxis; attribute vec3 aLimb; uniform float uGrow; varying float vAge; varying vec3 vN, vAt;
        void main() { vAge = uGrow - aAxis.w; float girth = smoothstep(0., .09, vAge) * (.45 + .55 * smoothstep(0., .6, vAge)); vAt = aAxis.xyz + (position - aAxis.xyz) * girth; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.); }`,
      fragmentShader: `uniform vec3 uSeed; uniform float uGlow, uDay; varying float vAge; varying vec3 vN, vAt; ${GLSL_NOISE}
        void main() {
          if (vAge < .002) discard; vec3 n = normalize(vN); vec2 to = uSeed.xy - vAt.xy; float d = length(to);
          float side = .5 + .5 * dot(n, normalize(vec3(to, .5))); vec3 skin = mix(vec3(.42, .27, .15), vec3(.86, .69, .45), .35 + .65 * sn(vAt.xy * vec2(40., 40.)));
          vec3 col = skin * (vec3(.10, .10, .15) + vec3(1.6, 1., .5) * uGlow * side / (1. + d * d * 1.5) + vec3(1., .82, .6) * uDay * .35);
          // The growing ends are lit from inside.
          col += vec3(1.9, 1.25, .45) * exp(-vAge * 26.) + vec3(.9, .5, .16) * exp(-vAge * 7.) * .55;
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`
    }))));
    const stalk = [{x: 0, y: DEEP, z: .12, parent: -1, r: .02, born: 0}, {x: .001, y: DEEP, z: .12, parent: 0, r: .001, born: 0}];
    for (let i = 1; i <= 24; i++) { const t = i / 24; stalk.push({x: Math.sin(t * 5.2) * .05 * (1 - t), y: mix(DEEP, .03, t), z: .12 * (1 - t), parent: top, r: .019 - t * .004, born: t * .92}); top = stalk.length - 1; }
    this.stalkGrow = {value: 0};
    this.stalk = add(new Mesh(keep(limbGeometry(stalk)), keep(new ShaderMaterial({
      uniforms: {uGrow: this.stalkGrow}, vertexShader: `attribute vec4 aAxis; uniform float uGrow; varying float vAge; varying vec3 vN;
        void main() { vAge = uGrow - aAxis.w; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(aAxis.xyz + (position - aAxis.xyz) * smoothstep(0., .1, vAge), 1.); }`,
      fragmentShader: `varying float vAge; varying vec3 vN; void main() { if (vAge < .002) discard; gl_FragColor = vec4(mix(vec3(.36, .55, .14), vec3(.85, .95, .5), .5 + .5 * normalize(vN).x) * .9 + vec3(.9, 1., .4) * exp(-vAge * 9.), 1.);
        #include <colorspace_fragment> }`
    }))));

    // ---- crumbs of earth and drops of dew thrown up as it breaks through, then the leaves that bring the name
    const quads = (count, map) => {
      const g = keep(new InstancedBufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const spot = new InstancedBufferAttribute(new Float32Array(count * 4), 4), turn = new InstancedBufferAttribute(new Float32Array(count * 4), 4); g.setAttribute('aSpot', spot); g.setAttribute('aTurn', turn);
      const mesh = add(new Mesh(g, keep(new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, uniforms: {uMap: {value: map}, uLight: {value: new Color('#fff')}, uFade: {value: 1}}, defines: map ? {LEAF: 1} : {},
        vertexShader: `attribute vec4 aSpot, aTurn; varying vec2 vUv; varying float vKind, vLit;
          void main() { vUv = position.xy; vKind = aTurn.w; float a = aTurn.x, b = aTurn.y; vec3 q = vec3(position.xy, 0.); q.yz = vec2(q.y * cos(b), q.y * sin(b)); q.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xy; vLit = .72 + .4 * abs(cos(b)) + aTurn.z;
            vec4 v = viewMatrix * vec4(aSpot.xyz, 1.); v.xyz += q * aSpot.w; gl_Position = projectionMatrix * v; }`,
        fragmentShader: `uniform sampler2D uMap; uniform vec3 uLight; uniform float uFade; varying vec2 vUv; varying float vKind, vLit;
          void main() {
            #ifdef LEAF
            vec4 t = texture2D(uMap, vec2((vKind + .5 + vUv.x * .49) / 8., .75 + vUv.y * .245)); if (t.a < .3) discard; gl_FragColor = vec4(pow(t.rgb, vec3(2.2)) * uLight * vLit, smoothstep(.3, .6, t.a) * uFade);
            #else
            float a = atan(vUv.y, vUv.x), d = length(vUv) * (vKind < .5 ? 1.12 + .16 * sin(a * 3. + vLit * 40.) + .1 * sin(a * 7. + vLit * 90.) : 1.); if (d > 1.) discard; float shine = smoothstep(.5, .1, length(vUv - vec2(-.3, .35)));
            gl_FragColor = vKind < .5 ? vec4(vec3(.16, .085, .045) * uLight * (1.2 - d * .5), uFade) : vec4(mix(vec3(.75, .9, 1.) * uLight, vec3(2.2), shine), uFade * mix(.35, .95, smoothstep(.5, 1., d) + shine));
            #endif
            #include <colorspace_fragment> }`
      })))); mesh.renderOrder = 5; mesh.visible = false; return {mesh, spot, turn, count};
    };
    this.crumbs = quads(150); this.toss = Array.from({length: 150}, (_, i) => { const a = random() * TAU, dew = i % 3 === 0; return {a, out: (.25 + random() * 1.1) * (dew ? 1 : .75), up: 1.5 + random() * 2.7, size: dew ? .005 + random() * .009 : .004 + random() * random() * .016, dew, late: random() * .06}; });
    const sheet = keep(new CanvasTexture(tree.art.leaves)); sheet.minFilter = LinearFilter; sheet.generateMipmaps = false;
    this.swarm = quads(tree.light ? 90 : 190, sheet); this.fly = Array.from({length: this.swarm.count}, () => { const a = random() * TAU, u = random() * 1.5 - .5, q = Math.sqrt(Math.max(0, 1 - u * u)); return {from: [Math.cos(a) * q * 4.4, 4.2 + u * 2.6, Math.sin(a) * q * 4.4], dir: [Math.cos(a) * q, .3 + u * .7, Math.sin(a) * q], speed: 5 + random() * 9, spin: random() * 9 - 4.5, flip: 3 + random() * 7, size: .16 + random() * .17, kind: Math.floor(random() * 8), late: random(), letter: random(), px: random(), py: random(), swirl: (random() - .5) * 2}; });
    this.hidden = [tree.plants, tree.bushes, tree.rocks];
    this.v = new Vector3(); this.o = new Vector3();
  }

  skip() { this.speed = 7; this.gust = null; }

  /** The season on show and how dark it is, so the sky, leaves and ground can follow. */
  years() {
    const t = this.at; if (t < YEARS[0][0]) return ['spring', 'spring', 0];
    let i = 0; while (i < YEARS.length - 2 && t > YEARS[i + 1][0]) i++;
    const [a, b] = [YEARS[i], YEARS[i + 1]]; return [a[1], b[1], ease(clamp((t - a[0]) / (b[0] - a[0])))];
  }

  update(delta) {
    const {tree, u} = this, s = tree.shared; this.at += delta * this.speed; const t = this.at;
    // ---- light: night, sunrise, days and nights hurrying by, then the full day
    const racing = NIGHTS.reduce((sum, n) => sum + Math.exp(-(((t - n) / .15) ** 2)), 0) * .42;
    this.night = Math.max(1 - part(t, 2.75, 3.3), racing); this.dawn = part(t, 2.8, 3.2) * (1 - part(t, 3.6, 4.3)); this.flash = Math.exp(-(((t - 3.16) / .16) ** 2)) * .9 + Math.exp(-(((t - BURST - .28) / .26) ** 2)) * .8;
    this.sweep = t < 3.3 ? 0 : (t - 3.9) / .8;     // which day it is: the sun crosses once for each
    this.calm = part(t, 5.95, 6.15) * (1 - part(t, BURST - .05, BURST + .1));
    this.sky = 1 - part(t, 3.1, 3.7);   // no rainbow, petals or butterflies before the morning
    this.breeze = (1 + 1.2 * part(t, 3.5, 4) * (1 - part(t, 5.6, 6))) * (1 - .92 * this.calm) + 2.4 * part(t, BURST, BURST + .3) * (1 - part(t, 7.2, 8.2));

    // ---- the seed: down through the air, into the soil, then open
    const fall = clamp(t / 1.05), sink = part(t, 1.05, 1.55), x = Math.sin((1 - fall) * 7) * .5 * (1 - fall), y = sink ? mix(.06, DEEP, sink) : .06 + 1.75 * Math.pow(1 - fall, 1.2), awake = part(t, 1.55, 1.85);
    u.uSeed.value.set(x, y, .13); u.uGlow.value = mix(.42 + .3 * sink, 1.5, awake) * (1 + .5 * Math.exp(-(((t - 1.72) / .09) ** 2))) * (1 - part(t, 2.7, 3.2));
    this.seedling.drift([x, y, .13], t < 2.75, mix(.62, 1.05, awake) * (1 - part(t, 2.5, 3)), t, awake);
    u.uGrow.value = part(t, 1.66, 2.95) * 1.1; this.stalkGrow.value = part(t, 2.35, 3.1) * 1.1; u.uShoot.value = part(t, 2.4, 2.8) * (1 - part(t, 3.1, 3.5)); u.uDay.value = part(t, 2.8, 3.25);
    // The near half of the hill is there again the moment the camera comes up through it.
    const under = this.under = t < 2.4 || tree.camera.position.y < this.hill(tree.camera.position.x, tree.camera.position.z) + .1 && t < 3.3; s.uCut.value = under ? .01 : 1e4;
    this.wall.visible = this.roots.visible = this.stalk.visible = under; for (const mesh of this.hidden) if (mesh) mesh.visible = !under;

    // ---- the shoot, the sapling, the tree
    const sprout = part(t, 3.0, 3.5), rise = part(t, 3.35, 3.9), over = part(t, 3.62, 3.95);
    this.seedling.update(sprout, rise, over, t); if (t > 4.4) this.seedling.remove();
    s.uGrow.value = 1.2 * Math.sqrt(part(t, 3.5, 4.75)); s.uTreeScale.value = .1 + .9 * Math.pow(part(t, 3.6, 5.95), 1.3);
    this.bloom = part(t, 3.9, 5.4); s.uBloomed.value = t < 6 ? Math.pow(clamp((t - 3.4) / 2.2), 1.5) * 30 : 99;
    // Earth and dew thrown up. They fall back in slow motion.
    const {crumbs, swarm} = this, b = t - 3.12; crumbs.mesh.visible = b > 0 && b < 1.5;
    if (crumbs.mesh.visible) { crumbs.mesh.material.uniforms.uFade.value = 1 - part(b, .9, 1.45); crumbs.mesh.material.uniforms.uLight.value.copy(s.uKeyColor.value).multiplyScalar(.7).add(s.uAmbient.value); this.toss.forEach((q, i) => { const k = Math.max(0, b - q.late) * .8, r = q.out * k * (1 - k * .22), high = Math.max(this.hill(0, 0) + .01, .03 + q.up * k - 2.9 * k * k); crumbs.spot.setXYZW(i, Math.cos(q.a) * r, high, Math.sin(q.a) * r, q.size * (k > 0 ? 1 : 0)); crumbs.turn.setXYZW(i, 0, 0, 0, q.dew ? 1 : 0); }); crumbs.spot.needsUpdate = crumbs.turn.needsUpdate = true; }

    // ---- the swing drops from its branch and settles
    const drop = clamp((t - 7.0) / .75), swing = tree.landscape.swing; swing.visible = t > 7; swing.scale.setScalar(Math.max(.001, drop < .6 ? (drop / .6) ** 2 : 1 - Math.sin((drop - .6) / .4 * Math.PI) * .1));
    if (t > BURST - .1 && this.gust) { this.gust(); this.gust = null; }
    if (t > 7.45 && this.name) { this.name(); this.name = null; this.named = true; }
    this.leaves(t);
    if (t >= LENGTH) this.finish();
  }

  // Thrown out of the crown, caught by the wind, and carried to the letters.
  leaves(t) {
    const {swarm, tree} = this, k = t - BURST - .1; swarm.mesh.visible = k > 0 && t < LENGTH; if (!swarm.mesh.visible) return;
    const {camera} = tree, letters = tree.title?.letters || [], s = tree.shared, m = this.v; swarm.mesh.material.uniforms.uLight.value.copy(s.uKeyColor.value).multiplyScalar(.95).add(s.uAmbient.value);
    this.fly.forEach((q, i) => {
      const a = Math.max(0, k - q.late * .22), gone = 1 - Math.exp(-a * 2.6), drift = a * 1.1, home = part(k, .5 + q.late * .28, 1.22 + q.late * .4);
      let x = q.from[0] + q.dir[0] * q.speed * gone * .75 + Math.sin(a * 3 + q.swirl * 4) * .5, y = q.from[1] + q.dir[1] * q.speed * gone * .55 - a * a * .7 + Math.sin(a * 4 + i) * .2, z = q.from[2] + q.dir[2] * q.speed * gone * .75 + drift;
      let size = q.size * Math.min(1, a * 7);
      const letter = letters[Math.floor(q.letter * letters.length)], box = letter?.uniforms.uBox.value;
      if (box && home > 0) {
        // Where that letter hangs in the scene right now.
        const deep = Math.hypot(camera.position.x, camera.position.z) + 4; m.set(mix(box.x, box.z, .22 + q.px * .56), mix(box.y, box.w, .25 + q.py * .5), .5).unproject(camera).sub(camera.position).normalize(); const f = deep / Math.max(.2, m.dot(camera.getWorldDirection(this.o))); m.multiplyScalar(f).add(camera.position);
        const arc = Math.sin(home * Math.PI) * 1.6; x = mix(x, m.x, home) + arc * q.swirl; y = mix(y, m.y, home) + arc * .7; z = mix(z, m.z, home); size *= 1 - part(home, .86, 1) + .0; size *= mix(1, 1.25, home);
      }
      swarm.spot.setXYZW(i, x, y, z, size); swarm.turn.setXYZW(i, q.spin * a + i, q.flip * a * (1 - home * .5), (q.late - .5) * .3, q.kind);
    });
    swarm.spot.needsUpdate = swarm.turn.needsUpdate = true;
  }

  /** Where the camera is, on its way to `end`: {turn, distance, height, look}. */
  camera(end) {
    const t = this.at, last = PATH[PATH.length - 1], keys = PATH, home = part(t, BURST - .05, 8.1), k = 1 - Math.pow(1 - home, 1.35), get = i => along(keys, Math.min(t, last[0]), i);
    const seed = this.u.uSeed.value, follow = 1 - part(t, .75, 1.2), wide = this.tree.width / this.tree.height < .9 ? 1.32 : 1;
    let turn = mix(get(1), TAU, k), distance = Math.exp(mix(Math.log(get(2) * wide), Math.log(end.distance), k)), height = mix(get(3), end.height, k), look = mix(mix(get(4), seed.y, follow * .8), end.look, k);
    // A little weight in the hand that holds it.
    const shake = Math.exp(-(((t - 3.2) / .14) ** 2)) * .03; height += Math.sin(t * 60) * shake;
    if (t > 3.28) height = Math.max(height, this.hill(Math.sin(turn) * distance, Math.cos(turn) * distance) + mix(.3, .55, part(t, 3.28, 3.8)));
    return {turn, distance, height, look, frame: part(t, BURST, 8)};
  }

  finish() {
    const {tree} = this, s = tree.shared; s.uGrow.value = 1.2; s.uTreeScale.value = 1; s.uBloomed.value = 99; s.uCut.value = 1e4;
    for (const mesh of this.hidden) mesh.visible = true; tree.landscape.swing.visible = true; tree.landscape.swing.scale.setScalar(1);
    this.seedling.remove(); for (const mesh of this.parts) tree.scene.remove(mesh);
    tree.opening = null; this.name?.(); this.done?.();
  }
}
