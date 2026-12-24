// A small flock for each season. They cross the sky behind the tree together, a few come down to sit in the
// crown for a while, and all of them make room for the pointer.
import {BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3} from './vendor/three.min.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
//        back, wing tips, belly, size, how fast they beat, how many of the flock, flying in a V
const KIND = {
  summer: ['#22345c', '#14203c', '#f6e6d2', .8, 9, 1, 0],
  spring: ['#3f7fc4', '#274f86', '#f2a165', .72, 10, .8, 0],
  autumn: ['#6a5645', '#3a2d24', '#d9c7ae', 1.35, 4.6, .7, 1],
  winter: ['#8d8f9c', '#53566a', '#c8483c', .7, 10.5, .5, 0]
};

export class Birds {
  constructor(tree, random, count) {
    this.tree = tree; this.count = count; this.random = random;
    const keep = thing => tree.keep(thing), g = keep(new InstancedBufferGeometry()), p = [], bone = [], index = [];
    // position: across, up, along (beak at +z). bone: 0 body, 1 wing from shoulder, 2 wing from wrist; and how far down it is.
    const point = (x, y, z, b, under) => { p.push(x, y, z); bone.push(b, under); return p.length / 3 - 1; }, tri = (...a) => index.push(...a);
    const beak = point(0, .02, .5, 0, .1), top = point(0, .1, .16, 0, 0), keel = point(0, -.1, .1, 0, 1), left = point(-.1, 0, .14, 0, .5), right = point(.1, 0, .14, 0, .5), rump = point(0, .02, -.3, 0, .2);
    tri(beak, top, left, beak, right, top, beak, left, keel, beak, keel, right, rump, left, top, rump, top, right, rump, keel, left, rump, right, keel);
    const t0 = point(-.13, .02, -.62, 0, .1), t1 = point(0, .02, -.5, 0, .1), t2 = point(.13, .02, -.62, 0, .1); tri(rump, t0, t1, rump, t1, t2);
    for (const s of [-1, 1]) { const a = point(s * .07, .05, .22, 1, 0), b = point(s * .07, .04, -.12, 1, 0), c = point(s * .46, .05, .25, 1, 0), d = point(s * .46, .04, -.1, 1, 0), e = point(s * 1, .05, -.08, 2, 0), f = point(s * .74, .045, -.12, 2, 0); tri(a, c, b, b, c, d, c, e, f, c, f, d); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aBone', new BufferAttribute(new Float32Array(bone), 2)); g.setIndex(index);
    this.at = new InstancedBufferAttribute(new Float32Array(count * 4), 4); this.way = new InstancedBufferAttribute(new Float32Array(count * 4), 4); this.pose = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
    g.setAttribute('aAt', this.at); g.setAttribute('aWay', this.way); g.setAttribute('aPose', this.pose);   // place and size; heading, climb, bank; wing angle, how folded
    this.u = {uAmbient: tree.shared.uAmbient, uKeyColor: tree.shared.uKeyColor, uHorizon: tree.shared.uHorizon, uBack: {value: new Color()}, uTip: {value: new Color()}, uBelly: {value: new Color()}};
    this.mesh = new Mesh(g, keep(new ShaderMaterial({
      side: DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec2 aBone, aPose; attribute vec4 aAt, aWay; varying float vUnder, vTip, vFar, vLight;
        vec2 turn(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
        void main() {
          vec3 q = position; float s = sign(q.x), beat = aPose.x, shut = aPose.y;
          if (aBone.x > .5) {
            // Two joints: the shoulder leads, the wrist follows. Folded, the wing lies along the back.
            vec2 arm = vec2(min(abs(q.x), .46) - .07, 0.), hand = vec2(max(abs(q.x) - .46, 0.), 0.);
            vec2 w = turn(arm, beat) + turn(hand, beat * .35 + (beat - .2) * .8);
            vec3 spread = vec3(s * (.07 + w.x), q.y + w.y, q.z - abs(w.y) * .08), folded = vec3(s * (.1 - abs(q.x) * .06), .06, q.z * .5 - abs(q.x) * .5 + .08);
            q = mix(spread, folded, shut);
          }
          q *= aAt.w; q.xy = turn(q.xy, aWay.z); q.yz = turn(q.yz, -aWay.y); q.xz = turn(q.xz, -aWay.x);
          vUnder = aBone.y; vTip = smoothstep(.3, 1., abs(position.x)); vLight = .72 + .28 * cos(beat * .8);
          vec4 view = viewMatrix * vec4(aAt.xyz + q, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform vec3 uAmbient, uKeyColor, uHorizon, uBack, uTip, uBelly; varying float vUnder, vTip, vFar, vLight;
        void main() { vec3 c = mix(mix(uBack, uTip, vTip), uBelly, smoothstep(.35, .8, vUnder)); c *= (uAmbient * 1.1 + uKeyColor * .8) * vLight;
          gl_FragColor = vec4(mix(uHorizon, c, exp(-vFar * vFar * .00022)), 1.);
          #include <colorspace_fragment> }`
    })));
    this.mesh.frustumCulled = false; this.mesh.visible = false; tree.scene.add(this.mesh);
    // Where one can sit: the highest outer twigs, spaced out.
    const tips = tree.nodes.filter(n => n.tip && n.y > 5.6).sort((a, b) => b.y - a.y); this.seats = [];
    for (const n of tips) if (this.seats.length < 14 && this.seats.every(q => Math.hypot(q.x - n.x, q.z - n.z) > .8)) this.seats.push({x: n.x, y: n.y, z: n.z, taken: null});
    this.flock = Array.from({length: count}, (_, i) => ({i, p: new Vector3(-26 - random() * 6, 10 + random() * 3, -12), v: new Vector3(2, 0, 0), beat: random() * TAU, pace: .88 + random() * .24, off: [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1], state: 'fly', wait: 0, seat: null, yaw: 1.5, climb: 0, bank: 0, shut: 0, wing: 0, glide: 0, hop: 0, look: 0}));
    this.next = 7; this.show = 0; this.v = new Vector3(); this.w = new Vector3(); this.clock = random() * 20;
    this.pointer = {x: 9, y: 9, at: 0};
  }

  /** The pointer, in clip space. */
  mind(x, y) { this.pointer = {x, y, at: this.clock}; }

  /** Something shook the tree: whoever sits there leaves, or one flies up out of the leaves. */
  startle(from) {
    const sitting = this.flock.filter(b => b.state === 'sit'); sitting.forEach(b => this.leave(b));
    if (sitting.length || !from) return;
    const b = this.flock.find(b => b.state === 'fly' && Math.abs(this.v.copy(b.p).project(this.tree.camera).x) > 1.1); if (!b) return;
    b.p.copy(from); b.v.set((this.random() - .5) * 3, 4.5, (this.random() - .5) * 3); b.burst = 1;
  }

  leave(b) { b.state = 'fly'; if (b.seat) b.seat.taken = null; b.seat = null; b.burst = 1; b.v.set((this.random() - .5) * 2, 3.4, (this.random() - .5) * 2); }

  update(delta, kind, amount, leafy) {
    const {tree, flock} = this; this.show += clamp(amount - this.show, -delta * .8, delta * .5); this.mesh.visible = this.show > .01; if (!this.mesh.visible || !delta) return;
    const dt = Math.min(delta, .05), [back, tip, belly, size, rate, share, vee] = KIND[kind]; this.clock += dt; const T = this.clock;
    if (this.kind !== kind) { this.kind = kind; for (const [u, c] of [['uBack', back], ['uTip', tip], ['uBelly', belly]]) this.u[u].value.set(c); for (const b of flock) if (b.state === 'sit') this.leave(b); }
    // The way the flock takes is laid out as seen from the camera, so there is always something in the sky.
    const cam = tree.camera, eye = Math.atan2(cam.position.x, cam.position.z), rx = Math.cos(eye), rz = -Math.sin(eye), fx = -Math.sin(eye), fz = -Math.cos(eye), far = Math.hypot(cam.position.x, cam.position.z), reach = clamp(far * .62 * cam.aspect, 9, 26);
    const path = (t, out) => { const side = Math.sin(t * .19) * reach * 1.25, deep = 9 + Math.sin(t * .38) * 6, high = 8.6 + Math.sin(t * .31 + 1) * 1.6 + Math.sin(t * .13) * 1.2 + far * .05; return out.set(rx * side + fx * deep, high, rz * side + fz * deep); };
    const here = path(T, this.v).clone(), ahead = path(T + .4, this.w), hx = ahead.x - here.x, hz = ahead.z - here.z, hl = Math.hypot(hx, hz) || 1, ux = hx / hl, uz = hz / hl;
    const flying = Math.round(this.count * share);
    if ((this.next -= dt) < 0 && kind !== 'autumn') {
      // One or two peel off to sit down.
      this.next = 9 + this.random() * 9; const free = this.seats.filter(q => !q.taken), ready = flock.filter(b => b.i < flying && b.state === 'fly' && !b.burst);
      for (let n = 0; n < 1 + (this.random() < .5) && free.length && ready.length; n++) { const seat = free.splice(Math.floor(this.random() * free.length), 1)[0], b = ready.splice(Math.floor(this.random() * ready.length), 1)[0]; seat.taken = b; b.seat = seat; b.state = 'land'; }
    }
    for (const b of flock) {
      const near = this.w.copy(b.p).project(cam), dx = (near.x - this.pointer.x) * cam.aspect, dy = near.y - this.pointer.y, close = T - this.pointer.at < 1.2 ? clamp(1 - Math.hypot(dx, dy) / .34) : 0;
      if (b.state === 'sit') {
        b.wait -= dt; b.shut = Math.min(1, b.shut + dt * 4); b.wing = 0;
        // A look round, a hop, a dip of the head.
        if ((b.look -= dt) < 0) { b.look = 1 + this.random() * 2.4; b.face = b.yaw + (this.random() - .5) * 1.6; b.hop = this.random() < .55 ? .22 : 0; }
        b.yaw += (b.face - b.yaw) * Math.min(1, dt * 11); b.hop = Math.max(0, b.hop - dt); b.climb = Math.sin(T * 2 + b.i) * .05 + .12; b.bank = 0;
        const s = b.seat; b.p.set(s.x, s.y + (leafy ? .62 : .1) + Math.sin(b.hop / .22 * Math.PI) * .12, s.z);
        if (b.wait < 0 || close > .35) this.leave(b);
      } else {
        const lag = b.i * .16, off = b.off, target = this.w;
        if (b.state === 'land') { const s = b.seat; target.set(s.x, s.y + (leafy ? .62 : .1), s.z); }
        else if (vee) { const arm = Math.ceil(b.i / 2) * (b.i % 2 ? 1 : -1); target.set(here.x - ux * Math.abs(arm) * 1.15 - uz * arm * 1.05, here.y + off[1] * .15, here.z - uz * Math.abs(arm) * 1.15 + ux * arm * 1.05); }
        else { path(T - lag, target); target.x += off[0] * 2 + Math.sin(T * .9 + b.i * 2) * .7; target.y += off[1] * 1.1 + Math.sin(T * .7 + b.i) * .5; target.z += off[2] * 2; }
        const gx = target.x - b.p.x, gy = target.y - b.p.y, gz = target.z - b.p.z, d = Math.hypot(gx, gy, gz) || 1;
        // Steers rather than snaps: there is a top speed, and a limit to how sharply it can turn.
        const pace = b.state === 'land' ? clamp(d * 1.5, .7, 5.4) : clamp(d * 1.1, 2.6, 7), grip = b.burst ? 1.1 : b.state === 'land' ? 2.8 : 2;
        b.burst = Math.max(0, (b.burst || 0) - dt * .8);
        b.v.x += (gx / d * pace - b.v.x) * grip * dt; b.v.y += (gy / d * pace - b.v.y) * grip * dt; b.v.z += (gz / d * pace - b.v.z) * grip * dt;
        if (close) { const l = Math.hypot(dx, dy) || 1, k = close * 34 * dt; b.v.x += rx * dx / l * k; b.v.z += rz * dx / l * k; b.v.y += dy / l * k; if (b.state === 'land') { b.seat.taken = null; b.seat = null; b.state = 'fly'; } }
        b.p.addScaledVector(b.v, dt);
        if (b.state === 'land' && d < .16) { b.state = 'sit'; b.wait = 6 + this.random() * 9; b.look = .6; b.face = b.yaw; }
        const flat = Math.hypot(b.v.x, b.v.z), yaw = Math.atan2(b.v.x, b.v.z); let by = yaw - b.yaw; by -= Math.round(by / TAU) * TAU;
        b.yaw += by * Math.min(1, dt * 6); b.bank += (clamp(-by * 2.2, -.9, .9) - b.bank) * Math.min(1, dt * 5); b.climb += (clamp(Math.atan2(b.v.y, flat + .6), -.7, .9) - b.climb) * Math.min(1, dt * 6);
        b.shut = Math.max(0, b.shut - dt * 7);
        // Beats hard to climb or stop, and glides in between.
        const work = clamp(b.v.y * .35 + (b.state === 'land' && d < 2 ? 1 : 0) + b.burst + (close > .1 ? 1 : 0) + (Math.sin(T * .8 * b.pace + b.i * 1.9) > (vee ? -1 : -.15) ? .75 : 0)); b.glide += (work - b.glide) * Math.min(1, dt * 5);
        b.beat += dt * rate * b.pace * (.75 + b.glide * .5) * (1 + b.burst * .7); b.wing = mix(.14, Math.sin(b.beat) * .85 + .12, b.glide);
      }
      const seen = b.i < flying ? 1 : 0; b.seen = (b.seen ?? 0) + (seen - (b.seen ?? 0)) * Math.min(1, dt * 1.5);
      this.at.setXYZW(b.i, b.p.x, b.p.y, b.p.z, size * .5 * this.show * b.seen * (b.state === 'sit' ? .8 : 1)); this.way.setXYZW(b.i, b.yaw, b.climb, b.bank, 0); this.pose.setXY(b.i, b.wing, b.shut);
    }
    this.at.needsUpdate = this.way.needsUpdate = this.pose.needsUpdate = true;
  }
}
