// Everything beyond the hilltop: distant ridges and woods, clouds, birds, the path and the swing.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, ShaderMaterial, Vector3
} from './vendor/three.min.js';

const TAU = Math.PI * 2;

/* The path winds from the opening view up to the trunk. Same formula in JS and GLSL. */
export const pathMask = (x, z) => {
  if (z < .7) return 0;
  const bend = Math.sin(z * .34 + .3) * 1.25 * Math.min(1, z / 7);
  const edge = Math.abs(x - bend) / (.3 + z * .017);
  return Math.max(0, Math.min(1, (1.35 - edge) / .7)) * Math.min(1, (z - .7) / .8);
};
export const PATH_GLSL = `
  float pathMask(vec2 p) {
    float bend = sin(p.y * .34 + .3) * 1.25 * min(1., p.y / 7.);
    float edge = abs(p.x - bend) / (.3 + p.y * .017);
    return clamp((1.35 - edge) / .7, 0., 1.) * clamp((p.y - .7) / .8, 0., 1.);
  }`;

const RIDGES = [
  {radius: 56, base: 1.1, rise: 2.1, haze: .2, seed: 1},
  {radius: 72, base: 3.4, rise: 3.2, haze: .32, seed: 5},
  {radius: 92, base: 6.2, rise: 6.2, haze: .56, seed: 9}
];
const ridgeHeight = (ridge, a) => ridge.base + ridge.rise * (.5 * Math.sin(a * 3 + ridge.seed) + .3 * Math.sin(a * 7 + ridge.seed * 2.3)
  + .17 * Math.sin(a * 13 + ridge.seed * 4.1) + .06 * Math.sin(a * 31 + ridge.seed));

// Two broadleaf shapes, two conifers. Grey is light, alpha is shape.
function woodTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const c = canvas.getContext('2d');
  for (let k = 0; k < 2; k++) {
    c.fillStyle = '#4a4a4a'; c.fillRect(k * 128 + 59, 84, 10, 44);
    for (let i = 0; i < 70; i++) {
      const a = random() * TAU, d = Math.sqrt(random()), y = 54 + Math.sin(a) * d * 34, v = Math.round(225 - (y - 20) * 1.5 + random() * 26);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.beginPath(); c.arc(k * 128 + 64 + Math.cos(a) * d * (k ? 40 : 47), y, 8 + random() * 9, 0, TAU); c.fill();
    }
  }
  for (let k = 2; k < 4; k++) {
    const x = k * 128 + 64, wide = k === 2 ? 34 : 26;
    c.fillStyle = '#4a4a4a'; c.fillRect(x - 4, 108, 8, 20);
    for (let i = 7; i >= 0; i--) {
      const y = 6 + i * 13, w = 7 + wide * (i + 1) / 8;
      for (const [s, v] of [[-1, 205 - i * 7], [1, 120 - i * 3]]) {
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * w, y + 25 + random() * 5); c.lineTo(x, y + 20); c.fill();
      }
    }
  }
  return canvas;
}

function cloudTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const ox = k % 2 * 512, oy = (k >> 1) * 256;
    c.save(); c.beginPath(); c.rect(ox, oy, 512, 256); c.clip();
    const heaps = Array.from({length: 5 + k}, (_, i) => ({x: 110 + (i + .5) / (5 + k) * 292 + (random() - .5) * 40, h: 40 + random() * 82}));
    for (let i = 0; i < 210; i++) {
      const heap = heaps[i % heaps.length], t = random(), up = t * heap.h * (1 - .25 * random());
      const x = ox + heap.x + (random() - .5) * 120 * (1.15 - t * .75), y = oy + 196 - up, r = 17 + random() * 25 * (1.1 - t * .5);
      const v = Math.round(105 + Math.min(1, (up + r * .6) / 92) * 150);
      const g = c.createRadialGradient(x, y - r * .25, 0, x, y, r);
      g.addColorStop(0, `rgba(${v},${v},${v},.62)`); g.addColorStop(.6, `rgba(${v},${v},${v},.36)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // A soft, level base.
    c.globalCompositeOperation = 'destination-out';
    const base = c.createLinearGradient(0, oy + 180, 0, oy + 226);
    base.addColorStop(0, 'rgba(0,0,0,0)'); base.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = base; c.fillRect(ox, oy + 180, 512, 76);
    c.restore();
  }
  return canvas;
}

export class Landscape {
  constructor(scene, shared, sweep, random, keep, nodes) {
    this.scene = scene; this.shared = shared; this.sweep = sweep; this.keep = keep;
    this.uniforms = {
      ...shared, uRootA: {value: new Color()}, uRootB: {value: new Color()}, uTipA: {value: new Color()}, uTipB: {value: new Color()},
      uWoodA: {value: new Color()}, uWoodB: {value: new Color()}, uLeafA: {value: 1}, uLeafB: {value: 1}, uSnowA: {value: 0}, uSnowB: {value: 0}
    };
    this.buildRidges();
    this.buildWoods(random);
    this.buildClouds(random);
    this.buildBirds(random);
    this.buildSwing(nodes);
  }

  buildRidges() {
    for (const ridge of RIDGES) {
      const position = [], depth = [], index = [], steps = 260;
      for (let i = 0; i <= steps; i++) {
        const a = i / steps * TAU, h = ridgeHeight(ridge, a);
        for (const [drop, out] of [[0, 0], [1.6, -1.5], [22, -4]]) {
          position.push(Math.cos(a) * (ridge.radius + out), h - drop, Math.sin(a) * (ridge.radius + out));
          depth.push(drop);
        }
        if (i) for (const row of [0, 1]) { const b = i * 3 + row, p = b - 3; index.push(p, p + 1, b, b, p + 1, b + 1); }
      }
      const g = this.keep(new BufferGeometry());
      g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
      g.setAttribute('aDrop', new BufferAttribute(new Float32Array(depth), 1));
      g.setIndex(index);
      const mesh = new Mesh(g, this.keep(new ShaderMaterial({
        side: DoubleSide, uniforms: {...this.uniforms, uHaze: {value: ridge.haze}},
        vertexShader: `attribute float aDrop; varying float vDrop; varying vec3 vAt;
          void main() { vDrop = aDrop; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 uRootA, uRootB, uTipA, uTipB, uHorizon, uAmbient, uKeyColor; uniform float uHaze, uSnowA, uSnowB;
          varying float vDrop; varying vec3 vAt; ${this.sweep}
          void main() {
            float m = sweep(.8);
            float a = atan(vAt.z, vAt.x), field = sin(a * 47. + vDrop * .4) * sin(a * 19. + vDrop * .9) * .5 + .5;
            vec3 col = mix(mix(uTipA, uTipB, m), mix(uRootA, uRootB, m), clamp(vDrop * .22 + field * .3, 0., 1.));
            col *= uAmbient + mix(uKeyColor, vec3(dot(uKeyColor, vec3(.33))), .55) * .7;
            gl_FragColor = vec4(mix(col, uHorizon, min(1., uHaze + vDrop * .02)), 1.);
            #include <colorspace_fragment>
          }`
      })));
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  buildWoods(random) {
    const at = [], kind = [];
    RIDGES.forEach((ridge, r) => {
      // Woods grow in stands with open country between them.
      for (let i = 0; i < [150, 170, 0][r]; i++) {
        const stand = Math.floor(random() * 13) / 13 * TAU + r * .4, a = stand + (random() + random() - 1) * .24, out = random() * 1.6;
        const size = (1.1 + random() * 1.5) * (r ? 1.25 : 1);
        at.push(Math.cos(a) * (ridge.radius - out), ridgeHeight(ridge, a) - out * 1.05 - .15, Math.sin(a) * (ridge.radius - out), size);
        kind.push(random() < .55 ? Math.floor(random() * 2) : 2 + Math.floor(random() * 2), random(), ridge.haze - .06);
      }
    });
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute('aKind', new InstancedBufferAttribute(new Float32Array(kind), 3));
    const map = this.keep(new CanvasTexture(woodTexture(random)));
    const mesh = new Mesh(g, this.keep(new ShaderMaterial({
      side: DoubleSide, uniforms: {...this.uniforms, uMap: {value: map}},
      vertexShader: `attribute vec4 aAt; attribute vec3 aKind; uniform float uLeafA, uLeafB; varying vec2 vUv; varying vec3 vKind; varying float vTurn; ${this.sweep}
        void main() {
          vTurn = sweep(.55 + aKind.y * .35); vKind = aKind;
          float s = aAt.w * mix(1., .35 + .65 * mix(uLeafA, uLeafB, vTurn), step(aKind.x, 1.5));
          vec4 view = viewMatrix * vec4(aAt.xyz, 1.);
          view.xy += position.xy * s * vec2(1., 1.12);
          vUv = vec2((aKind.x + .5 + position.x * .98) * .25, position.y);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uWoodA, uWoodB, uHorizon, uAmbient, uKeyColor; uniform float uSnowA, uSnowB;
        varying vec2 vUv; varying vec3 vKind; varying float vTurn;
        void main() {
          vec4 t = texture2D(uMap, vUv); if (t.a < .5) discard;
          float fir = step(1.5, vKind.x), snow = mix(uSnowA, uSnowB, vTurn);
          vec3 col = mix(mix(uWoodA, uWoodB, vTurn), vec3(.028, .085, .05), fir) * mix(.75, 1.25, vKind.y);
          col = mix(col, vec3(.8, .86, .93), snow * smoothstep(.45, .8, t.r) * .85);
          col *= t.r * 1.25 * (uAmbient + uKeyColor * .7);
          gl_FragColor = vec4(mix(col, uHorizon, vKind.z), 1.);
          #include <colorspace_fragment>
        }`
    })));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  buildClouds(random) {
    const at = [], kind = [], count = 20;
    for (let i = 0; i < count; i++) {
      // Low banks near the horizon, clear sky higher up where the words are.
      const a = (i + random() * .7) / count * TAU, lift = .055 + Math.pow(random(), 1.6) * .15;
      at.push(Math.cos(a), lift, Math.sin(a), 13 + random() * 17);
      kind.push(i % 4, .45 + random() * .5);
    }
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -.5, 0, 1, -.5, 0, 1, .5, 0, -1, .5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute('aKind', new InstancedBufferAttribute(new Float32Array(kind), 2));
    const map = this.keep(new CanvasTexture(cloudTexture(random)));
    this.cloudUniforms = {...this.shared, uMap: {value: map}, uShade: {value: new Color()}};
    this.clouds = new Mesh(g, this.keep(new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false, uniforms: this.cloudUniforms,
      vertexShader: `attribute vec4 aAt; attribute vec2 aKind; uniform float uTime; varying vec2 vUv; varying float vSoft;
        void main() {
          float a = uTime * .0022, c = cos(a), s = sin(a);
          vec3 dir = vec3(aAt.x * c - aAt.z * s, aAt.y, aAt.x * s + aAt.z * c);
          vec4 view = viewMatrix * vec4(cameraPosition + dir * 112., 1.);
          view.xy += position.xy * aAt.w * vec2(1., 1.);
          vec2 q = position.xy * vec2(.496, .99) + .5;
          vUv = (vec2(mod(aKind.x, 2.), 1. - floor(aKind.x * .5)) + q) * .5;
          vSoft = aKind.y;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uHorizon, uShade; uniform float uNight; varying vec2 vUv; varying float vSoft;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          vec3 lit = mix(uHorizon, vec3(1.), .5 * (1. - uNight * .8));
          vec3 col = mix(mix(uShade, uHorizon, .35), lit, smoothstep(.42, .95, t.r));
          gl_FragColor = vec4(col, t.a * vSoft * mix(1., .5, uNight));
          #include <colorspace_fragment>
        }`
    })));
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 0;
    this.scene.add(this.clouds);
  }

  buildBirds(random) {
    const g = this.keep(new InstancedBufferGeometry());
    // Two wings, each bent once.
    g.setAttribute('position', new BufferAttribute(new Float32Array([
      0, 0, .16, 0, 0, -.2, .5, 0, .05, .5, 0, -.17, 1, 0, -.16, -.5, 0, .05, -.5, 0, -.17, -1, 0, -.16]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 0, 5, 1, 5, 6, 1, 5, 7, 6]);
    const at = new Float32Array(11 * 4).map(() => random());
    g.setAttribute('aRandom', new InstancedBufferAttribute(at, 4));
    this.birds = new Mesh(g, this.keep(new ShaderMaterial({
      side: DoubleSide, uniforms: {...this.shared, uShow: {value: 1}},
      vertexShader: `attribute vec4 aRandom; uniform float uTime, uShow;
        void main() {
          float flock = floor(aRandom.x * 2.), a = uTime * .028 + flock * 3.3 + 2.2 + (aRandom.y - .5) * .3;
          float r = 38. + flock * 7. + aRandom.z * 5.;
          vec3 at = vec3(cos(a) * r, 7.5 + flock * 1.6 + aRandom.w * 2.6 + sin(uTime * .3 + aRandom.y * 9.) * .4, sin(a) * r);
          // Flap in bursts, then glide.
          float beat = smoothstep(-.3, .5, sin(uTime * .55 + aRandom.y * 20.));
          float flap = sin(uTime * (7. + aRandom.z * 2.) + aRandom.x * 20.) * beat * .75 + .14;
          vec3 p = position * .5 * uShow;
          p.y += abs(position.x) * flap * .42 * uShow;
          vec3 ahead = vec3(-sin(a), 0., cos(a)), side = vec3(cos(a), 0., sin(a));
          gl_Position = projectionMatrix * viewMatrix * vec4(at + side * p.x + ahead * p.z + vec3(0., p.y, 0.), 1.);
        }`,
      fragmentShader: `uniform vec3 uHorizon; void main() { gl_FragColor = vec4(mix(vec3(.03, .04, .07), uHorizon, .22), 1.);
        #include <colorspace_fragment>
        }`
    })));
    this.birds.frustumCulled = false;
    this.scene.add(this.birds);
  }

  buildSwing(nodes) {
    // Hang it from a real limb, out to the left of the trunk as you arrive.
    const target = new Vector3(-2.35, 3.1, .75);
    const limb = nodes.filter(n => n.y > 2.6 && n.y < 3.9 && n.r > .035).reduce((best, n) => {
      const d = Math.hypot(n.x - target.x, (n.y - target.y) * .5, n.z - target.z);
      return d < best.d ? {n, d} : best;
    }, {n: nodes[0], d: 1e9}).n;
    const swing = this.swing = new Group(), drop = limb.y - .62;
    const wood = this.keep(new MeshLambertMaterial({color: '#9a6a3f'})), rope = this.keep(new MeshLambertMaterial({color: '#d2bd94'}));
    const plank = new Mesh(this.keep(new BoxGeometry(.72, .05, .25)), wood);
    plank.position.y = -drop;
    const cord = this.keep(new CylinderGeometry(.014, .014, drop, 5));
    for (const side of [-1, 1]) {
      const line = new Mesh(cord, rope);
      line.position.set(side * .3, -drop / 2, 0);
      line.castShadow = true;
      swing.add(line);
    }
    plank.castShadow = true;
    swing.add(plank);
    swing.position.set(limb.x, limb.y, limb.z);
    swing.rotation.y = .35;
    this.scene.add(swing);
  }

  season(a, b, t, night) {
    const u = this.uniforms;
    u.uRootA.value.set(a.grass.root); u.uRootB.value.set(b.grass.root);
    u.uTipA.value.set(a.grass.tip); u.uTipB.value.set(b.grass.tip);
    u.uWoodA.value.set(a.canopy[1]); u.uWoodB.value.set(b.canopy[1]);
    u.uLeafA.value = a.density; u.uLeafB.value = b.density;
    u.uSnowA.value = a.snow; u.uSnowB.value = b.snow;
    this.birds.material.uniforms.uShow.value = (1 - (a.snow + (b.snow - a.snow) * t)) * (1 - night);
    this.birds.visible = this.birds.material.uniforms.uShow.value > .02;
  }

  update(time, wind) {
    this.swing.rotation.x = (Math.sin(time * 1.25) * .13 + Math.sin(time * .43) * .05) * wind;
    this.swing.rotation.z = Math.sin(time * .8 + 1) * .018 * wind;
  }
}
