// Connects the page (ScrollOverlay) to the scene (TreeScene), and runs the few small things around them.
import {startBar} from './bar.js';
import {LanternWeb} from './LanternWeb.js';
import {ScrollOverlay} from './ScrollOverlay.js';
import {greet} from './greeting.js';

export function open() {
  const root = document.documentElement;
  document.body.dataset.kept = '';
  const canvas = document.getElementById('season-canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 767px)');
  const storm = window.leafStorm, site = window.siteTier;

  let scene, frame = 0, last = 0, away = false;

  // The opening scene, chosen by the small script in the page's head: a seed falls, the tree grows,
  // then the name and buttons arrive. Scrolling, a key or Skip hurries it along.
  let reveal;
  const opened = root.classList.contains('season-opening') ? new Promise(resolve => {
    reveal = () => { root.classList.add('season-grown'); root.classList.remove('season-opening'); resolve(); };
  }) : null;
  function playOpening() {
    if (!opened) return;
    if (!root.classList.contains('season-opening') || scrollY > 4) return reveal();
    const skip = document.querySelector('.season-skip'), hurry = () => scene.skipOpening(), stop = new AbortController();
    const listen = {passive: true, signal: stop.signal};
    for (const type of ['wheel', 'touchmove', 'keydown', 'scroll']) addEventListener(type, hurry, listen);
    skip.addEventListener('click', hurry, listen);
    root.classList.add('season-growing');
    scene.startOpening({done: () => { stop.abort(); root.classList.remove('season-growing'); reveal(); }, name: () => reveal(), gust: () => storm.gust('summer')});
  }
  const overlay = new ScrollOverlay((position, now) => {
    if (!scene) return;
    scene.goTo(position, now);
    if (scene.still) paint();
  });

  function paint() {
    scene.update(0);
    scene.render();
  }

  // The page watches its own frame times and steps the quality down on machines that cannot keep up.
  const watch = site.watch();
  let half = false;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    // The slowest machines draw every other frame: steady and even beats fast and uneven.
    if ((site.level > 2 && !scene.opening || storm.falling) && (half = !half)) return;
    if (!scene.opening) watch(now - last);
    const delta = Math.min(scene.opening ? .2 : .05, (now - last) / 1000);
    last = now;
    scene.update(delta);
    scene.render();
  }
  document.addEventListener('tier-change', () => { if (scene) { scene.setQuality(site.level); if (!frame) paint(); } });

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!scene || away || document.hidden || storm.leaving) return;
    if (scene.still) return paint();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  async function start() {
    try {
      const picture = name => { const image = new Image(); image.src = new URL(`../assets/seasons/${name}.webp`, import.meta.url); return image.decode().then(() => image); };
      const [{TreeScene}, leaves, sprays, bark] = await Promise.all([import('./TreeScene.js'), picture('leaves-summer'), picture('sprays'), picture('bark')]);
      scene = new TreeScene(canvas, {
        level: site.level, mobile: narrow.matches, still: reduced.matches, art: {leaves, sprays, bark}
      });
    } catch (error) {
      // Without WebGL the page keeps a painted hill and sky, and all its content.
      console.info('Seasonal scene unavailable, using the static background.', error);
      root.classList.add('season-static');
      root.classList.remove('season-waiting');
      reveal?.();
      storm.release();
      return;
    }
    const {SceneTitle} = await import('./SceneTitle.js');
    scene.title = new SceneTitle(scene, document.querySelector('.season-name'));
    window.treeScene = scene;
    if (web) {
      const {LanternFestival} = await import('./LanternFestival.js');
      scene.festival = new LanternFestival(scene, web);
      web.attach(scene, scene.festival, paint);
    }
    await overlay.settled;
    scene.goTo(overlay.position, true);
    playOpening();
    paint();
    // Shown only now that a whole frame is there to see, words and picture together.
    root.classList.add('season-ready');
    root.classList.remove('season-waiting');
    requestAnimationFrame(() => storm.release());
    sync();

    let sized = 0;
    addEventListener('resize', () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => { if (away) return; scene.resize(); if (!frame) paint(); }); }, {passive: true});
    playWith();
    // Nothing needs drawing behind a full screen of leaves on the way out.
    for (const type of ['visibilitychange', 'leaf-covered', 'leaf-part']) document.addEventListener(type, sync);
    reduced.addEventListener('change', () => { scene.still = reduced.matches; sync(); });
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; root.classList.remove('season-ready'); });
    canvas.addEventListener('webglcontextrestored', () => { root.classList.add('season-ready'); scene.resize(); sync(); });
    addEventListener('pagehide', event => {
      if (event.persisted || away) return;
      cancelAnimationFrame(frame);
      overlay.dispose();
      scene.dispose();
    });
  }

  // The swing takes a push, and the snowmen notice you.
  function playWith() {
    const free = event => !event.target.closest?.('a, button, input, .scrap, .lantern-web, .bar, .vine');
    const seat = scene.landscape.seat, spot = seat.position.clone(), {camera} = scene;
    const near = event => { seat.getWorldPosition(spot); const p = spot.project(camera), dx = (p.x + 1) / 2 * scene.width - event.clientX, dy = (1 - p.y) / 2 * scene.height - event.clientY; return p.z < 1 && Math.abs(dx) < 62 && dy < 46 && dy > -80; };
    let over = false;
    addEventListener('pointermove', event => {
      if (away || scene.still || scene.opening || event.pointerType === 'touch') return;
      const open = free(event), swing = open && near(event), snow = root.dataset.at === 'contact' && scene.snowmen.touch(camera, scene.width, scene.height, event.clientX, event.clientY) && open;
      if (swing) scene.landscape.push(Math.max(-22, Math.min(22, event.movementX)) * .012);
      if (over !== (swing || snow)) root.classList.toggle('can-touch', over = swing || snow);
    }, {passive: true});
    addEventListener('click', event => {
      if (away || scene.still || scene.opening || !free(event)) return;
      if (near(event)) scene.landscape.push(scene.landscape.angle < 0 ? -1.3 : 1.3);
      else if (root.dataset.at === 'contact') scene.snowmen.touch(camera, scene.width, scene.height, event.clientX, event.clientY, true);
    });
  }

  startBar({drowsy: true});
  const arrived = Promise.all([opened, storm.clear]);
  arrived.then(() => { root.classList.add('season-greeting'); if (scene?.still) for (const wait of [30, 400]) setTimeout(() => { if (!away) paint(); }, wait); });
  for (const heading of document.querySelectorAll('.season-hello-art')) greet(heading, reduced, arrived);

  // The chosen lantern flares before the leaves come.
  document.addEventListener('leaf-leave', ({detail}) => {
    if (away || !web || reduced.matches || !detail.link.closest('.web-lantern, .note-open') || !root.classList.contains('season-ready')) return;
    web.leaving = web.index;
    detail.wait = 300;
  });
  addEventListener('pageshow', () => { if (web) web.leaving = -1; });

  // The line under the photo changes hands every few seconds.
  const role = document.getElementById('rotating-role'), roles = [role.textContent, 'AI & Data Engineering', 'Background in Electronics'];
  let turn = 0;
  setInterval(() => {
    if (away || reduced.matches || document.hidden || root.dataset.at !== 'about') return;
    role.animate([{opacity: 1, translate: '0 0'}, {opacity: 0, translate: '0 -7px'}], {duration: 240, easing: 'ease-in', fill: 'forwards'}).finished.then(() => {
      role.textContent = roles[turn = (turn + 1) % roles.length];
      role.animate([{opacity: 0, translate: '0 8px'}, {opacity: 1, translate: '0 0'}], {duration: 380, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'forwards'});
    });
  }, 3800);

  document.getElementById('copy-email').addEventListener('click', async () => {
    const status = document.getElementById('copy-status');
    try { await navigator.clipboard.writeText('alagu.karthik17@gmail.com'); status.textContent = 'Email copied'; }
    catch { status.textContent = 'Copy is unavailable here. The address is alagu.karthik17@gmail.com'; }
    setTimeout(() => { status.textContent = ''; }, 3200);
  });

  const lanterns = document.querySelector('.notes-projects');
  const web = window.lanternWeb = lanterns && new LanternWeb(lanterns, reduced);
  start();
  return {
    /** Put aside while another page is showing, then carried on from the same moment. */
    pause() { away = true; overlay.leave(); cancelAnimationFrame(frame); frame = 0; },
    async resume(url, y) {
      away = false; if (web) web.leaving = -1;
      root.classList.remove('season-waiting', 'is-gliding');
      if (scene) scene.resize();
      overlay.comeBack(url.hash, y);
      if (scene) { scene.goTo(overlay.position, true); paint(); }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      storm.release(); sync();
    }
  };
}
