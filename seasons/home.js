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
    scene.startOpening({done: () => { stop.abort(); root.classList.remove('season-growing'); reveal(); }, name: () => reveal()});
  }
  const overlay = new ScrollOverlay((position, now) => {
    if (!scene) return;
    scene.goTo(position, now);
    if (scene.still) paint();
  }, (stop, seconds) => { if (!scene) return .5; scene.travel(stop, seconds); return seconds; });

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

  // The swing can be pulled or pushed, birds keep their distance, and the snowmen notice you.
  function playWith() {
    const free = event => !event.target.closest?.('a, button, input, .scrap, .lantern-web, .bar, .vine');
    const {camera, landscape} = scene, {swing, seat} = landscape, at = seat.position.clone(), top = seat.position.clone();
    const onScreen = v => { v.project(camera); return [(v.x + 1) / 2 * scene.width, (1 - v.y) / 2 * scene.height, v.z]; };
    const seatAt = angle => { at.set(0, -Math.cos(angle) * landscape.drop, Math.sin(angle) * landscape.drop); swing.localToWorld(at); return onScreen(at); };
    // Anywhere along the ropes will do, and a good way round the seat.
    const near = event => {
      if (landscape.tuck > .1) return false;
      const [tx, ty, z] = onScreen(swing.getWorldPosition(top)), high = landscape.height; if (z > 1) return false;
      const along = angle => {
        const [x, y] = seatAt(angle), dx = x - tx, dy = y - ty, k = Math.min(1.15, Math.max(.25, ((event.clientX - tx) * dx + (event.clientY - ty) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(event.clientX - tx - dx * k, event.clientY - ty - dy * k) < (event.pointerType === 'mouse' ? 34 : 48) + 14 * k;
      };
      // While it swings, anywhere it passes through counts, so a quick click never misses.
      return along(landscape.angle) || high > .12 && [-1, -.6, -.2, .2, .6, 1].some(q => along(q * high));
    };
    // How far the seat moves on the screen for each radian: the hand and the seat stay together.
    const across = () => (seatAt(.3)[0] - seatAt(-.3)[0]) / .6;
    const idle = () => away || scene.still || scene.opening;
    let over = false, hand = null, scared = -9000;
    const point = yes => { if (over !== yes) root.classList.toggle('can-touch', over = yes); };
    addEventListener('pointermove', event => {
      if (idle()) return;
      if (hand?.id === event.pointerId) {
        const by = event.clientX - hand.x; if (Math.abs(by) > 4) hand.moved = true;
        landscape.grab(hand.from + by / hand.scale); event.preventDefault(); return;
      }
      if (event.pointerType === 'touch') return;
      scene.birds?.mind(event.clientX / scene.width * 2 - 1, 1 - event.clientY / scene.height * 2);
      const open = free(event);
      point(!event.buttons && open && (near(event) || root.dataset.at === 'contact' && scene.snowmen.touch(camera, scene.width, scene.height, event.clientX, event.clientY)));
    });
    addEventListener('pointerdown', event => {
      if (idle() || event.button || !free(event) || !near(event)) return;
      const scale = across(); hand = {id: event.pointerId, x: event.clientX, from: landscape.angle, scale: Math.abs(scale) < 30 ? 30 * Math.sign(scale || 1) : scale, moved: false};
      root.classList.add('is-holding');
      if (event.pointerType === 'mouse') event.preventDefault();
    });
    const release = event => {
      if (hand?.id !== event.pointerId) return;
      const {moved} = hand; hand = null; root.classList.remove('is-holding'); landscape.grab(null);
      if (!moved && event.type === 'pointerup') landscape.push();
      // A really good push shakes a bird out of the leaves.
      if (landscape.height > .7 && performance.now() - scared > 9000) { scared = performance.now(); scene.birds?.startle(swing.getWorldPosition(top).clone()); }
    };
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, release);
    addEventListener('click', event => { if (!idle() && free(event) && root.dataset.at === 'contact') scene.snowmen.touch(camera, scene.width, scene.height, event.clientX, event.clientY, true); });
  }

  startBar({hide: false});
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
