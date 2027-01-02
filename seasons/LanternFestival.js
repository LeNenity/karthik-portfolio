// The projects as paper lanterns hung in a ring under the tree, lighting it from below.
// This file is the 3D part; LanternWeb.js decides which lantern faces the camera.
import {BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshLambertMaterial, PointLight, ShaderMaterial, Vector3} from './vendor/three.min.js';
import {buildLantern} from './Lantern.js';
import {STOPS} from './seasons.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const RING = 3.7, PIVOT = 4.2, HANG = 1.66;    // metres: ring radius, branch height, lantern height
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
export class LanternFestival {
  constructor(tree, web) {
    this.tree = tree;
    this.web = web;
    this.stop = STOPS.findIndex(stop => stop.id === 'projects');
    this.base = STOPS[this.stop].azimuth * RAD;
    this.group = new Group();
    this.near = this.show = 0;
    this.point = new Vector3();
    const keep = thing => tree.keep(thing), n = web.projects.length;
    this.crowd = clamp(Math.pow(8 / n, .5), .7, 1);
    const rope = keep(new MeshLambertMaterial({color: '#6b4a2c'})), parts = {};

    this.lanterns = web.projects.map((project, i) => {
      const turn = this.base + i / n * TAU, pivot = new Group(), drop = PIVOT - HANG - Math.sin(i * 2.4) * .07;
      const {lamp, line, tail, uniforms, shape, rope: reach} = buildLantern(project, drop, keep, tree.shared, parts);
      lamp.position.y = -drop;
      pivot.add(line, lamp);
      pivot.position.set(Math.sin(turn) * RING, PIVOT, Math.cos(turn) * RING);
      pivot.rotation.order = 'YXZ';
      this.group.add(pivot);
      return {pivot, lamp, line, drop, reach, tail, uniforms, shape, turn, project, hot: 0, glow: 0, size: 1, sway: 0, speed: 0, screen: {}};
    });
    this.buildLights(n, keep, rope);
    this.light = new PointLight('#ffa04a', 0, 11, 1.7);
    this.group.add(this.light);
    this.group.visible = false;
    tree.scene.add(this.group);
  }

  // Fairy lights draped loosely among the lowest branches, clear of the lanterns, and the halo round every flame.
  buildLights(n, keep, rope) {
    const bulbs = [], position = [], index = [], steps = 18;
    // Each string: where it starts and ends round the tree (in turns), how far out and how high its ends are, and how deep it hangs.
    for (const [from, to, r0, r1, y0, y1, deep] of [
      [-.02, .15, 2.5, 2.95, 3.12, 3.24, .58], [.13, .34, 2.75, 2.35, 3.2, 3.1, .72], [.31, .47, 2.5, 2.9, 3.16, 3.2, .52],
      [.45, .66, 2.8, 2.4, 3.2, 3.1, .7], [.63, .8, 2.55, 2.9, 3.12, 3.22, .55], [.78, 1, 2.8, 2.4, 3.22, 3.14, .76]
    ]) {
      const base = position.length / 3;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps, a = this.base + (from + (to - from) * t) * TAU, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t - 4 * t * (1 - t) * deep;
        for (const [out, up] of [[.007, 0], [-.0035, .006], [-.0035, -.006]]) position.push(Math.sin(a) * (r + out), y + up, Math.cos(a) * (r + out));
        if (s % 2) bulbs.push([Math.sin(a) * r, y - .035, Math.cos(a) * r]);
        if (s) for (let k = 0, c = base + s * 3, d = c - 3; k < 3; k++) { const m = (k + 1) % 3; index.push(d + k, d + m, c + k, c + k, d + m, c + m); }
      }
    }
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setIndex(index); g.computeVertexNormals();
    rope.side = DoubleSide;
    this.string = new Mesh(g, rope);
    this.group.add(this.string);

    const total = n + bulbs.length, h = keep(new InstancedBufferGeometry());
    h.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    h.setIndex([0, 1, 2, 0, 2, 3]);
    this.spots = new InstancedBufferAttribute(new Float32Array(total * 4), 4);
    this.power = new InstancedBufferAttribute(new Float32Array(total), 1);
    bulbs.forEach((p, i) => this.spots.set([...p, .15], (n + i) * 4));
    h.setAttribute('aSpot', this.spots); h.setAttribute('aPower', this.power);
    h.instanceCount = total;
    this.bulbs = bulbs.length;
    const halo = new Mesh(h, keep(new ShaderMaterial({
      transparent: true, depthWrite: false, blending: 2,
      vertexShader: `attribute vec4 aSpot; attribute float aPower; varying vec2 vAt; varying float vPower, vSmall;
        void main() { vAt = position.xy; vPower = aPower; vSmall = step(aSpot.w, .3); vec4 v = viewMatrix * vec4(aSpot.xyz, 1.); v.xy += position.xy * aSpot.w; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vAt; varying float vPower, vSmall;
        void main() {
          float d = length(vAt); if (d > 1.) discard;
          float soft = pow(1. - d, 2.4) * .5, core = smoothstep(.24, .12, d) * vSmall;
          gl_FragColor = vec4(mix(vec3(1., .5, .16), vec3(1., .86, .55), core) * (soft + core) * vPower, 1.);
        }`
    })));
    halo.frustumCulled = false;
    halo.renderOrder = 3;
    this.group.add(halo);
  }

  /** How much the camera has walked round the tree, in radians. */
  get orbit() { return this.near ? (this.web.turn - Math.round(this.web.turn / TAU) * TAU) * ease(this.near) : 0; }

  /** Pixels to raise the view by, on phones. */
  get lift() { return (this.web.shift || 0) * ease(this.near); }

  update(delta) {
    const {tree, web, lanterns} = this, away = Math.abs(tree.position - this.stop), still = tree.still;
    this.near = clamp(1 - (away - .07) / .55);
    const want = clamp((this.near - .3) / .45);
    this.show = still ? want : this.show + clamp(want - this.show, -delta * 1.5, delta * .62);
    this.group.visible = this.show > .001;
    const speed = web.step(delta, this.near);
    const lamp = tree.shared.uLamp.value;
    if (!this.group.visible) { lamp.w = this.light.intensity = 0; return; }
    const time = tree.time, n = lanterns.length, wind = still ? 0 : 1;
    const push = delta ? clamp((speed - (this.speed || 0)) / delta, -14, 14) : 0;
    this.speed = speed;
    let total = 0;
    lanterns.forEach((l, i) => {
      // They light one after another, starting with the one in front and running both ways round.
      const place = Math.min(i, n - i) / (n / 2), o = ease(clamp(this.show * 1.75 - place * .75));
      const chosen = i === web.index, level = web.level(i), flicker = 1 + wind * (Math.sin(time * 7 + i * 2) * .025 + Math.sin(time * 11.3 + i) * .02);
      const k = still ? 1 : 1 - Math.exp(-delta * 5);
      l.glow += (level * o - l.glow) * k;
      l.size += ((chosen ? 1.42 : web.hover === i ? 1.05 : .8) * this.crowd - l.size) * k;
      // A pendulum, nudged by the camera's turn and by the wind.
      l.speed += (-l.sway * (15 + i % 3 * 2) - l.speed * 1.5 + push * .2) * Math.min(delta, .04);
      l.sway = clamp(l.sway + l.speed * Math.min(delta, .04), -.5, .5);
      l.pivot.rotation.set(Math.sin(time * .9 + i * 1.7) * .012 * wind, l.turn, l.sway + Math.sin(time * 1.15 + i * 2.3) * .014 * wind);
      l.pivot.position.y = PIVOT + (1 - o) * 1.7;
      const scale = l.size * (.4 + .6 * o);
      l.lamp.scale.setScalar(scale);
      // The cord always ends at the brass ring, however large the lantern is.
      l.line.scale.y = (l.drop - (l.shape.h + .216) * scale) / l.reach;
      // The silk trails behind the swing, and the flame leans with it.
      l.tail.rotation.set(Math.sin(time * 1.3 + i) * .07 * wind, 0, -l.sway * 1.1 + clamp(-l.speed * .16, -.5, .5) + Math.sin(time * 1.6 + i * 2) * .06 * wind);
      l.hot += ((this.web.leaving === i ? 1 : 0) - l.hot) * k;
      // The one that has just arrived glows up softly as it settles.
      const swell = chosen && !still ? Math.sin(web.reveal * Math.PI) : 0;
      l.uniforms.uGlow.value = Math.min(1, l.glow * flicker + l.hot * .3 + swell * .16);
      l.uniforms.uHot.value = l.hot;
      l.uniforms.uFlame.value.set(Math.sin(time * 5.1 + i) * .012 * wind - l.sway * .12, -l.shape.h * .24 + (flicker - 1) * .5, Math.cos(time * 4.3 + i * 3) * .01 * wind);
      l.pivot.updateMatrixWorld(true);
      const p = this.point.setFromMatrixPosition(l.lamp.matrixWorld);
      this.spots.set([p.x, p.y, p.z, (chosen ? 1.75 : 1.15) * l.size], i * 4);
      this.power.setX(i, l.glow * flicker * (chosen ? .62 + swell * .3 : .3));
      l.open = o;
      total += l.glow;
      if (chosen) lamp.set(p.x, p.y, p.z, l.glow * .9);
    });
    for (let i = 0; i < this.bulbs; i++) this.power.setX(n + i, clamp(this.show * 2.4 - 1.1 - (i * .37 % 1) * .3) * (.62 + .3 * wind * Math.sin(time * 1.7 + i * 1.9)));
    this.spots.needsUpdate = this.power.needsUpdate = true;
    this.string.position.y = (1 - ease(clamp(this.show * 1.6))) * 1.6;
    this.light.position.set(lamp.x * 1.1, lamp.y - .1, lamp.z * 1.1);
    this.light.intensity = 8.5 * lamp.w;
    tree.shared.uRing.value = total / n;
  }

  /** Where each lantern is on the screen, in pixels, for its name and its strings. */
  locate() {
    const {camera, width, height} = this.tree, eye = camera.position, reach = height / 2 / Math.tan(camera.fov * RAD / 2);
    for (const l of this.lanterns) {
      const p = this.point.setFromMatrixPosition(l.lamp.matrixWorld), far = p.distanceTo(eye);
      const front = (p.x * eye.x + p.z * eye.z) / (Math.hypot(p.x, p.z) * Math.hypot(eye.x, eye.z));
      p.project(camera);
      Object.assign(l.screen, {x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height, front, unit: reach / far * l.size, half: l.shape.h, wide: l.shape.w, open: l.open || 0});
    }
    return this.lanterns;
  }
}
