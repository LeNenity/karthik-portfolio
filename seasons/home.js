// Connects the page (ScrollOverlay) to the scene (TreeScene).
import {ScrollOverlay} from './ScrollOverlay.js';
import {greet} from './greeting.js';
import {plantPanels} from './Plants.js';
import {SEASONS, STOPS} from './seasons.js';

const root = document.documentElement;
const canvas = document.getElementById('season-canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 767px)');
const isDark = () => root.dataset.theme === 'dark';

let scene, frame = 0, last = 0;
const overlay = new ScrollOverlay(position => {
  if (!scene) return;
  scene.goTo(position);
  if (scene.still) paint();
});

function paint() {
  scene.update(0);
  scene.render();
}

// Step down within a second or two on machines that cannot keep up. portfolioPerf
// keeps watching after that, and quality only ever moves down.
let watched = 0, slow = 0;
function watch(ms) {
  if (++watched <= 20 || ms > 250) return;
  slow += ms > 24 ? 1 : 0;
  if (watched < 90) return;
  if (slow > 35 && scene.level < 2) scene.setQuality(scene.level + 1);
  watched = slow = 0;
}

function tick(now) {
  frame = requestAnimationFrame(tick);
  watch(now - last);
  const delta = Math.min(.05, (now - last) / 1000);
  last = now;
  scene.update(delta);
  scene.render();
}

function sync() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!scene || document.hidden) return;
  if (scene.still) return paint();
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

async function start() {
  try {
    const {TreeScene} = await import('./TreeScene.js');
    scene = new TreeScene(canvas, {
      level: window.portfolioPerf?.level ?? 1, mobile: narrow.matches, still: reduced.matches, dark: isDark()
    });
  } catch (error) {
    // Without WebGL the page keeps its seasonal gradient background and all content.
    console.info('Seasonal scene unavailable, using the static background.', error);
    root.classList.add('season-static');
    return;
  }
  const {SceneTitle} = await import('./SceneTitle.js');
  scene.title = new SceneTitle(scene, document.querySelector('.season-name'));
  window.treeScene = scene;
  scene.goTo(overlay.position, true);
  paint();
  root.classList.add('season-ready');
  sync();

  addEventListener('resize', () => { scene.resize(); if (!frame) paint(); }, {passive: true});
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('portfolio-quality-change', () => { scene.setQuality(Math.max(scene.level, window.portfolioPerf.level)); if (!frame) paint(); });
  reduced.addEventListener('change', () => { scene.still = reduced.matches; sync(); });
  new MutationObserver(() => {
    scene.nightTarget = isDark() ? 1 : 0;
    if (scene.still) paint();
  }).observe(root, {attributes: true, attributeFilter: ['data-theme']});
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; root.classList.remove('season-ready'); });
  canvas.addEventListener('webglcontextrestored', () => { root.classList.add('season-ready'); scene.resize(); sync(); });
  addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(frame);
    overlay.dispose();
    scene.dispose();
  });
}
for (const heading of document.querySelectorAll('.season-hello-art')) greet(heading, reduced);
plantPanels(id => SEASONS[STOPS.find(stop => stop.id === id).season].plants.kinds);
start();
