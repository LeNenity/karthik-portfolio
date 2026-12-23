// The painted sky dome and the clouds in it. Colours come from SEASONS in seasons.js.
import {BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh,
  ShaderMaterial, Texture} from './vendor/three.min.js';

const RAD = Math.PI / 180;
const NOISE = `
  float n2h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(n2h(i), n2h(i + vec2(1., 0.)), f.x), mix(n2h(i + vec2(0., 1.)), n2h(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { return n2(p) * .54 + n2(p * 2.1 + 7.3) * .29 + n2(p * 4.4 + 3.1) * .17; }`;

export const SKY_FRAGMENT = `
  uniform vec3 uTop, uMid, uLow, uHorizon, uSunColor, uSunDirection, uBow;
  uniform float uGlow, uRays, uEvening, uRainbow, uAurora, uWisps, uTime;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y + .035, facing = dot(normalize(d.xz), normalize(uSunDirection.xz)) * .5 + .5;
    vec2 dome = d.xz / (max(d.y, 0.) + .3);
    float wash = fbm(dome * 1.9 + vec2(uTime * .004, 0.)), grain = fbm(dome * vec2(9., 13.));
    // Layers of colour with uneven edges, like washes of paint, instead of a straight fade.
    float k = h + ((wash - .5) * .085 + (grain - .5) * .02) * smoothstep(.0, .22, h);
    vec3 col = mix(uMid, uTop, smoothstep(.13, .5, k));
    col = mix(uLow, col, smoothstep(.015, .25, k));
    // Warm air pools around the sun and thins out away from it.
    col = mix(col, uHorizon, clamp(exp(-max(k, 0.) * mix(15., 8., facing)) * mix(.55, 1., facing), 0., 1.));
    // High thin cloud, combed out by the wind.
    float comb = fbm(vec2(dome.x * .8 + dome.y * .35 + uTime * .006, dome.y * 3.1 - dome.x * .9));
    col = mix(col, mix(uHorizon, vec3(1.), .62), smoothstep(.5, .86, comb) * uWisps * smoothstep(.07, .24, h) * .5);

    float s = max(dot(d, uSunDirection), 0.);
    vec3 side = normalize(cross(uSunDirection, vec3(0., 1., 0.))), over = cross(side, uSunDirection);
    float turn = atan(dot(d, over), dot(d, side));
    float beams = (.5 + .5 * sin(turn * 11. + sin(turn * 5. + uTime * .09) * 2.2)) * (.55 + .45 * sin(turn * 7. - uTime * .06));
    // Light is laid over the paint like a glaze, so it can never burn out to a flat patch.
    vec3 glow = uSunColor * (uGlow * (pow(s, 5.) * .16 + pow(s, 26.) * .3 + pow(s, 150.) * .34) + uRays * max(beams, 0.) * (pow(s, 13.) - pow(s, 700.)) * .2);
    col = 1. - (1. - min(col, .995)) * (1. - clamp(glow, 0., .92));
    float disc = smoothstep(.9989, .99985, s) * clamp(uGlow * 1.5, 0., 1.);
    col = mix(col, mix(uSunColor, vec3(1.), .35 + .6 * smoothstep(.9994, .99995, s)) * 1.03, disc * .94);

    if (uEvening > .01) {
      vec3 cell = floor(d * 170.);
      float pick = n2h(cell.xy + cell.z * 17.3), star = step(.9965, pick) * smoothstep(.46, .05, length(fract(d * 170.) - .5));
      col += star * uEvening * smoothstep(.12, .4, h) * (.6 + .4 * sin(uTime * 1.6 + pick * 900.));
    }
    if (uRainbow > .01) {
      float r = degrees(acos(clamp(dot(d, uBow), -1., 1.)));
      float x = clamp((r - 17.7) / 4.8, 0., 1.);
      vec3 band = clamp(abs(fract(vec3(.0, .667, .333) + (1. - x) * .78) * 6. - 3.) - 1., 0., 1.);
      // Light in wet air: brightest half way up, thinner where the air is dry.
      float air = smoothstep(17.4, 19.2, r) * smoothstep(22.8, 20.9, r) * smoothstep(-.02, .14, h) * (.62 + .5 * wash);
      col = mix(col, col * .45 + band * .42 + .24, air * uRainbow * .62);
      col += (1. - smoothstep(14., 18.5, r)) * .045 * uRainbow;
      float y = clamp((r - 27.) / 4.5, 0., 1.);
      vec3 second = clamp(abs(fract(vec3(.0, .667, .333) + y * .78) * 6. - 3.) - 1., 0., 1.);
      col = mix(col, second * .4 + .5, smoothstep(26.6, 28.6, r) * smoothstep(32., 30., r) * smoothstep(.0, .16, h) * uRainbow * .13);
    }
    if (uAurora > .01) {
      float az = atan(d.z, d.x);
      for (int j = 0; j < 3; j++) {
        float i = float(j), t = uTime * (.05 + i * .012);
        float base = .15 + i * .085 + .055 * sin(az * 3. + t * 1.4 + i * 2.1) + .03 * sin(az * 7. - t * 2.2 + i * 1.3);
        float y = h - base, fold = sin(az * 5. + t * 2. + i) * .5;
        float rays = fbm(vec2(az * (15. + i * 5.) + fold * 2. + t * 1.6, h * 1.6 + i * 9. - t)) * .75 + n2(vec2(az * 60. + fold * 5., t * 3. + i * 4.)) * .25;
        float curtain = smoothstep(-.014, .03, y) * exp(-max(y, 0.) * (7. + i * 2.)) * smoothstep(.28, .82, rays) * (.65 + .35 * sin(az * 2. + i * 1.7 + t));
        vec3 light = mix(mix(vec3(.2, .95, .62), vec3(.25, .78, .95), smoothstep(.02, .12, y)), vec3(.66, .45, .98), smoothstep(.08, .26, y));
        col += curtain * light * uAurora * .62;
      }
    }
    // A little tooth, which also stops the gradients showing bands.
    col *= 1. + (grain - .5) * .022;
    col += (n2h(gl_FragCoord.xy) - .5) / 200.;
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

// [compass direction, height in degrees, half-width, shape, strength]. The opening and the farewell look
// towards 180, About 235, Skills 315, Projects 55. High clouds stay clear of the name.
const CLOUDS = [
  [152, 8, 15, 0, 1], [167, 3.2, 8, 3, .8], [191, 3.6, 9, 4, .85], [205, 9, 16, 1, 1], [178, 2, 6, 5, .55], [143, 3, 7, 2, .6],
  [218, 19, 11, 2, .8], [232, 4, 8, 5, .6], [246, 21, 13, 0, .9], [262, 11, 14, 1, 1], [226, 11, 8, 3, .65],
  [284, 15, 12, 4, .9], [299, 5, 9, 2, .65], [313, 18, 11, 5, .8], [329, 9, 15, 0, 1], [343, 4, 8, 3, .6], [336, 21, 9, 4, .7],
  [30, 13, 12, 3, .8], [47, 6, 8, 5, .6], [66, 15, 15, 1, 1], [79, 7, 12, 2, .85], [92, 17, 10, 0, .8], [112, 10, 12, 4, .8], [5, 9, 11, 2, .8]
];

// Six clouds simulated as real volumes and lit three times over: red holds the light from the left, green
// from above, blue from the right. The lower half of the picture is how solid each one is.
function cloudAtlas(ready) {
  const image = new Image(), texture = new Texture(image);
  texture.magFilter = texture.minFilter = LinearFilter; texture.generateMipmaps = false;
  image.onload = () => { texture.needsUpdate = true; ready(); };
  image.src = new URL('../assets/seasons/clouds.webp', import.meta.url).href;
  return texture;
}

export function buildClouds(scene, keep, shared) {
  const g = keep(new InstancedBufferGeometry());
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -.5, 0, 1, -.5, 0, 1, .5, 0, -1, .5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aCloud', new InstancedBufferAttribute(new Float32Array(CLOUDS.flatMap(([a, e, s, k]) => [a * RAD, e * RAD, s, k])), 4));
  g.setAttribute('aStrong', new InstancedBufferAttribute(new Float32Array(CLOUDS.map(c => c[4])), 1));
  const uniforms = {...shared, uReady: {value: 0}, uMap: {value: keep(cloudAtlas(() => { uniforms.uReady.value = 1; }))}, uCover: {value: 0}, uLit: {value: new Color()}, uBody: {value: new Color()}, uShade: {value: new Color()}};
  const clouds = new Mesh(g, keep(new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aCloud; attribute float aStrong; uniform float uTime, uCover; uniform vec3 uSunDirection;
      varying vec2 vUv, vAt; varying float vStrong, vNear, vSeed, vFlip; varying vec2 vSun;
      void main() {
        // They all sail round with the wind, the near ones faster. Towards the name they keep low, so it is never crossed.
        float a = mod(aCloud.x - uTime * mix(.0042, .0088, smoothstep(.5, 1., aStrong)), 6.28318), name = smoothstep(.95, .3, abs(a - 3.14159));
        float e = aCloud.y * mix(1., .44, name) + sin(uTime * .05 + aCloud.x * 5.) * .003 - (1. - uCover) * .05;
        vec3 dir = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
        vec4 view = viewMatrix * vec4(cameraPosition + dir * 105., 1.);
        vec3 sun = (viewMatrix * vec4(uSunDirection, 0.)).xyz, here = normalize(view.xyz);
        vNear = pow(max(dot(sun, here), 0.), 5.);
        vec2 to = sun.xy - here.xy * dot(sun, here);
        vSun = normalize(to / (length(to) + .0001) * .8 + vec2(0., .75));
        view.xy += position.xy * aCloud.z * (.92 + .08 * uCover);
        vAt = position.xy + .5; vSeed = aCloud.x; vStrong = aStrong;
        // Every other one is mirrored; vFlip swaps its left and right light to match.
        vFlip = step(.5, fract(aCloud.x * 3.7)) * 2. - 1.;
        vec2 q = vec2(position.x * vFlip, position.y) * vec2(.496, .99) + .5;
        vUv = vec2((mod(aCloud.w, 3.) + q.x) / 3., (1. - floor(aCloud.w / 3. + .01) + q.y) * .25);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uLit, uBody, uShade, uHorizon, uSunColor; uniform float uCover, uTime, uReady;
      varying vec2 vUv, vAt; varying float vStrong, vNear, vSeed, vFlip; varying vec2 vSun;
      ${NOISE}
      void main() {
        vec2 p = vAt * vec2(7., 3.5) + vSeed * 7.;
        float brush = fbm(p + vec2(uTime * .05, -uTime * .026)), fine = fbm(p * 4.2 + vec2(uTime * .05, -uTime * .07));
        // The outline slowly breathes, and frays where the cloud is thin.
        vec2 uv = vUv + (vec2(brush, fine) - .5) * vec2(.016, .017);
        float solid = texture2D(uMap, uv).g, a = smoothstep(.02, .8, solid * (1.12 + (fine - .5) * .9 * (1. - solid) + (brush - .5) * .5));
        a *= uCover * uReady * mix(.5, .98, vStrong);
        if (a < .006) discard;
        vec3 lamp = texture2D(uMap, uv + vec2(0., .5)).rgb;
        if (vFlip < 0.) lamp = lamp.bgr;
        vec3 from = vec3(max(-vSun.x, 0.), max(vSun.y, 0.) + .25, max(vSun.x, 0.));
        float light = dot(lamp, from) / dot(from, vec3(1.)) + (fine - .5) * .07;
        vec3 col = mix(uShade, uBody, smoothstep(.1, .5, light));
        col = mix(col, uLit, smoothstep(.46, .74, light));
        // Thin edges near the sun light up, and the far ones fade into the air.
        col += uLit * vNear * (1. - smoothstep(.2, .8, solid)) * .3;
        col = mix(col, uHorizon, smoothstep(.36, .04, vAt.y) * .3 + (1. - vStrong) * .32);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`
  })));
  clouds.frustumCulled = false;
  scene.add(clouds);
  return clouds;
}
