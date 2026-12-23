// Single source of truth for the seasonal home page.
// Everything you are likely to tweak lives in this file.

/**
 * Palettes, light, density, planting and particles for each season.
 * plants.kinds takes any four of: daisy, poppy, cornflower, lavender, buttercup, tulip, bluebell, narcissus,
 * goldenrod, toadstool, mushroom, seedhead, fern, snowdrop, berries, frosted. amount runs from 0 to 1.
 * sky.clouds, sky.rainbow and sky.aurora run from 0 to 1.
 * ui: accent and paper for light theme, night (paper) and glow (accent) for dark theme.
 * bush.blooming is the share of each bush covered by its bloom (or berry) colours.
 */
export const SEASONS = {
  summer: {
    canopy: ['#2f6f2a', '#4c9632', '#7ab648'],      // shade, body, sunlit
    density: 1, leafScale: 1, variety: .08, blossom: 0,
    sky: {top: '#3a6ea5', mid: '#8fbbe2', horizon: '#f7c582', clouds: 1},
    sun: {color: '#ffe2a6', glow: 1, height: .05},
    key: {color: '#ffd9a0', intensity: 3.1, height: .5},
    hemi: {sky: '#a9cdf0', ground: '#6d7a3a', intensity: 1.25},
    fog: .0085,
    grass: {root: '#2f5220', tip: '#86a83f', height: 1},
    plants: {kinds: ['poppy', 'cornflower', 'lavender', 'buttercup'], amount: 1},
    bush: {colors: ['#24561f', '#3f8230', '#83b64c'], density: 1, bloom: ['#ffffff', '#f3a9c4'], blooming: .16},
    flowers: 1, litter: 0, litterColors: ['#ffffff', '#ffffff'], snow: 0,
    particles: {petals: 0, pollen: 1, leaves: 0, snow: 0},
    ui: {accent: '#3a7327', accentSoft: '#dcebc0', tint: '252 250 234', night: '27 46 34', glow: '#c4e58c'}
  },
  spring: {
    canopy: ['#e88ca7', '#f9c2d1', '#fff0f5'],
    density: 1, leafScale: 1.1, variety: .12, blossom: 1,
    sky: {top: '#6ca6d8', mid: '#e8f1fa', horizon: '#fce4ec', clouds: 1, rainbow: 1},
    sun: {color: '#fff4ea', glow: .55, height: .3},
    key: {color: '#fff6ee', intensity: 2.5, height: .95},
    hemi: {sky: '#e3efff', ground: '#e0a9b6', intensity: 1.45},
    fog: .009,
    grass: {root: '#3f7a2c', tip: '#a5cf58', height: .95},
    plants: {kinds: ['tulip', 'bluebell', 'narcissus', 'daisy'], amount: 1},
    bush: {colors: ['#3f7a35', '#64994a', '#9cc46c'], density: 1, bloom: ['#ffe066', '#e58bd0'], blooming: .34},
    flowers: .8, litter: 1, litterColors: ['#f9c2d1', '#fff0f5'], snow: 0,
    particles: {petals: 1, pollen: 0, leaves: 0, snow: 0},
    ui: {accent: '#b8386a', accentSoft: '#fbd8e4', tint: '255 247 246', night: '56 36 58', glow: '#ffb5cd'}
  },
  autumn: {
    canopy: ['#a82c24', '#d95d24', '#e8a832'],
    density: .8, leafScale: .97, variety: .62, blossom: 0,
    sky: {top: '#3b4b75', mid: '#a9809a', horizon: '#f29c50'},
    sun: {color: '#ffc477', glow: 1.15, height: .05},
    key: {color: '#ffb066', intensity: 3.5, height: .5},
    hemi: {sky: '#9aa3cf', ground: '#7a4f2a', intensity: 1.15},
    fog: .0105,
    grass: {root: '#5a4a1e', tip: '#b99a45', height: .85},
    plants: {kinds: ['goldenrod', 'toadstool', 'fern', 'seedhead'], amount: .85},
    bush: {colors: ['#6e2a1c', '#b5502a', '#dc9a3c'], density: .85, bloom: ['#c81f2b', '#8d2145'], blooming: .14},
    flowers: 0, litter: 1, litterColors: ['#d95d24', '#e8a832'], snow: 0,
    particles: {petals: 0, pollen: 0, leaves: 1, snow: 0},
    ui: {accent: '#ad4313', accentSoft: '#fbdcb4', tint: '255 246 228', night: '58 34 28', glow: '#ffb765'}
  },
  winter: {
    canopy: ['#b4c9dc', '#dbe7f1', '#ffffff'],
    density: .095, leafScale: .55, variety: 0, blossom: 0,
    sky: {top: '#23395d', mid: '#5c7da3', horizon: '#dce7f2', aurora: 1},
    sun: {color: '#eef5ff', glow: .4, height: .12},
    key: {color: '#f2f5fc', intensity: 2.7, height: .7},
    hemi: {sky: '#dde5f0', ground: '#a9b9cc', intensity: 1.45},
    fog: .014,
    grass: {root: '#dfe6ee', tip: '#ffffff', height: .34},
    plants: {kinds: ['snowdrop', 'berries', 'frosted', 'snowdrop'], amount: .5},
    bush: {colors: ['#8fa9b8', '#d5e1ea', '#ffffff'], density: .72, bloom: ['#b3202f', '#9c1f30'], blooming: .05},
    flowers: 0, litter: 0, litterColors: ['#ffffff', '#ffffff'], snow: 1,
    particles: {petals: 0, pollen: 0, leaves: 0, snow: 1},
    ui: {accent: '#2b5f8f', accentSoft: '#d5e6f4', tint: '247 251 254', night: '26 42 66', glow: '#aed6f7'}
  }
};

/**
 * One entry per scroll stop, in page order. `id` is the data-stop value in index.html.
 *   azimuth  degrees around the tree        distance  metres from the trunk
 *   look     height on the tree the camera aims at (optional; CAMERA.lookHeight otherwise)
 *   mobileLift  moves the tree up (+) or down (-) on phones, as a share of screen height
 *   height   camera height                  tree      where the trunk sits, -1 left … 1 right
 *   dusk     how far night has fallen here, 0 … 1 (optional)
 *   sun      degrees from the view direction (negative = left of frame)
 *   key      the same, for the shadow-casting light
 */
export const STOPS = [
  {id: 'hero',     season: 'summer', azimuth: 0,   distance: 29,   height: .2,  look: 7.05, mobileLift: -.15, tree: 0,    sun: -25, key: -60},
  {id: 'about',    season: 'spring', azimuth: 55,  distance: 21.5, height: .5,  tree: .52,  sun: 24,  key: 105},
  {id: 'skills',   season: 'autumn', azimuth: 135, distance: 20.5, height: .9,  tree: -.52, sun: -24, key: -100},
  {id: 'projects', season: 'autumn', azimuth: 235, distance: 12.6, height: 1.5, look: 1.92, mobileLook: 1.75, mobileLift: .175, tree: -.27, sun: 62, key: 80, dusk: .86},
  // A full turn: winter ends on the same view of the tree that the page opened with.
  {id: 'contact',  season: 'winter', azimuth: 360, distance: 33.5, height: .2,  look: 7.9, mobileLift: -.24, tree: 0,    sun: -26, key: -75}
];

export const MOTION = {
  damping: 3.2,        // higher = the camera catches the scroll sooner
  holdDrift: .05,      // how far the camera keeps gliding while a stop is being read
  windSpeed: 1,
  windStrength: 1,
  sweep: .75           // 0 = whole tree changes season at once, 1 = a slow wave through it
};

export const CAMERA = {
  fov: 34,
  lookHeight: 3.05,    // height on the tree the camera looks at
  mobile: {distance: 1.42, lift: .13, tree: 0}   // pulled back, tree raised and centred
};

/** Instance budgets. Index matches portfolioPerf.level: high, balanced, low. */
export const QUALITY = [
  {leaves: 15000, grass: 26000, flowers: 700, plants: 1000, bushes: 3400, litter: 1500, particles: 1,   pixelRatio: 1.75, shadow: 2048, shadowEvery: 2},
  {leaves: 10000, grass: 16000, flowers: 480, plants: 700,  bushes: 2400, litter: 900,  particles: .7,  pixelRatio: 1.5,  shadow: 1024, shadowEvery: 2},
  {leaves: 7000, grass: 9500,  flowers: 300, plants: 460,  bushes: 1700, litter: 500,  particles: .45, pixelRatio: 1,    shadow: 1024, shadowEvery: 4}
];

/** Dark theme: the same day after sunset. */
export const NIGHT = {top: '#070d20', mid: '#16264a', horizon: '#3b4f7a', light: '#a9c2ff', amount: .8};
