// One paper lantern: folded paper over bamboo ribs with a flame inside, turned wooden caps, a twisted cord and a silk tassel.
import {BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshLambertMaterial, ShaderMaterial, Vector3} from './vendor/three.min.js';

const TAU = Math.PI * 2;
const bump = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));

// Half width, half height, bamboo ribs, flat sides (0 = round) and the outline, from 0 at the bottom to 1 at the top.
export const SHAPES = {
  round: {w: .39, h: .34, ribs: 12, sides: 0, outline: t => Math.sqrt(1 - ((t * 2 - 1) * .89) ** 2)},
  tall:  {w: .27, h: .45, ribs: 15, sides: 0, outline: t => 1 - .32 * Math.abs(t * 2 - 1) ** 3.4},
  drum:  {w: .37, h: .3,  ribs: 9,  sides: 0, outline: t => 1 - .15 * Math.abs(t * 2 - 1) ** 7},
  drop:  {w: .36, h: .42, ribs: 14, sides: 0, outline: t => .4 + .6 * Math.sin(Math.min(1, t * 1.55) * Math.PI / 2) * (1 - .82 * Math.max(0, t - .5) ** 1.35 * 2)},
  gourd: {w: .35, h: .45, ribs: 16, sides: 0, outline: t => .3 + .7 * bump(t, .29, .27) + .31 * bump(t, .8, .15)},
  hexagon: {w: .37, h: .36, ribs: 0, sides: 6, outline: t => .72 + .28 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2)},
  melon: {w: .4, h: .31, ribs: 0, sides: -10, outline: t => Math.sqrt(1 - ((t * 2 - 1) * .87) ** 2)}
};

// Collects turned pieces into one mesh, each with its own colour.
class Solid {
  constructor() { this.position = []; this.color = []; this.index = []; }
  add(points, across, color) {
    const base = this.position.length / 3, c = new Color(color);
    for (const p of points) { this.position.push(...p); this.color.push(c.r, c.g, c.b); }
    for (let i = across; i < points.length; i++) if (i % across) { const b = base + i, d = b - across; this.index.push(d - 1, b - 1, d, d, b - 1, b); }
    return this;
  }
  /** profile: [radius, height] from bottom to top. fold(angle, i) scales the radius. */
  turn(profile, color, sides = 18, fold = () => 1) {
    return this.add(profile.flatMap(([r, y], i) => Array.from({length: sides + 1}, (_, s) => { const a = Math.PI - s / sides * TAU, k = r * fold(a, i); return [Math.sin(a) * k, y, Math.cos(a) * k]; })), sides + 1, color);
  }
  /** A tube along a path(t). */
  tube(path, steps, radius, color, sides = 5) {
    const points = [], at = new Vector3(), next = new Vector3(), u = new Vector3(), v = new Vector3();
    for (let i = 0; i <= steps; i++) {
      at.fromArray(path(i / steps)); next.fromArray(path(i / steps + .001)).sub(at).normalize();
      u.set(next.y, -next.x, next.z * .3 + .1).cross(next).normalize(); v.crossVectors(next, u);
      for (let s = 0; s <= sides; s++) { const a = s / sides * TAU, x = Math.cos(a) * radius, y = Math.sin(a) * radius; points.push([at.x + u.x * x + v.x * y, at.y + u.y * x + v.y * y, at.z + u.z * x + v.z * y]); }
    }
    return this.add(points, sides + 1, color);
  }
  mesh(keep, material) {
    const g = keep(new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setIndex(this.index); g.computeVertexNormals();
    return new Mesh(g, material);
  }
}

// The paper: washi fibres, a seam, and the project's symbol in brush and ink on three sides.
function paper({color, mark}, shape) {
  const canvas = document.createElement('canvas'), W = canvas.width = 1152, H = canvas.height = 384, c = canvas.getContext('2d');
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = color; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(150,40,10,.5)'); g.addColorStop(.17, 'rgba(255,200,110,.12)'); g.addColorStop(.5, 'rgba(255,240,196,.5)'); g.addColorStop(.84, 'rgba(255,205,120,.14)'); g.addColorStop(1, 'rgba(150,40,10,.45)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < 520; i++) {
    const x = random() * W, y = random() * H, a = random() * TAU, l = 12 + random() * 46;
    c.strokeStyle = random() < .5 ? 'rgba(130,60,20,.13)' : 'rgba(255,252,236,.22)'; c.lineWidth = .6 + random() * 1.5;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .6 + random() * 12, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l * .7); c.stroke();
  }
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(120,60,20,${.04 + random() * .07})`; c.beginPath(); c.ellipse(random() * W, random() * H, 3 + random() * 26, 2 + random() * 16, random() * 3, 0, TAU); c.fill(); }

  // One heavy stroke, bristles that stray from it, then dry gaps where the brush ran out of ink.
  const ink = document.createElement('canvas'), size = ink.width = ink.height = 300, b = ink.getContext('2d'), drawing = new Path2D(mark);
  b.translate(size / 2, size / 2); b.scale(8.6, 8.6); b.translate(-12, -12);
  b.lineCap = b.lineJoin = 'round'; b.strokeStyle = '#3a1206'; b.lineWidth = 2.1; b.stroke(drawing);
  for (let i = 0; i < 9; i++) { const a = random() * TAU, d = .5 + random() * .55; b.save(); b.translate(Math.cos(a) * d, Math.sin(a) * d); b.globalAlpha = .35 + random() * .4; b.lineWidth = .35 + random() * .7; b.stroke(drawing); b.restore(); }
  b.globalCompositeOperation = 'destination-out'; b.lineWidth = .14;
  for (let i = 0; i < 150; i++) { const x = random() * 24, y = random() * 24, l = 1 + random() * 4.5; b.globalAlpha = .2 + random() * .5; b.beginPath(); b.moveTo(x, y); b.lineTo(x + l, y + l * .35 + random() - .5); b.stroke(); }
  b.globalCompositeOperation = 'source-over'; b.fillStyle = '#3a1206';
  for (let i = 0; i < 7; i++) { const a = random() * TAU, d = 9.5 + random() * 4; b.globalAlpha = .6; b.beginPath(); b.arc(12 + Math.cos(a) * d, 12 + Math.sin(a) * d, .16 + random() * .4, 0, TAU); b.fill(); }
  const wide = 230 * Math.min(1.2, .37 / shape.w), tall = 230 * Math.min(1.12, .36 / shape.h);
  for (const at of [1 / 6, .5, 5 / 6]) c.drawImage(ink, at * W - wide / 2, H * (shape === SHAPES.gourd ? .67 : shape === SHAPES.drop ? .6 : .52) - tall / 2, wide, tall);
  return canvas;
}

function skin(shape, keep) {
  const {w, h, ribs, sides, outline} = shape, rows = ribs ? ribs * 5 : 26, around = sides ? 60 : 44, position = [], uv = [], index = [];
  for (let r = 0; r <= rows; r++) for (let s = 0; s <= around; s++) {
    const t = r / rows, a = (s / around - .5) * TAU;
    // Paper puffs out a little between one bamboo hoop and the next.
    let k = w * outline(t) * (ribs ? 1 + Math.abs(Math.sin(t * ribs * Math.PI)) * .05 - .02 : 1);
    if (sides > 0) { const part = TAU / sides, m = ((a + TAU + part / 2) % part) - part / 2; k *= Math.cos(part / 2) / Math.cos(m) * 1.06; }
    if (sides < 0) k *= .9 + .13 * Math.abs(Math.sin(a * -sides / 2));
    position.push(Math.sin(a) * k, (t * 2 - 1) * h, Math.cos(a) * k); uv.push(s / around, t);
    if (r && s) { const b = r * (around + 1) + s, d = b - around - 1; index.push(d - 1, d, b - 1, b - 1, d, b); }
  }
  const g = keep(new BufferGeometry());
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Returns the lamp (swings from the cord), its tassel and the uniforms that light it. */
export function buildLantern(project, drop, keep, shared, parts) {
  const shape = SHAPES[project.shape] || SHAPES.round, {w, h, ribs, sides, outline} = shape;
  parts.wood ||= keep(new MeshLambertMaterial({vertexColors: true}));
  parts.silk ||= keep(new MeshLambertMaterial({vertexColors: true, emissive: '#3d0a03'}));
  const uniforms = {...shared, uMap: {value: keep(new CanvasTexture(paper(project, shape)))}, uGlow: {value: 0}, uFlame: {value: new Vector3()}, uHeight: {value: h}, uRibs: {value: ribs}, uSides: {value: Math.abs(sides)}, uHot: {value: 0}};
  uniforms.uMap.value.anisotropy = 4;
  const lamp = new Group(), paperSkin = new Mesh(skin(shape, keep), keep(new ShaderMaterial({
    uniforms,
    vertexShader: `uniform vec3 uFlame; varying vec2 vUv; varying vec3 vNormal, vWorldNormal, vAt, vFire, vLocal;
      void main() {
        vUv = uv; vLocal = position; vNormal = normalMatrix * normal; vWorldNormal = mat3(modelMatrix) * normal;
        vec4 v = modelViewMatrix * vec4(position, 1.); vAt = v.xyz; vFire = (modelViewMatrix * vec4(uFlame, 1.)).xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uGlow, uRibs, uSides, uHeight, uHot; uniform vec3 uFlame, uAmbient, uKeyColor, uKeyDirection;
      varying vec2 vUv; varying vec3 vNormal, vWorldNormal, vAt, vFire, vLocal;
      void main() {
        vec3 paper = pow(texture2D(uMap, vUv).rgb, vec3(2.2)), n = normalize(vNormal);
        float facing = clamp(dot(n, normalize(-vAt)), 0., 1.);
        // Bamboo: a dark hoop against the light, or a straight rib at each corner.
        float hoop = uRibs > .5 ? abs(fract(vUv.y * uRibs + .5) - .5) / uRibs * uHeight * 2. : abs(fract(vUv.x * uSides) - .5) / uSides * 2.2;
        float bamboo = 1. - smoothstep(.004, .0085, hoop);
        vec3 day = paper * (uAmbient * 1.05 + uKeyColor * (.35 + .65 * max(dot(normalize(vWorldNormal), uKeyDirection), 0.))) * .8;
        // How close the line of sight passes to the flame: that is where the paper burns brightest.
        vec2 off = (vAt.xy / vAt.z - vFire.xy / vFire.z) * -vFire.z;
        float near = 1. / (1. + dot(vLocal - uFlame, vLocal - uFlame) * 9.);
        float heart = exp(-dot(off * vec2(7.2, 4.6), off * vec2(7.2, 4.6))), wick = exp(-dot(off * vec2(26., 11.), off * vec2(26., 11.)));
        vec3 lit = paper * vec3(1.12, .86, .56) * (.34 + near * 1.2) * mix(.5, 1., pow(facing, .8));
        lit += paper * vec3(1.15, .74, .3) * heart * 1.05 + vec3(1., .78, .36) * wick * .62;
        lit *= 1. - bamboo * .52;
        vec3 col = mix(day * (1. - bamboo * .35), lit * (1. + uHot * .7) + day * .16, uGlow);
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`
  })));
  lamp.add(paperSkin);

  const dark = '#43210f', mid = '#7a4220', gold = '#d79a3a', top = Math.max(.13, w * outline(1)) + .012, low = Math.max(.12, w * outline(0)) + .012;
  const petals = a => 1 + .045 * Math.abs(Math.sin(a * 7)), wood = new Solid();
  wood.turn([[top * .9, h - .012], [top * 1.03, h - .006], [top * 1.05, h + .022], [top * .97, h + .03]], dark, 42, petals)
    .turn([[top * .97, h + .03], [top, h + .037], [top * .97, h + .046]], gold, 28)
    .turn([[top * .94, h + .044], [top * .97, h + .06], [top * .72, h + .085], [top * .4, h + .1], [top * .2, h + .125], [.03, h + .135], [.034, h + .155], [0, h + .165]], mid, 28)
    .turn([[0, -h - .115], [low * .3, -h - .112], [low * .38, -h - .085], [low * .8, -h - .062], [low * .93, -h - .045]], mid, 28)
    .turn([[low * .93, -h - .046], [low * .97, -h - .037], [low * .93, -h - .03]], gold, 28)
    .turn([[low * .95, -h - .03], [low * 1.04, -h - .02], [low * 1.02, -h + .008], [low * .88, -h + .014]], dark, 42, petals)
    .tube(t => { const a = (t - .5) * TAU * .86; return [Math.sin(a) * .032, h + .19 - Math.cos(a) * .032, 0]; }, 16, .007, gold);
  lamp.add(wood.mesh(keep, parts.wood));

  const tail = new Group(), silk = new Solid(), red = '#d5341c', long = .24 + h * .16;
  tail.position.y = -h - .11;
  let seed = project.slug.length * 131; const length = Array.from({length: 48}, () => .9 + (seed = seed * 16807 % 2147483647) / 2147483647 * .14);
  silk.tube(t => [0, -t * .05, 0], 2, .007, red)
    .turn([[0, -.098], [.021, -.09], [.032, -.07], [.021, -.05], [0, -.042]], gold, 12)
    .turn([[.012, -.13], [.03, -.12], [.034, -.108], [.02, -.095]], red, 14)
    .turn([[.026, -.152], [.03, -.145], [.026, -.137]], gold, 14);
  // The skirt is one pleated sheet; uneven pleats read as loose threads.
  silk.add([0, .3, .65, 1].flatMap((k, i) => Array.from({length: 49}, (_, s) => { const a = -s / 48 * TAU, r = (.022 + .034 * Math.sqrt(k)) * (s % 2 ? 1.12 : .74); return [Math.sin(a) * r, -.142 - long * k * (i === 3 ? length[s % 48] : 1), Math.cos(a) * r]; })).reverse(), 49, red);
  tail.add(silk.mesh(keep, parts.silk));
  lamp.add(tail);

  const cord = new Solid(), rope = drop - h - .22, turns = rope / .075;
  for (const side of [0, Math.PI]) cord.tube(t => { const a = t * turns * TAU + side; return [Math.cos(a) * .0075, -t * rope, Math.sin(a) * .0075]; }, Math.round(turns * 6), .0085, side ? '#8a6237' : '#a97c48', 4);
  const line = cord.mesh(keep, parts.wood);
  return {lamp, line, tail, uniforms, shape, rope};
}
