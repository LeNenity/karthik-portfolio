// A small family of snowmen. Each is built once when winter arrives, ball on ball, and then stands still:
// only the scarves move, and a tap gets a wave.
import {BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, SphereGeometry, Vector3} from './vendor/three.min.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
// A drop of `high` that lands at `at` and gives one small bounce.
const drop = (t, at, high) => t < at ? high * (1 - clamp((t - at + .3) / .3) ** 2) : t < at + .16 ? high * .09 * (1 - ((t - at - .08) / .08) ** 2) : 0;
// How far a ball is squashed, just after something lands.
const squash = (t, at) => t < at || t > at + .4 ? 0 : Math.sin((t - at) / .4 * Math.PI * 2) * (1 - (t - at) / .4) * .09;
//        x, z, size, facing, scarf, hat, when it starts, in seconds
const FAMILY = [[6.3, 7.2, 1.12, -.35, '#d5402b', 'top', 0], [8.15, 7.7, .8, -.62, '#2f7f78', 'beanie', .45], [-6.6, 9.2, .58, .5, '#e8a832', 'earmuffs', .8]];

// Packed by hand: a ball with lumps and a flattened seat.
function lump(size, seed) {
  const g = new SphereGeometry(size, 26, 20), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const k = 1 + .028 * Math.sin(n.x * 7 + seed) * Math.sin(n.y * 6 + seed * 2) + .018 * Math.sin(n.z * 13 + seed * 3) * Math.cos(n.x * 11);
    p.setXYZ(i, v.x * k, v.y * k * .93, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

// Phones see a narrower slice of the hill, so the family stands closer to the path.
const CLOSE = [[2.7, 7.4, .98], [4.15, 7.9, .7], [-3.6, 9.2, .5]];

export class Snowmen {
  constructor(scene, keep, hill, mobile) {
    const paint = (color, extra = {}) => keep(new MeshLambertMaterial({color, ...extra}));
    const snow = paint('#ffffff', {emissive: '#4a5f7c'}), coal = paint('#2a2527'), carrot = paint('#f07f2a', {emissive: '#5a2408'}), wood = paint('#6b4428'), felt = paint('#33302f'), band = paint('#c23a22');
    const ball = keep(new SphereGeometry(1, 12, 9)), stick = keep(new CylinderGeometry(.6, 1, 1, 6)), cone = keep(new CylinderGeometry(.08, 1, 1, 10));
    this.men = FAMILY.slice(0, mobile ? 2 : 3).map(([x, z, size, facing, scarf, hat, when], i) => {
      const man = new Group(), parts = [], wool = paint(scarf, {side: DoubleSide});
      const add = (to, geometry, skin, px, py, pz, sx, sy = sx, sz = sx) => { const mesh = new Mesh(geometry, skin); mesh.position.set(px, py, pz); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; to.add(mesh); return mesh; };
      const base = new Group(), middle = new Group(), head = new Group(); man.add(base, middle, head); parts.push(base, middle, head);
      base.position.y = .5; middle.position.y = 1.22; head.position.y = 1.83;
      for (const [part, r, s] of [[base, .62, 1], [middle, .45, 2], [head, .32, 3]]) add(part, keep(lump(r, s + i * 4)), snow, 0, 0, 0, 1);
      for (const [y, d] of [[.2, .4], [.02, .45], [-.17, .42]]) add(middle, ball, coal, 0, y, d, .042);
      for (const s of [-1, 1]) add(head, ball, coal, s * .115, .07, .285, .04);
      for (let k = -2; k <= 2; k++) add(head, ball, coal, k * .055, -.115 + Math.abs(k) * .02, .285 - Math.abs(k) * .012, .02);
      const nose = add(head, cone, carrot, 0, -.01, .43, .05, .3, .05); nose.rotation.x = Math.PI / 2 - .1;
      // Twig arms, each with two fingers. The right one waves.
      const arms = [-1, 1].map(s => { const arm = new Group(); arm.position.set(s * .38, .1, 0); arm.rotation.z = s * -1.05; add(arm, stick, wood, 0, .33, 0, .024, .66, .024); for (const f of [-.5, .55]) { const finger = add(arm, stick, wood, Math.sin(f) * .08, .7, 0, .014, .2, .014); finger.rotation.z = -f; } middle.add(arm); return arm; });
      add(head, keep(new CylinderGeometry(.3, .33, .13, 18)), wool, 0, -.27, 0, 1);
      if (hat === 'top') { add(head, keep(new CylinderGeometry(.36, .36, .035, 20)), felt, 0, .25, 0, 1); add(head, keep(new CylinderGeometry(.215, .235, .36, 18)), felt, 0, .44, 0, 1); add(head, keep(new CylinderGeometry(.24, .243, .075, 18)), band, 0, .305, 0, 1); }
      if (hat === 'beanie') { const cap = add(head, ball, wool, 0, .14, -.02, .315, .27, .315); cap.rotation.x = -.12; add(head, keep(new CylinderGeometry(.325, .325, .09, 20)), paint('#f3e7cf'), 0, .15, -.01, 1).rotation.x = -.12; add(head, ball, paint('#fffaf0'), 0, .43, -.05, .085); }
      if (hat === 'earmuffs') { for (const s of [-1, 1]) add(head, ball, wool, s * .33, .03, 0, .075, .125, .125); for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * Math.PI * .9; add(head, ball, felt, Math.sin(a) * .34, .03 + Math.cos(a) * .34, 0, .022); } }
      if (hat === 'top') head.children.slice(-3).forEach(m => { m.rotation.z = -.13; m.position.x += (m.position.y - .25) * .13; });
      // The loose end of the scarf, a strip that the wind can ripple.
      const g = keep(new BufferGeometry()), rows = 9, index = [];
      g.setAttribute('position', new BufferAttribute(new Float32Array(rows * 2 * 3), 3));
      for (let r = 1; r < rows; r++) { const a = r * 2; index.push(a - 2, a, a - 1, a - 1, a, a + 1); }
      g.setIndex(index); const tail = new Mesh(g, wool); tail.frustumCulled = false; tail.castShadow = true; head.add(tail);
      const y = hill(x, z); man.position.set(x, y, z); man.rotation.y = facing; man.scale.setScalar(size); man.visible = false; scene.add(man);
      const flakes = Array.from({length: 9}, () => { const f = new Mesh(ball, snow); f.visible = false; scene.add(f); return f; });
      return {man, parts, tail: g, rows, head, arms, flakes, size, when, facing, y, look: 0, nod: 0, wave: 0, up: 0, clock: -1};
    });
    this.point = new Vector3(); this.hill = hill; this.layout(mobile);
  }

  layout(mobile) {
    this.men.forEach((m, i) => { const [x, z, size] = (mobile ? CLOSE : FAMILY)[i]; m.y = this.hill(x, z); m.size = size; m.man.position.set(x, m.y, z); m.man.scale.setScalar(size); });
  }

  /** How near the pointer is to each, and a tap on one: returns whether it hit. */
  touch(camera, width, height, x, y, tap) {
    let hit = false;
    for (const m of this.men) {
      if (m.up < 1) { m.near = 0; continue; }
      const p = this.point.set(m.man.position.x, m.y + 1.2 * m.size, m.man.position.z), reach = height / 2 / Math.tan(camera.fov * Math.PI / 360) / p.distanceTo(camera.position) * m.size;
      p.project(camera); const dx = x - (p.x + 1) / 2 * width, dy = y - (1 - p.y) / 2 * height, far = Math.hypot(dx, dy);
      m.aim = far < reach * 7 ? clamp(dx / (reach * 3), -1, 1) : 0; m.tip = far < reach * 7 ? clamp(dy / (reach * 4), -.6, .6) : 0; m.near = far < reach * 1.25;
      if (m.near) { hit = true; if (tap && m.wave < .4) { m.wave = 1.9; m.shed = .9; } }
    }
    return hit;
  }

  /** `still` shows them finished, for people who prefer no motion. */
  update(winter, time, delta, wind, still) {
    // Winter has to be properly here before they start, and properly gone before they leave, so scrolling
    // back and forth at the edge never takes them apart.
    if (winter > .72) this.here = true; else if (winter < .3) this.here = false;
    for (const [i, m] of this.men.entries()) {
      m.clock = this.here ? still || !delta && m.clock < 0 ? 9 : Math.max(-m.when, m.clock <= -1 ? -m.when : m.clock) + delta : -1 - m.when;
      const t = m.clock, [base, middle, head] = m.parts;
      m.up = clamp(t / 1.9); m.man.visible = this.here && t > 0;
      if (!m.man.visible) { for (const f of m.flakes) f.visible = false; continue; }
      // The big ball swells up out of the snow. The next two drop on, and each landing squashes what is under it.
      const grown = smooth(0, .55, t), a = squash(t, .95), b = squash(t, 1.4);
      base.scale.set(grown * (1 + a * .6), Math.max(.01, grown * (1 - a)), grown * (1 + a * .6)); base.position.y = .5 * grown;
      middle.visible = t > .62; middle.scale.set(1 + b * .7, 1 - b, 1 + b * .7); middle.position.y = 1.22 - a * .5 + drop(t, .95, 1.1);
      head.visible = t > 1.08; head.scale.setScalar(1); head.position.y = 1.83 - (a + b) * .5 + drop(t, 1.4, 1);
      const twig = smooth(1.5, 1.8, t); for (const arm of m.arms) { arm.visible = twig > .01; arm.scale.setScalar(Math.max(.01, twig)); }
      const ease = 1 - Math.exp(-(delta || 1) * 3); m.look += ((m.aim || 0) * .42 - m.look) * ease; m.nod += ((m.tip || 0) * .22 - m.nod) * ease;
      m.wave = Math.max(0, m.wave - delta); const waving = smooth(0, .35, m.wave) * smooth(0, .3, 1.9 - m.wave);
      head.rotation.set(m.nod, m.look, waving * .07);
      m.arms[0].rotation.z = 1.05; m.arms[1].rotation.z = -1.05 + waving * (.95 + Math.sin(time * 8.5) * .26);
      const p = m.tail.attributes.position; for (let r = 0; r < m.rows; r++) { const k = r / (m.rows - 1), flap = Math.sin(time * 2.6 - k * 3.6 + i) * k * .05 * (.5 + wind), out = .16 + k * (.14 + .14 * wind); for (const s of [0, 1]) p.setXYZ(r * 2 + s, .16 + out * .9 + flap * .4, -.27 - k * (.52 - .12 * wind) + (s ? -.045 : .045) + flap * .5, .26 + flap - k * .08 + (s ? .03 : -.03)); }
      p.needsUpdate = true; m.tail.computeVertexNormals();
      // A tap shakes loose snow off the hat.
      m.shed = Math.max(0, (m.shed || 0) - delta); const k = 1 - m.shed / .9;
      m.flakes.forEach((f, n) => { f.visible = m.shed > 0; if (!f.visible) return; const a = n * 2.4, d = (.25 + k * .55) * m.size; f.position.set(m.man.position.x + Math.cos(a) * d, m.y + (2.25 + k * .75 - k * k * 2.3 + (n % 3) * .12) * m.size, m.man.position.z + Math.sin(a) * d); f.scale.setScalar(.045 * m.size * (1 - k * .5)); });
    }
  }
}
