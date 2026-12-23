// The projects as paper lanterns hung in a ring under the tree, lighting it from below.
// This file is the 3D part; LanternWeb.js decides which lantern faces the camera.
import {BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshLambertMaterial, PointLight, ShaderMaterial, Vector3} from './vendor/three.min.js';
import {STOPS} from './seasons.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const RING = 3.7, PIVOT = 4.2, HANG = 1.62;    // metres: ring radius, branch height, lantern height
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
//              half width, half height, how round the sides are
const SHAPES = {round: [.38, .34, 1], tall: [.28, .43, .3], drum: [.36, .31, .14]};
const width = ([w, , round], y) => w * (round === 1 ? Math.sqrt(1 - (y * .9) ** 2) : 1 - round * Math.abs(y) ** 3);

function paper({color, mark}) {
  const canvas = document.createElement('canvas'), W = canvas.width = 1152, H = canvas.height = 384, c = canvas.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(120,30,6,.62)'); g.addColorStop(.2, 'rgba(255,190,90,.1)'); g.addColorStop(.55, 'rgba(255,246,205,.82)'); g.addColorStop(.82, 'rgba(255,196,100,.14)'); g.addColorStop(1, 'rgba(120,30,6,.55)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Long fibres, then the bamboo ribs.
  c.globalAlpha = .1; c.strokeStyle = '#8a3b10';
  for (let i = 0; i < 240; i++) { const x = i * 397 % W, y = i * 211 % H; c.lineWidth = .6 + i % 3 * .5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 22, y + i % 11 - 5, x + 30 + i % 37, y + i % 17 - 8); c.stroke(); }
  c.globalAlpha = 1;
  for (let y = 24; y < H; y += 34) { c.fillStyle = 'rgba(120,46,10,.42)'; c.fillRect(0, y, W, 3.2); c.fillStyle = 'rgba(255,250,220,.3)'; c.fillRect(0, y + 3.2, W, 2); }
  const drawing = new Path2D(mark);
  for (const at of [1 / 6, .5, 5 / 6]) {
    c.save(); c.translate(at * W, H * .52); c.scale(8.2, 9.2); c.translate(-12, -12);
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#4d1804'; c.lineWidth = 1.9; c.stroke(drawing);
    c.restore();
  }
  return canvas;
}

function body(shape) {
  const rows = 20, sides = 36, position = [], uv = [], index = [];
  for (let r = 0; r <= rows; r++) for (let s = 0; s <= sides; s++) {
    const y = r / rows * 2 - 1, a = (s / sides - .5) * TAU, w = width(shape, y) * (1 + Math.cos(r * Math.PI) * .012);
    position.push(Math.sin(a) * w, y * shape[1], Math.cos(a) * w);
    uv.push(s / sides, r / rows);
    if (r && s) { const b = r * (sides + 1) + s, d = b - sides - 1; index.push(d - 1, d, b - 1, b - 1, d, b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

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
    const wood = keep(new MeshLambertMaterial({color: '#4b2613'})), silk = keep(new MeshLambertMaterial({color: '#c8341f', emissive: '#4a0c04'})), rope = keep(new MeshLambertMaterial({color: '#6b4a2c'}));

    this.lanterns = web.projects.map((project, i) => {
      const shape = SHAPES[project.shape] || SHAPES.round, turn = this.base + i / n * TAU, pivot = new Group(), lamp = new Group();
      const uniforms = {uMap: {value: keep(new CanvasTexture(paper(project)))}, uGlow: {value: 0}};
      uniforms.uMap.value.anisotropy = 4;
      const skin = new Mesh(keep(body(shape)), keep(new ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 vUv; varying vec3 vNormal, vEye;
          void main() { vUv = uv; vNormal = normalMatrix * normal; vec4 v = modelViewMatrix * vec4(position, 1.); vEye = -v.xyz; gl_Position = projectionMatrix * v; }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uGlow; varying vec2 vUv; varying vec3 vNormal, vEye;
          void main() {
            vec3 paper = pow(texture2D(uMap, vUv).rgb, vec3(2.2));
            float facing = clamp(dot(normalize(vNormal), normalize(vEye)), 0., 1.);
            // The flame sits inside, so the middle is brightest and the edges fall away.
            vec3 col = paper * mix(.12, mix(.42, 1.12, pow(facing, 1.3)), uGlow);
            col += paper * vec3(1., .66, .3) * pow(facing, 5.) * .32 * uGlow;
            gl_FragColor = vec4(col, 1.);
            #include <colorspace_fragment>
          }`
      })));
      lamp.add(skin);
      const cap = width(shape, 1) * .92 + .03;
      for (const side of [1, -1]) {
        const rim = new Mesh(keep(new CylinderGeometry(cap * (side > 0 ? .82 : 1), cap * (side > 0 ? 1 : .82), .07, 20)), wood);
        rim.position.y = side * (shape[1] + .02);
        lamp.add(rim);
      }
      const knot = new Mesh(keep(new CylinderGeometry(.028, .028, .07, 8)), silk), tail = new Mesh(keep(new CylinderGeometry(.016, .05, .26, 9)), silk);
      knot.position.y = -shape[1] - .1; tail.position.y = -shape[1] - .26;
      lamp.add(knot, tail);
      const hang = HANG + Math.sin(i * 2.4) * .07, drop = PIVOT - hang;
      const cord = new Mesh(keep(new CylinderGeometry(.009, .009, drop - shape[1], 5)), rope);
      cord.position.y = -(drop - shape[1]) / 2;
      lamp.position.y = -drop;
      pivot.add(cord, lamp);
      pivot.position.set(Math.sin(turn) * RING, PIVOT, Math.cos(turn) * RING);
      pivot.rotation.order = 'YXZ';
      this.group.add(pivot);
      return {pivot, lamp, uniforms, shape, turn, project, glow: 0, size: 1, sway: 0, speed: 0, screen: {}};
    });
    this.buildGarland(n, keep, rope);
    this.light = new PointLight('#ffa04a', 0, 11, 1.7);
    this.group.add(this.light);
    this.group.visible = false;
    tree.scene.add(this.group);
  }

  // Fairy lights swagged from cord to cord, and the halo round every flame.
  buildGarland(n, keep, rope) {
    const points = [], bulbs = [], steps = 14;
    for (let i = 0; i < n; i++) for (let s = 0; s < steps; s++) {
      const t = s / steps, a = this.base + (i + t) / n * TAU, sag = 4 * t * (1 - t) * (.14 + 1.4 / n);
      const p = [Math.sin(a) * RING, 2.5 - sag, Math.cos(a) * RING];
      points.push(p);
      if (s % 2) bulbs.push([p[0], p[1] - .035, p[2]]);
    }
    const position = [], index = [];
    points.forEach(([x, y, z], i) => {
      for (const [r, h] of [[.008, 0], [-.004, .007], [-.004, -.007]]) { const k = 1 + r / RING; position.push(x * k, y + h, z * k); }
      const a = i * 3, b = (i + 1) % points.length * 3;
      for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; index.push(a + k, a + m, b + k, b + k, a + m, b + m); }
    });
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
      l.size += ((chosen ? 1.28 : web.hover === i ? 1.1 : .94) * this.crowd - l.size) * k;
      // A pendulum, nudged by the camera's turn and by the wind.
      l.speed += (-l.sway * (15 + i % 3 * 2) - l.speed * 1.5 + push * .2) * Math.min(delta, .04);
      l.sway = clamp(l.sway + l.speed * Math.min(delta, .04), -.5, .5);
      l.pivot.rotation.set(Math.sin(time * .9 + i * 1.7) * .028 * wind, l.turn, l.sway + Math.sin(time * 1.15 + i * 2.3) * .035 * wind);
      l.pivot.position.y = PIVOT + (1 - o) * 1.7;
      l.lamp.scale.setScalar(l.size * (.4 + .6 * o));
      l.uniforms.uGlow.value = l.glow * flicker;
      l.pivot.updateMatrixWorld(true);
      const p = this.point.setFromMatrixPosition(l.lamp.matrixWorld);
      this.spots.set([p.x, p.y, p.z, (chosen ? 1.75 : 1.15) * l.size], i * 4);
      this.power.setX(i, l.glow * flicker * (chosen ? .62 : .42));
      l.open = o;
      total += l.glow;
      if (chosen) lamp.set(p.x, p.y, p.z, l.glow * .9);
    });
    for (let i = 0; i < this.bulbs; i++) this.power.setX(n + i, clamp(this.show * 2.4 - 1.1 - (i * .37 % 1) * .3) * (.62 + .3 * wind * Math.sin(time * 1.7 + i * 1.9)));
    this.spots.needsUpdate = this.power.needsUpdate = true;
    this.string.scale.y = 1;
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
      Object.assign(l.screen, {x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height, front, unit: reach / far * l.size, half: l.shape[1], wide: l.shape[0], open: l.open || 0});
    }
    return this.lanterns;
  }
}
