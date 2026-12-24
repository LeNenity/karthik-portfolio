// The path up to the tree, the swing that hangs from it, and the painted clouds.
import {BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, Vector3} from './vendor/three.min.js';
import {buildClouds} from './Sky.js';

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

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Landscape {
  constructor(scene, keep, nodes, shared) {
    this.scene = scene; this.keep = keep; this.shared = shared;
    this.buildSwing(nodes);
    this.clouds = buildClouds(scene, keep, shared);
  }

  buildSwing(nodes) {
    // Hang it from a real limb, out to the left of the trunk as you arrive.
    const target = new Vector3(-2.35, 3.1, .75);
    const limb = nodes.filter(n => n.y > 2.6 && n.y < 3.9 && n.r > .035).reduce((best, n) => {
      const d = Math.hypot(n.x - target.x, (n.y - target.y) * .5, n.z - target.z);
      return d < best.d ? {n, d} : best;
    }, {n: nodes[0], d: 1e9}).n;
    const swing = this.swing = new Group(), drop = this.drop = limb.y - .62;
    const wood = this.keep(new MeshLambertMaterial({color: '#9a6a3f'})), rope = this.keep(new MeshLambertMaterial({color: '#d2bd94'}));
    const seat = this.seat = new Group(), plank = new Mesh(this.keep(new BoxGeometry(.72, .05, .25)), wood);
    plank.castShadow = true;
    // A dusting for each season: petals, then leaves, then snow.
    this.dust = {};
    const lay = (name, color, spots, shape) => { const group = this.dust[name] = new Group(), skin = this.keep(new MeshLambertMaterial({color})); for (const [x, z, turn] of spots) { const bit = new Mesh(shape, skin); bit.position.set(x, .03, z); bit.rotation.y = turn; group.add(bit); } seat.add(group); };
    lay('spring', '#f9b6ca', [[-.2, .04, 1], [.08, -.05, 2.2], [.24, .06, .4], [-.03, .08, 2.9]], this.keep(new BoxGeometry(.055, .008, .035)));
    lay('autumn', '#d9702a', [[-.16, -.03, .6], [.12, .05, 2], [.27, -.05, 1.1]], this.keep(new BoxGeometry(.085, .008, .06)));
    lay('winter', '#ffffff', [[0, 0, 0]], this.keep(new BoxGeometry(.7, .05, .23)));
    seat.add(plank); swing.add(seat);
    // Two soft ropes: short tubes whose rings are placed every frame, so they can bow.
    this.ropes = [-1, 1].map(side => {
      const g = this.keep(new BufferGeometry()), rings = 9, sides = 5, index = [];
      g.setAttribute('position', new BufferAttribute(new Float32Array(rings * sides * 3), 3));
      for (let i = 1; i < rings; i++) for (let k = 0; k < sides; k++) { const a = (i - 1) * sides + k, b = (i - 1) * sides + (k + 1) % sides; index.push(a, a + sides, b, b, a + sides, b + sides); }
      g.setIndex(index);
      const line = new Mesh(g, rope); line.castShadow = true; line.frustumCulled = false; swing.add(line);
      return {g, side, rings, sides, mesh: line};
    });
    Object.assign(this, {angle: .015, speed: 0, tilt: 0, twist: 0, spin: 0, bow: 0, shove: 0, held: null, tuck: 0});
    swing.position.set(limb.x, limb.y, limb.z);
    swing.rotation.y = this.facing = 1.02;   // turned, so it swings across the view and not only towards you
    this.scene.add(swing);
    this.hangSwing();
    for (const {g} of this.ropes) g.computeVertexNormals();
  }

  /** How high it is swinging: the angle it will reach at the top. */
  get height() { return Math.hypot(this.angle, this.speed / Math.sqrt(9.8 / this.drop)); }

  /** A hand on the seat gives it a shove. The higher it already swings, the less a shove adds. */
  push() { this.shove = Math.min(1.5, this.shove + 1.1 * clamp(1.08 - this.height / .86)); }

  /** Held by the seat, it follows the hand. Let go, it keeps the speed the hand gave it. */
  grab(angle) { this.held = angle === null ? null : clamp(angle, -1.02, 1.02); }

  // Weight pulls it back; the air and the ropes take a little from every swing. Ropes and seat are always a little late.
  swingOn(delta, time, wind) {
    for (let left = Math.min(delta, .1); left > 0; left -= .008) {
      const dt = Math.min(left, .008);
      if (this.held !== null) { const go = clamp((this.held - this.angle) * 14, -3.4, 3.4); this.speed += (go - this.speed) * Math.min(1, dt * 22); }
      else {
        const breath = Math.sin(time * .8) * Math.sin(time * .23 + .8) * .05 * wind, over = Math.max(0, Math.abs(this.angle) - .74), way = Math.abs(this.speed) > .12 ? Math.sign(this.speed) : Math.sign(-this.angle) || 1, give = this.shove * Math.min(1, dt * 6.5);
        // A shove is spread over a moment and always goes with the swing.
        this.shove -= give; this.speed += way * give; this.spin += way * give * .09;
        this.speed += (-9.8 / this.drop * Math.sin(this.angle) - this.speed * (.2 + Math.abs(this.speed) * .07) + breath - Math.sign(this.angle) * over * 14) * dt;
      }
      this.angle += this.speed * dt;
      this.tilt += (this.speed * .12 - this.tilt) * Math.min(1, dt * 5);
      this.bow += (this.speed * .045 + Math.sign(this.angle) * Math.max(0, Math.abs(this.angle) - .5) * .16 - this.bow) * Math.min(1, dt * 6);
      this.spin += (-this.twist * 6 - this.spin * 1.4) * dt; this.twist += this.spin * dt;
    }
  }

  hangSwing() {
    const {angle, twist, bow} = this, drop = this.drop * (1 - this.tuck * .97), sin = Math.sin(angle), cos = Math.cos(angle), tx = Math.cos(twist) * .3, tz = Math.sin(twist) * .3;
    for (const {g, side, rings, sides} of this.ropes) {
      const p = g.attributes.position;
      for (let i = 0; i < rings; i++) {
        const t = i / (rings - 1), along = t * drop, belly = Math.sin(t * Math.PI) * bow * drop * .3;
        const x = side * (.3 + (tx - .3) * t), z = sin * along + side * tz * t - cos * belly, y = -cos * along - sin * belly;
        for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2; p.setXYZ(i * sides + k, x + Math.cos(a) * .014, y, z + Math.sin(a) * .014); }
      }
      p.needsUpdate = true;
    }
    this.seat.position.set(0, -cos * drop, sin * drop);
    this.seat.rotation.set(-angle - this.tilt * .7, -twist, 0);
  }

  /** `tuck` draws it up into the leaves, out of the way of the lanterns. */
  update(time, wind, delta = 0, tuck = 0) {
    const moved = this.tuck !== tuck; this.tuck = tuck; if (tuck > .5) this.held = null;
    if (moved) { this.seat.visible = this.ropes[0].mesh.visible = this.ropes[1].mesh.visible = tuck < .97; }
    if (delta && wind) this.swingOn(delta, time, wind);
    if (delta && wind || moved) this.hangSwing();
  }
}
