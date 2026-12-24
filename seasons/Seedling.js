// The seed and young plant that open the page. They hand over to the real tree once it has a stem.
import {BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial,
  ShaderMaterial, SphereGeometry} from './vendor/three.min.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = t => t * t * (3 - 2 * t);
const GLOWS = 26;   // the seed's own light, the ring it leaves in the grass, and a trail of sparks

const LEAVES = [
  // height on the stem, direction, size, when it opens (0 … 1 of the second stage; -1 = the first pair)
  [1, .25, .3, -1], [1, 3.4, .28, -1], [.6, 1.7, .34, .05], [.62, 4.8, .32, .15], [.8, .9, .3, .3], [.82, 3.9, .3, .4], [.98, 2.4, .27, .55], [1, 5.5, .25, .65]
];

// A pointed blade, folded slightly along its middle and curling down at the tip.
function blade() {
  const rows = 9, position = [], index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, w = Math.sin(Math.pow(t, .72) * Math.PI) * .27, drop = -t * t * .3 + t * .16;
    position.push(t, drop + w * .32, -w, t, drop, 0, t, drop + w * .32, w);
    if (i) for (const k of [0, 1]) { const b = i * 3 + k, a = b - 3; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export class Seedling {
  constructor(scene, shared, keep) {
    this.group = new Group();
    this.scene = scene;
    const young = keep(new MeshLambertMaterial({color: '#8fd052', side: DoubleSide, emissive: '#23400f'}));
    const grown = keep(new MeshLambertMaterial({color: '#5fae3a', side: DoubleSide, emissive: '#17300b'}));
    const stemGeometry = keep(new BufferGeometry()), rings = 14, sides = 7;
    this.rings = rings; this.sides = sides;
    stemGeometry.setAttribute('position', new BufferAttribute(new Float32Array((rings + 1) * sides * 3), 3));
    const index = [];
    for (let r = 1; r <= rings; r++) for (let s = 0; s < sides; s++) {
      const a = (r - 1) * sides + s, b = (r - 1) * sides + (s + 1) % sides;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
    stemGeometry.setIndex(index);
    this.stem = new Mesh(stemGeometry, young);
    this.stem.frustumCulled = false;
    this.group.add(this.stem);
    const shape = keep(blade());
    this.leaves = LEAVES.map(([height, turn, size, opens]) => {
      const pivot = new Group(), leaf = new Mesh(shape, opens < 0 ? young : grown);
      pivot.rotation.y = turn;
      leaf.castShadow = true;
      pivot.add(leaf);
      this.group.add(pivot);
      return {pivot, leaf, height, size, opens};
    });
    this.stem.castShadow = true;

    const ball = keep(new SphereGeometry(1, 18, 14));
    this.seed = new Mesh(ball, keep(new MeshLambertMaterial({color: '#e9b25a', emissive: '#c77a14'})));
    this.seed.castShadow = true;
    this.dew = new Mesh(ball, keep(new MeshLambertMaterial({color: '#ffffff', emissive: '#8fc4ea', transparent: true, opacity: .85})));
    const g = keep(new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.spots = new InstancedBufferAttribute(new Float32Array(GLOWS * 4), 4);
    this.power = new InstancedBufferAttribute(new Float32Array(GLOWS * 2), 2);
    g.setAttribute('aSpot', this.spots); g.setAttribute('aPower', this.power);
    this.glow = new Mesh(g, keep(new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: DoubleSide,
      vertexShader: `attribute vec4 aSpot; attribute vec2 aPower; varying vec2 vAt; varying vec2 vPower;
        void main() {
          vAt = position.xy; vPower = aPower;
          // The second number lays a glow flat on the ground, as a ring.
          vec4 v = viewMatrix * vec4(aSpot.xyz + vec3(position.x, 0., position.y) * aSpot.w * aPower.y, 1.);
          v.xy += position.xy * aSpot.w * (1. - aPower.y);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec2 vAt; varying vec2 vPower;
        void main() {
          float d = length(vAt); if (d > 1.) discard;
          float a = mix(pow(1. - d, 2.2) * .85 + smoothstep(.2, .05, d) * .5, smoothstep(.5, .86, d) * smoothstep(1., .9, d) + pow(1. - d, 1.5) * .3, vPower.y) * vPower.x;
          gl_FragColor = vec4(mix(vec3(1., .66, .16), vec3(1., .95, .7), pow(1. - d, 3.) * (1. - vPower.y)), a);
          #include <colorspace_fragment>
        }`
    })));
    this.glow.frustumCulled = false; this.glow.renderOrder = 6;
    this.group.add(this.seed, this.dew, this.glow);
    scene.add(this.group);
  }

  /** Where the seed is as it drifts down, k from 0 to 1. */
  fall(k) {
    const left = 1 - k, y = .05 + 2.7 * Math.pow(left, 1.25);
    return [Math.sin(left * 7.5) * .62 * left + left * .3, y, Math.cos(left * 6.2) * .4 * left];
  }

  /** The seed's part: k falls, sink goes under, pulse is the light it leaves in the soil. */
  light(k, sink, pulse, shake, time) {
    const [x, y, z] = this.fall(k), seen = 1 - sink;
    this.seed.visible = sink < .99;
    this.seed.position.set(x, y - sink * .1, z);
    this.seed.scale.set(.034, .052, .034).multiplyScalar(1 - sink * .3);
    this.seed.rotation.set(Math.sin(time * 2.3) * .7 * (1 - k), time * 2.4, Math.cos(time * 1.9) * .8 * (1 - k));
    this.spots.setXYZW(0, x, y - sink * .06, z, .5 + Math.sin(time * 5) * .03); this.power.setXY(0, .95 * seen, 0);
    for (let i = 0; i < 2; i++) { const t = clamp(pulse * 1.5 - i * .5); this.spots.setXYZW(1 + i, 0, .07, 0, .12 + soft(t) * (1.1 + i * .35)); this.power.setXY(1 + i, Math.sin(t * Math.PI) * (1 - t * .6) * (i ? .4 : .75), 1); }
    // Sparks shed on the way down hang a moment and fade; when it lands they leap up instead.
    for (let i = 3; i < GLOWS; i++) {
      const n = i - 3, born = n / (GLOWS - 3), age = k - born;
      if (pulse > 0) {
        const a = n * 2.4, t = clamp(pulse * 1.25 - (n % 5) * .05), d = .1 + t * (.25 + (n * .37 % 1) * .7);
        this.spots.setXYZW(i, Math.cos(a) * d, .05 + Math.sin(Math.min(1, t * 1.1) * Math.PI * .8) * (.3 + (n * .61 % 1) * .6), Math.sin(a) * d, .035);
        this.power.setXY(i, Math.sin(t * Math.PI) * 1.1, 0);
      } else {
        const [sx, sy, sz] = this.fall(clamp(born));
        this.spots.setXYZW(i, sx + Math.sin(n * 5) * .05, sy + Math.max(0, age) * .12, sz + Math.cos(n * 3) * .05, .028 + (n % 3) * .012);
        this.power.setXY(i, age > 0 ? Math.max(0, 1 - age * 3.4) : 0, 0);
      }
    }
    this.spots.needsUpdate = this.power.needsUpdate = true;
    this.glow.visible = sink < 1 || pulse < 1;
    this.shake = shake;
  }

  // The stem straightens out of a hook as it pushes up.
  point(t, height, hook, sway) {
    const bend = hook * Math.max(0, t - .45) * 1.8;
    return [Math.sin(bend * 2.6) * height * .3 + sway * t * t, height * (t - bend * bend * .42), .02 * Math.sin(t * 5)];
  }

  update(sprout, rise, handover, time) {
    const height = sprout * .42 + rise * .75, hook = 1 - Math.min(1, sprout * 1.25);
    const shiver = this.shake > 0 && this.shake < 1 ? Math.sin(this.shake * 30) * .09 * (1 - this.shake) : 0, sway = Math.sin(time * 1.7) * .025 * (sprout + rise) + shiver;
    const p = this.stem.geometry.attributes.position, girth = (.014 + .016 * rise) * Math.min(1, sprout * 4) * (1 - handover * .6);
    for (let r = 0; r <= this.rings; r++) {
      const t = r / this.rings, [x, y, z] = this.point(t, height, hook, sway);
      for (let s = 0; s < this.sides; s++) {
        const a = s / this.sides * Math.PI * 2, w = girth * (1.35 - t * .6);
        p.setXYZ(r * this.sides + s, x + Math.cos(a) * w, y + .02, z + Math.sin(a) * w);
      }
    }
    p.needsUpdate = true;
    this.stem.geometry.computeVertexNormals();
    for (const l of this.leaves) {
      const raw = l.opens < 0 ? (sprout - .45) / .55 : (rise - l.opens) / .35, t = Math.min(1, Math.max(0, raw)), open = t * t * (3 - 2 * t);
      const [x, y, z] = this.point(l.height * (l.opens < 0 ? 1 - rise * .62 : 1), height, hook, sway);
      l.pivot.position.set(x, y + .02, z);
      l.pivot.visible = open > .01;
      // Leaves start folded upright and ease down into the light.
      l.leaf.rotation.z = 1.45 - open * 1.12 + Math.sin(time * 2.1 + l.height * 9) * .04;
      l.leaf.scale.setScalar(l.size * (.25 + .75 * open) * (1 + rise * .35) * (1 - handover) + .0001);
    }
    // A drop of dew sits on the first leaf until the plant shakes itself awake.
    const drop = clamp((this.shake - .12) / .88), [tx, ty, tz] = this.point(1, height, hook, sway), first = this.leaves[0], reach = first.size * .55;
    const size = soft(clamp((sprout - .72) / .25));
    this.dew.visible = size > .01 && drop < .98 && rise < .5;
    this.dew.position.set(tx + Math.cos(.25) * reach + drop * .42, ty + .075 + drop * .42 - drop * drop * 1.05, tz - Math.sin(.25) * reach + drop * .12);
    this.dew.scale.setScalar(.021 * size * (1 - drop * .3));
    this.group.visible = handover < .99;
  }

  remove() { this.scene.remove(this.group); }
}
