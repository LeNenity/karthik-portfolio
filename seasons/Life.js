// The small living things: butterflies over the spring flowers, fireflies in the autumn shade.
import {BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial} from './vendor/three.min.js';

const TAU = Math.PI * 2;

export class Life {
  constructor(scene, keep, shared, random, hill, mobile) {
    const swarm = (count, position, index, place, material) => {
      const g = keep(new InstancedBufferGeometry());
      g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
      g.setIndex(index);
      const at = new Float32Array(count * 3), vary = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) { at.set(place(i), i * 3); vary.set([random(), random(), random(), random()], i * 4); }
      g.setAttribute('aAt', new InstancedBufferAttribute(at, 3));
      g.setAttribute('aVary', new InstancedBufferAttribute(vary, 4));
      const mesh = new Mesh(g, keep(new ShaderMaterial({side: DoubleSide, transparent: true, depthWrite: false, uniforms: {...shared, uAmount: {value: 0}}, ...material})));
      mesh.frustumCulled = false; mesh.renderOrder = 4;
      scene.add(mesh);
      return mesh;
    };
    const around = (near, far, low, high) => () => {
      const a = random() * TAU, d = near + Math.pow(random(), .8) * (far - near), x = Math.cos(a) * d, z = Math.sin(a) * d;
      return [x, hill(x, z) + low + random() * (high - low), z];
    };

    // Two wings hinged at the body, each a quad that the fragment shader cuts to shape.
    this.butterflies = swarm(mobile ? 14 : 26, [0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1, 0, 0, -1, -1, 0, -1, -1, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], around(2.4, 9.5, .5, 1.9), {
      vertexShader: `attribute vec3 aAt; attribute vec4 aVary; uniform float uTime, uAmount; varying vec2 vWing; varying vec4 vVary; varying float vShade;
        vec3 path(float t) { return vec3(sin(t * .61 + aVary.x * 40.) * 1.1 + sin(t * 1.7 + aVary.y * 20.) * .3, sin(t * .93 + aVary.z * 30.) * .3 + sin(t * 3.1 + aVary.x * 9.) * .06, cos(t * .47 + aVary.w * 25.) * 1.1 + cos(t * 1.9 + aVary.x * 13.) * .3); }
        void main() {
          float t = uTime * (.7 + aVary.y * .5), size = (.085 + aVary.z * .05) * smoothstep(aVary.x * .7, aVary.x * .7 + .3, uAmount);
          vec3 go = path(t + .06) - path(t); float turn = atan(go.x, go.z);
          // Flap, flap, glide.
          float beat = sin(uTime * 13. + aVary.w * 50.), glide = smoothstep(.55, .9, sin(t * 1.3 + aVary.z * 17.));
          float lift = mix(beat * .95 + .25, .35, glide);
          vec3 q = vec3(position.x * cos(lift), abs(position.x) * sin(lift), position.z * .8) * size;
          q.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q.xz;
          vWing = position.xz; vVary = aVary; vShade = .78 + .22 * cos(lift);
          gl_Position = projectionMatrix * viewMatrix * vec4(aAt + path(t) + q, 1.);
        }`,
      fragmentShader: `uniform vec3 uAmbient, uKeyColor; varying vec2 vWing; varying vec4 vVary; varying float vShade;
        void main() {
          vec2 p = vec2(abs(vWing.x), vWing.y);
          float fore = length((p - vec2(.5, .34)) * vec2(1.05, 1.5) * mat2(.86, -.5, .5, .86)), hind = length((p - vec2(.36, -.42)) * vec2(1.5, 1.35));
          float shape = min(fore, hind + .06), body = length(p * vec2(9., 1.25));
          if (shape > .56 && body > 1.) discard;
          vec3 wing = vVary.x < .3 ? vec3(1., .74, .18) : vVary.x < .55 ? vec3(1., 1., .96) : vVary.x < .78 ? vec3(.36, .6, 1.) : vec3(1., .5, .68);
          vec3 col = mix(wing, wing * .45, smoothstep(.36, .5, shape)); col = mix(col, vec3(.1, .07, .08), max(smoothstep(.47, .54, shape), 1. - smoothstep(.75, 1., body)));
          col = mix(col, vec3(1.), smoothstep(.07, .04, length(p - vec2(.62, .5))) * .8);
          gl_FragColor = vec4(col * (uAmbient + uKeyColor * .8) * vShade, 1.);
          #include <colorspace_fragment>
        }`
    });

    // Most stay low and close to the trunk, where there is shade to be seen in.
    this.fireflies = swarm(mobile ? 70 : 150, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], i => around(i % 3 ? 1 : 3.5, i % 3 ? 5.6 : 11, .12, i % 3 ? 2.7 : .9)(), {
      vertexShader: `attribute vec3 aAt; attribute vec4 aVary; uniform float uTime, uAmount; varying vec2 vAt; varying float vGlow;
        void main() {
          float t = uTime * (.35 + aVary.y * .35);
          vec3 p = aAt + vec3(sin(t + aVary.x * 40.) * .55 + sin(t * 2.3 + aVary.z * 9.) * .16, sin(t * 1.3 + aVary.w * 30.) * .22, cos(t * .8 + aVary.z * 25.) * .55);
          // Each has its own slow blink, and is dark for a while in between.
          vGlow = pow(max(0., sin(uTime * (.55 + aVary.z * .7) + aVary.w * 60.)), 1.6) * smoothstep(aVary.x * .7, aVary.x * .7 + .3, uAmount);
          vAt = position.xy; vec4 view = viewMatrix * vec4(p, 1.);
          vGlow *= smoothstep(1.2, 3., -view.z);
          view.xy += position.xy * (.11 + aVary.y * .07);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `varying vec2 vAt; varying float vGlow;
        void main() {
          float d = length(vAt), core = smoothstep(.17, .05, d), halo = pow(max(0., 1. - d), 2.6);
          float a = (core + halo * .8) * vGlow; if (a < .01) discard;
          gl_FragColor = vec4(mix(vec3(1., .86, .1), vec3(1., .98, .5), core), a);
          #include <colorspace_fragment>
        }`
    });
  }

  show(butterflies, fireflies) {
    for (const [mesh, amount] of [[this.butterflies, butterflies], [this.fireflies, fireflies]]) { mesh.material.uniforms.uAmount.value = amount; mesh.visible = amount > .002; }
  }
}
