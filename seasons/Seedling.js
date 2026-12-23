// The young plant that opens the page. It hands over to the real tree once that has a stem.
import {BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial} from './vendor/three.min.js';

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
    scene.add(this.group);
  }

  // The stem straightens out of a hook as it pushes up.
  point(t, height, hook, sway) {
    const bend = hook * Math.max(0, t - .45) * 1.8;
    return [Math.sin(bend * 2.6) * height * .3 + sway * t * t, height * (t - bend * bend * .42), .02 * Math.sin(t * 5)];
  }

  update(sprout, rise, handover, time) {
    const height = sprout * .42 + rise * .75, hook = 1 - Math.min(1, sprout * 1.25), sway = Math.sin(time * 1.7) * .025 * (sprout + rise);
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
    this.group.visible = handover < .99;
  }

  remove() { this.scene.remove(this.group); }
}
