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
            float a = texture2D(uMap, vUv).a * uShow; if (a < .01) discard;
            // A little of the low sun's colour in the foot of the letters.
            gl_FragColor = vec4(mix(vec3(1.), uHorizon, smoothstep(.62, .15, vUv.y) * .22), a);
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
      c.fillStyle = '#fff';
      c.fillText(letter.node.textContent, px * PAD, px * PAD + (px - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
      letter.uniforms.uMap.value?.dispose();
      const map = letter.uniforms.uMap.value = new CanvasTexture(canvas);
      map.minFilter = LinearFilter;
      map.generateMipmaps = false;
    }
  }

  update(camera, canvas) {
    const active = this.stop.classList.contains('is-active');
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
