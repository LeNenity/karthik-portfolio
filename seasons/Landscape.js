// The path up to the tree, the swing that hangs from it, and the painted clouds.
import {
  BoxGeometry, BufferAttribute, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, MeshLambertMaterial, ShaderMaterial, Vector3
} from './vendor/three.min.js';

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

// [compass direction, height in degrees, half-width, shape]. Directions 152-208 are seen
// from the opening view, 207-263 from About. High clouds stay clear of the name.
const TAU = Math.PI * 2;
const CLOUDS = [
  [155, 7.5, 13, 0], [168, 3.6, 8, 2], [193, 4.4, 9, 1], [204, 8.2, 14, 3],
  [214, 17, 10, 1], [231, 12.5, 7, 2], [249, 18.5, 12, 0], [264, 9, 13, 3], [282, 12, 10, 1], [132, 9, 12, 2], [108, 12, 10, 0]
];

// Flat-bottomed cumulus in three tones: red holds the light, alpha the shape.
function cloudTexture() {
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const ox = k % 2 * 512, oy = (k >> 1) * 256, floor = oy + 214;
    const puffs = [], peak = .34 + random() * .32;
    for (let i = 0; i < 34; i++) {
      const u = (i + random() * .8) / 34, rise = Math.exp(-(((u - peak) / .23) ** 2)) + .42 * Math.exp(-(((u - peak - .34) / .13) ** 2));
      const r = 15 + rise * 25 + random() * 9;
      puffs.push([ox + 48 + u * 416, floor - r * .55 - random() * rise * 98, r]);
      if (i % 2) puffs.push([ox + 48 + u * 416, floor - r * .4, r * .95]);
    }
    c.save();
    c.beginPath(); c.rect(ox, oy, 512, 214); c.clip();
    for (const [tone, dx, dy, shrink] of [[70, 0, 0, 1], [150, -3, -7, .9], [215, -6, -14, .74], [255, -9, -20, .52]]) {
      c.fillStyle = `rgb(${tone},${tone},${tone})`;
      for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x + dx, y + dy, r * shrink, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  return canvas;
}

export class Landscape {
  constructor(scene, keep, nodes, shared) {
    this.scene = scene; this.keep = keep; this.shared = shared;
    this.buildSwing(nodes);
    this.buildClouds();
  }

  buildClouds() {
    const g = this.keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -.5, 0, 1, -.5, 0, 1, .5, 0, -1, .5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aCloud', new InstancedBufferAttribute(new Float32Array(CLOUDS.flatMap(([a, e, s, k]) => [a * Math.PI / 180, e * Math.PI / 180, s, k])), 4));
    const map = this.keep(new CanvasTexture(cloudTexture()));
    map.anisotropy = 4;
    this.cloudUniforms = {...this.shared, uMap: {value: map}, uCover: {value: 0}, uDeep: {value: new Color()}, uPale: {value: new Color()}};
    this.clouds = new Mesh(g, this.keep(new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false, uniforms: this.cloudUniforms,
      vertexShader: `attribute vec4 aCloud; uniform float uTime, uCover; varying vec2 vUv; varying float vRise;
        void main() {
          // Clouds drift a few degrees back and forth, so they never wander behind the words.
          float a = aCloud.x + sin(uTime * .018 + aCloud.w * 2.) * .045, e = aCloud.y - (1. - uCover) * .05;
          vec3 dir = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
          vec4 view = viewMatrix * vec4(cameraPosition + dir * 105., 1.);
          view.xy += position.xy * aCloud.z * (.9 + .1 * uCover);
          vec2 q = position.xy * vec2(.496, .99) + .5;
          vRise = q.y;
          vUv = (vec2(mod(aCloud.w, 2.), 1. - floor(aCloud.w * .5)) + q) * .5;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uDeep, uPale, uHorizon; uniform float uCover, uNight; varying vec2 vUv; varying float vRise;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float light = t.r / max(t.a, .3);
          vec3 shade = mix(mix(uDeep, vec3(.9, .94, 1.), .5), uHorizon, .22), lit = mix(vec3(1.), uHorizon, .1);
          shade = mix(shade, mix(uDeep, uPale, .5), uNight);
          lit = mix(lit, mix(uPale, vec3(.62, .7, .92), .55), uNight);
          vec3 col = mix(shade, lit, smoothstep(.2, 1., light));
          gl_FragColor = vec4(col, t.a * uCover * mix(1., .9, uNight));
          #include <colorspace_fragment>
        }`
    })));
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);
  }

  sky(cover, deep, pale) {
    this.cloudUniforms.uCover.value = cover;
    this.cloudUniforms.uDeep.value.copy(deep);
    this.cloudUniforms.uPale.value.copy(pale);
    this.clouds.visible = cover > .01;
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

  update(time, wind) {
    this.swing.rotation.x = (Math.sin(time * 1.25) * .13 + Math.sin(time * .43) * .05) * wind;
    this.swing.rotation.z = Math.sin(time * .8 + 1) * .018 * wind;
  }
}
