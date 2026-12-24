// Draws the name inside the 3D scene, just behind the tree, so leaves pass in front of it.
// The real heading stays in the page: it sets the position, size and motion, and is what
// screen readers and search engines read. Without WebGL it simply shows as normal text.
import {BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, LinearFilter, Mesh, ShaderMaterial, Vector4} from './vendor/three.min.js';

const PAD = .3;   // room around each glyph, in ems

export class SceneTitle {
  constructor(tree, heading) {
    this.tree = tree;
    this.stop = heading.closest('.stop');
    this.letters = [...heading.querySelectorAll('i')].map(node => ({node}));
    const g = this.geometry = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const letter of this.letters) {
      letter.uniforms = {...tree.shared, uMap: {value: null}, uBox: {value: new Vector4()}, uDepth: {value: 40}, uShow: {value: 0}};
      letter.mesh = new Mesh(g, new ShaderMaterial({
        side: DoubleSide, transparent: true, depthWrite: false, uniforms: letter.uniforms,
        vertexShader: `uniform vec4 uBox; uniform float uDepth; varying vec2 vUv;
          void main() {
            vUv = position.xy;
            vec2 ndc = mix(uBox.xy, uBox.zw, position.xy);
            gl_Position = vec4(ndc * uDepth, projectionMatrix[2][2] * -uDepth + projectionMatrix[3][2], uDepth);
          }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uShow; uniform vec3 uHorizon; varying vec2 vUv;
          void main() {
            vec4 t = texture2D(uMap, vUv); if (t.a * uShow < .01) discard;
            vec3 col = pow(min(t.rgb / max(t.a, .05), 1.), vec3(2.2));
            // A little of the low sun's colour in the foot of the letters.
            gl_FragColor = vec4(mix(col, col * uHorizon, smoothstep(.62, .15, vUv.y) * .3), t.a * uShow);
            #include <colorspace_fragment>
          }`
      }));
      letter.mesh.frustumCulled = false;
      letter.mesh.renderOrder = 1;
      tree.scene.add(letter.mesh);
    }
    this.paint();
    document.fonts.ready.then(() => this.paint());
  }

  paint() {
    const style = getComputedStyle(this.letters[0].node), size = this.size = parseFloat(style.fontSize);
    const scale = Math.min(2, devicePixelRatio || 1), px = size * scale;
    for (const letter of this.letters) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(px * (1 + PAD * 2)); canvas.height = canvas.width;
      const c = canvas.getContext('2d');
      c.font = `${style.fontWeight} ${px}px ${style.fontFamily}`;
      const m = c.measureText(letter.node.textContent);
      const text = letter.node.textContent, x = px * PAD, y = px * PAD + (px - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      // A thick warm edge below, like letters cut from board.
      c.fillStyle = '#cda56c';
      for (let k = 12; k > 0; k--) c.fillText(text, x, y + px * .042 * k / 12);
      c.fillStyle = '#fffaf0';
      c.fillText(text, x, y);
      this.dress(c, canvas, px, letter);
      letter.uniforms.uMap.value?.dispose();
      const map = letter.uniforms.uMap.value = new CanvasTexture(canvas);
      map.minFilter = LinearFilter;
      map.generateMipmaps = false;
    }
  }

  // Ivy and small flowers settle on whatever ledges each letter offers.
  dress(c, canvas, px, letter) {
    let seed = 97 + this.letters.indexOf(letter) * 613;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const {width, height} = canvas, alpha = c.getImageData(0, 0, width, height).data, tops = [];
    for (let x = 0; x < width; x += Math.max(1, Math.round(px * .012))) {
      for (let y = 0; y < height; y++) if (alpha[(y * width + x) * 4 + 3] > 128) { tops.push([x, y]); break; }
    }
    if (!tops.length) return;
    const leaf = (x, y, size, turn, fill) => {
      c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = fill;
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(size * .25, -size * .55, size * .85, -size * .4, size, 0);
      c.bezierCurveTo(size * .85, size * .4, size * .25, size * .55, 0, 0); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = Math.max(1, size * .06);
      c.beginPath(); c.moveTo(size * .1, 0); c.lineTo(size * .8, 0); c.stroke(); c.restore();
    };
    const greens = ['#2f6f2a', '#4c9632', '#6fb043', '#3d8230'];
    const flower = (x, y, size, petal, eye) => {
      c.fillStyle = petal;
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + size; c.beginPath(); c.ellipse(x + Math.cos(a) * size * .58, y + Math.sin(a) * size * .58, size * .5, size * .34, a, 0, 7); c.fill(); }
      c.fillStyle = eye; c.beginPath(); c.arc(x, y, size * .32, 0, 7); c.fill();
    };
    // One trailing strand from a random ledge, then tufts along the top.
    const [sx, sy] = tops[Math.floor(random() * tops.length)];
    let vx = sx, vy = sy;
    c.strokeStyle = '#3d7a2c'; c.lineWidth = px * .012; c.lineCap = 'round';
    const steps = 3 + Math.floor(random() * 5), side = random() < .5 ? -1 : 1;
    for (let k = 0; k < steps; k++) {
      const nx = vx + Math.sin(k * 1.3 + seed) * px * .025 + side * px * .006, ny = vy + px * .045;
      c.beginPath(); c.moveTo(vx, vy); c.lineTo(nx, ny); c.stroke();
      leaf(nx, ny, px * (.07 - k * .003), (k % 2 ? .5 : 2.6) + random() * .4, greens[k % 4]);
      vx = nx; vy = ny;
    }
    for (let k = 0; k < 6; k++) {
      const centre = tops[Math.floor(random() * tops.length)];
      for (let n = 0; n < 3; n++) leaf(centre[0] + (random() - .5) * px * .06, centre[1] + px * .012, px * (.05 + random() * .04), -Math.PI * random(), greens[Math.floor(random() * 4)]);
    }
    for (let k = 0; k < 2; k++) {
      const [x, y] = tops[Math.floor(random() * tops.length)], pick = random();
      flower(x, y, px * (.036 + random() * .014), pick < .4 ? '#ffffff' : pick < .7 ? '#f7a8c0' : '#ffd35c', pick < .7 ? '#f0b52c' : '#c9701c');
    }
  }

  update(camera, canvas) {
    const active = this.stop.classList.contains('is-active') && (!this.tree.opening || this.tree.opening.named) && document.documentElement.classList.contains('season-greeting');
    const now = performance.now(), step = Math.min(.25, (now - (this.last ?? now)) / 1000), goal = active ? 1 : 0;
    this.last = now;
    this.shown = this.tree.still || this.shown === undefined ? goal : this.shown + (goal - this.shown) * (1 - Math.exp(-7 * step));
    const visible = this.shown > .01;
    let box;
    if (visible) box = canvas.getBoundingClientRect();
    for (const {node, mesh, uniforms} of this.letters) {
      mesh.visible = visible;
      if (!visible) continue;
      const r = node.getBoundingClientRect(), pad = this.size * PAD, top = r.top + r.height / 2 - this.size / 2 - pad, left = r.left - pad;
      const across = this.size + pad * 2;
      uniforms.uBox.value.set((left - box.left) / box.width * 2 - 1, 1 - (top + across - box.top) / box.height * 2,
        (left + across - box.left) / box.width * 2 - 1, 1 - (top - box.top) / box.height * 2);
      uniforms.uDepth.value = Math.hypot(camera.position.x, camera.position.z) + 6;
      uniforms.uShow.value = this.shown * Number(getComputedStyle(node).opacity);
    }
  }

  dispose() {
    this.geometry.dispose();
    for (const {mesh, uniforms} of this.letters) { uniforms.uMap.value?.dispose(); mesh.material.dispose(); }
  }
}
