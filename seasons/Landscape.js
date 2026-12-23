// The path up to the tree, the swing that hangs from it, and the painted clouds.
import {BoxGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Vector3} from './vendor/three.min.js';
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
