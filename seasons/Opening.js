// The opening, one unhurried shot: a glowing seed drifts down at dawn, a seedling comes up, and the same
// plant goes on growing, stem to sapling to tree, while the camera draws back with it and the day begins.
import {Seedling} from './Seedling.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const part = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const LENGTH = 10.2, SHORT = 2.1;      // slow devices start with the seedling
const YOUNG = .2, NEAR = 2.35;        // size of the tree when it takes over from the seedling; how close the camera starts

export class Opening {
  constructor(tree, hill, {short = false, done, name}) {
    Object.assign(this, {tree, hill, done, name, at: short ? SHORT : 0, speed: 1, breeze: 1, bloom: 0, dawn: 1});
    this.seedling = new Seedling(tree.scene, tree.shared, thing => tree.keep(thing));
  }

  skip() { this.speed = 6; }

  update(delta) {
    const {tree, seedling} = this, s = tree.shared, t = this.at += delta * this.speed;
    this.dawn = 1 - part(t, 4.6, 8.8);
    seedling.light(clamp(t / 1.75), part(t, 1.72, 2.05), clamp((t - 1.85) / 1.1), clamp((t - 3.3) / .75), tree.time);
    // Its own leaves stay until the first real ones are out around them.
    seedling.update(part(t, 2.2, 3.4), part(t, 3.6, 5.5), part(t, 5.6, 6.7), tree.time);

    // Size runs evenly on a log scale, so it keeps the same pace whether it is knee-high or fully grown.
    s.uTreeScale.value = Math.pow(YOUNG, 1 - part(t, 5, 9.7));
    s.uGrow.value = .76 * part(t, 4.2, 6.7) + .44 * part(t, 5.7, 8.9);
    tree.barkUniforms.uYoung.value = 1 - part(t, 5.4, 7.4);
    this.breeze = 1 + .7 * part(t, 6.5, 7.5) * (1 - part(t, 8.8, 10));

    // Flowers open outwards from the tree as it fills in.
    this.bloom = part(t, 6, 9); s.uBloomed.value = Math.pow(clamp((t - 6.3) / 3.2), 1.5) * 30;
    // The swing drops from its branch and settles.
    const drop = clamp((t - 9) / .8), swing = tree.landscape.swing;
    swing.visible = drop > 0; swing.scale.setScalar(Math.max(.001, drop < .6 ? (drop / .6) ** 2 : 1 - Math.sin((drop - .6) / .4 * Math.PI) * .1));
    if (t > 9.1 && this.name) { this.named = true; this.name(); this.name = null; }
    if (t >= LENGTH) this.finish();
  }

  /** Where the camera is, on its way to `end`: {turn, distance, height, look}. */
  camera(end) {
    const t = this.at, k = part(t, 4.5, 9.6), watch = 1 - part(t, 1.45, 2.35), distance = NEAR * Math.pow(end.distance / NEAR, k), turn = 1.35 * (1 - part(t, -1.5, 9.8));
    // Height follows distance, so the plant keeps its place in the frame all the way out.
    const away = (distance - NEAR) / (end.distance - NEAR), a = turn, x = Math.sin(a) * distance, z = Math.cos(a) * distance;
    return {
      turn, distance, frame: k,
      height: Math.max(mix(.62 + watch * .3, end.height, away) + Math.sin(Math.sqrt(away) * Math.PI) * 1.2, this.hill(x, z) + .55),
      look: mix(mix(.36, Math.max(.3, this.seedling.fall(clamp(t / 1.75))[1] * .8), watch), end.look, Math.pow(away, .82))
    };
  }

  finish() {
    const {tree} = this, s = tree.shared;
    s.uGrow.value = 1.2; s.uTreeScale.value = 1; s.uBloomed.value = 99; tree.barkUniforms.uYoung.value = 0;
    tree.landscape.swing.visible = true; tree.landscape.swing.scale.setScalar(1);
    this.seedling.remove(); this.name?.(); tree.opening = null; this.done?.();
  }
}
