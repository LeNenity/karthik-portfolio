// Falling leaves between pages. Loaded in the head, without defer, so a page that is arrived at through
// them is already covered on its first frame. Used by every page.
//
// The fall never stops: a curtain comes down from the top, keeps falling while the next page is put in
// place behind it (see main.js), then runs off the bottom. Every part is painted once and then only moved by
// the graphics chip, so it keeps its pace however busy the page is.
(() => {
  const root = document.documentElement, KEY = 'karthik:leaves', TAU = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const IN = 780, OUT = 900, base = new URL('../', document.currentScript.src);
  // The colour in the gaps, then colours for a plain leaf, used only if the painted ones have not arrived.
  const KINDS = {
    summer: ['#23501c', '#3d7a2c', '#579f38', '#7ab648', '#a3cf5e'],
    spring: ['#e58aa8', '#f0a0ba', '#f9c2d1', '#ffe3ec', '#ec86a6'],
    autumn: ['#6f2a10', '#a82c24', '#d95d24', '#e8a832', '#c4481f'],
    winter: ['#6f8fae', '#a9c2d8', '#cfdfec', '#f4f9fd', '#8fabc6']
  };
  const HOME = {'#about': 'spring', '#skills': 'spring', '#projects': 'autumn', '#contact': 'winter'};
  const PAGES = {certificates: 'spring', 'cloud-computing': 'spring', internship: 'summer', 'iot-sustainable-living': 'summer', index: 'summer'};
  const slug = url => url.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  const kindOf = url => slug(url) === 'index' && HOME[url.hash] || PAGES[slug(url)] || 'autumn';

  // ---- the leaves: eight kinds a season, painted on both sides (assets/seasons/leaves-*.webp)
  const CELL = 224, sheets = {}, sprites = {};
  const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  /** Fetches a season's leaves ahead of time. */
  function load(kind) {
    return sheets[kind] ||= new Promise(resolve => { const image = new Image(); image.decoding = 'async'; image.src = new URL(`assets/seasons/leaves-${kind}.webp`, base); image.decode().then(() => { sprites[kind] = cut(kind, image); resolve(); }, resolve); });
  }
  const canvasOf = (w, h = w) => Object.assign(document.createElement('canvas'), {width: Math.ceil(w), height: Math.ceil(h)});
  function cut(kind, image) {
    const S = 176, sides = [[], []];
    for (let side = 0; side < 2; side++) for (let i = 0; i < 8; i++) { const leaf = canvasOf(S), c = leaf.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(image, i * CELL, side * CELL, CELL, CELL, 0, 0, S, S); sides[side].push(leaf); }
    return finish(sides[0], sides[1]);
  }
  function plain(kind) {
    const colors = KINDS[kind].slice(1);
    const make = color => { const leaf = canvasOf(96), c = leaf.getContext('2d'); c.translate(48, 48); c.fillStyle = color; c.beginPath(); c.moveTo(0, -44); c.bezierCurveTo(34, -20, 30, 24, 0, 42); c.bezierCurveTo(-30, 24, -34, -20, 0, -44); c.fill(); c.strokeStyle = 'rgba(255,255,225,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 46); c.lineTo(0, -36); c.stroke(); return leaf; };
    const faces = Array.from({length: 8}, (_, i) => make(colors[i % 4])); return finish(faces, faces);
  }
  function finish(front, back) {
    // The same leaves with a soft shadow for the thick of the curtain, and out of focus for close to the eye.
    const shaded = front.map(leaf => { const canvas = canvasOf(leaf.width * 1.16), c = canvas.getContext('2d'), pad = leaf.width * .08; c.shadowColor = 'rgba(20,8,0,.5)'; c.shadowBlur = pad * .9; c.shadowOffsetY = pad * .45; c.drawImage(leaf, pad, pad); return canvas; });
    const soft = front.map(leaf => { let from = leaf; for (const size of [22, 48, 96, 176]) { const canvas = canvasOf(size), c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(from, size * .05, size * .05, size * .9, size * .9); from = canvas; } return from; });
    return {front, back, shaded, soft, sharp: front};
  }
  const paint = kind => sprites[kind] || (sprites[`plain ${kind}`] ||= plain(kind));

  // ---- how much this device can take: 0 full, 1 balanced, 2 light, 3 bare. It only ever goes down, and
  // the next page starts from what the last one learned.
  const net = navigator.connection || {}, cores = navigator.hardwareConcurrency || 8, memory = navigator.deviceMemory || 8;
  let tier = memory <= 1 || cores <= 1 ? 3 : memory <= 2 || cores <= 2 ? 2 : memory <= 4 || cores <= 4 ? 1 : 0;
  try { tier = Math.max(tier, Number(sessionStorage.getItem('karthik:tier')) || 0); } catch {}
  root.dataset.tier = tier;
  const site = window.siteTier = {
    get level() { return tier; },
    get lean() { return !!net.saveData || /2g/.test(net.effectiveType || ''); },
    /** Pixels per CSS pixel worth drawing at. */
    ratio(max) { return Math.min(devicePixelRatio || 1, [max, Math.min(max, 1.25), 1, .75][tier]); },
    lower() {
      if (tier > 2) return;
      root.dataset.tier = ++tier;
      try { sessionStorage.setItem('karthik:tier', tier); } catch {}
      document.dispatchEvent(new Event('tier-change'));
    },
    /** Feed it frame times; it steps down after about two poor seconds. */
    watch() {
      let seen = 0, slow = 0;
      return ms => {
        if (ms > 250) { seen = Math.min(seen, 20); return; }
        if (++seen <= 24) return;
        if (ms > (tier > 1 ? 45 : 25)) slow++;
        if (seen < 110) return;
        if (slow > 38) this.lower();
        seen = slow = 0;
      };
    }
  };

  // ---- the curtain. A box as tall as the screen, full of leaves that never stop falling, with loose
  // leaves thinning out below it and above it. The box itself comes down once and leaves once.
  let stage = null, parts = null, phase = 'none', W, H;
  const carpets = {};
  const put = (c, image, x, y, size, turn, tip = 1) => { const cos = Math.cos(turn) * size, sin = Math.sin(turn) * size; c.setTransform(c.k * cos, c.k * sin, -c.k * sin * tip, c.k * cos * tip, c.k * x, c.k * y); c.drawImage(image, -.5, -.5, 1, 1); };
  /** A square of leaves whose edges meet, so it can be laid like a carpet. */
  function carpet(kind, size, step, big, name) {
    const set = paint(kind), key = `${name}${kind}${sprites[kind] ? '' : ' plain'}`;
    if (carpets[key]) return carpets[key];
    const tile = canvasOf(size), c = tile.getContext('2d'), r = random(name === 'back' ? 4409 : 911), n = Math.round(size / step), all = []; c.k = 1;
    for (let pass = 0; pass < (name === 'back' ? 2 : 1); pass++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) all.push([((x + .5 * pass + r() * .8) * size / n) % size, ((y + .5 * pass + r() * .8) * size / n) % size, big * (.75 + r() * .55), r() * TAU, .6 + r() * .4, set.shaded[Math.floor(r() * 8)], pass]);
    if (name === 'back') { c.fillStyle = KINDS[kind][0]; c.fillRect(0, 0, size, size); }
    for (const [x, y, s, turn, tip, leaf] of all) for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) if (x + ox > -s && x + ox < size + s && y + oy > -s && y + oy < size + s) put(c, leaf, x + ox, y + oy, s, turn, tip);
    return carpets[key] = tile;
  }
  function build(kind) {
    W = innerWidth; H = innerHeight;
    const set = paint(kind), small = W < 768, scale = Math.min(1, [1, .85, .6, .5][tier], Math.sqrt(2.6e6 / (W * H))), r = random(20011), edge = Math.min(620, H * .62), pad = 90;
    const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:hidden;contain:strict;pointer-events:none';
    const curtain = document.createElement('div'); curtain.style.cssText = `position:absolute;left:0;right:0;top:${-pad}px;height:${H + pad * 2}px;will-change:transform`;
    const inner = document.createElement('div'); inner.style.cssText = `position:absolute;inset:0;overflow:hidden;background:${KINDS[kind][0]}`;
    curtain.append(inner); box.append(curtain);
    const layers = [];
    const lay = (tile, period, seconds) => {
      const high = H + pad * 2 + period, canvas = canvasOf(W * scale, high * scale), c = canvas.getContext('2d');
      canvas.style.cssText = `position:absolute;left:0;top:${-period}px;width:${W}px;height:${high}px;max-width:none;will-change:transform`;
      c.scale(scale * period / tile.width, scale * period / tile.width); c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(0, 0, W * tile.width / period + 2, high * tile.width / period + 2);
      inner.append(canvas); layers.push({canvas, period, seconds});
    };
    const k = small ? .72 : 1;
    lay(carpet(kind, 640, 54, 126, 'back'), 640 * k, 1.3);
    if (tier < 2) lay(carpet(kind, 900, 225, 190, 'front'), 900 * k, 1.24);
    // Leaves thin out ahead of the curtain and behind it. They also cover the straight edges of the box.
    for (const below of [true, false]) {
      const high = edge + 170, canvas = canvasOf(W * scale, high * scale), c = canvas.getContext('2d'), area = W * edge / 1e6; c.k = scale;
      canvas.style.cssText = `position:absolute;left:0;${below ? 'bottom' : 'top'}:${-edge}px;width:${W}px;height:${high}px;max-width:none`;
      const at = d => below ? 170 + d : high - 170 - d, crest = x => .62 + .38 * Math.sin(x / W * 5.1 + (below ? .6 : 2.4)) + .24 * Math.sin(x / W * 13 + 1), drop = (d, s) => { const x = r() * (W + 80) - 40; put(c, set.shaded[Math.floor(r() * 8)], x, at(Math.min(edge - 60, d * Math.max(.3, crest(x)))), s * k, r() * TAU, .5 + r() * .5); };
      const loose = Math.round(330 * area * [1, .85, .6, .5][tier] / (k * k));
      for (let i = 0; i < loose; i++) drop(Math.pow(r(), 2.1) * (edge - 50), 60 + r() * 80);
      for (const row of [66, 34, -84, 8, -44, -18]) for (let x = -30; x < W + 40; x += 40 * k) put(c, set.shaded[Math.floor(r() * 8)], x + r() * 40, at(row * (row > 0 ? .5 + crest(x) * .8 : 1) + (r() - .5) * 44), (100 + r() * 50) * k, r() * TAU, .65 + r() * .35);
      curtain.append(canvas);
    }
    // Loose leaves, each falling its own way: far and small, near and turning over, and a few right by the eye.
    const flock = [], face = (image, size, back) => { const canvas = canvasOf(image.width); canvas.getContext('2d').drawImage(image, 0, 0); canvas.style.cssText = `position:absolute;inset:0;width:${size}px;height:${size}px;backface-visibility:hidden;-webkit-backface-visibility:hidden${back ? ';transform:rotateY(180deg)' : ''}`; return canvas; };
    const many = [26, 18, 9, 0][tier] * (small ? .5 : 1);
    for (let i = 0; i < many; i++) {
      const near = i % 6 === 5, far = !near && i % 2, size = (near ? 230 + r() * 170 : far ? 30 + r() * 22 : 62 + r() * 48) * (small ? .7 : 1), n = Math.floor(r() * 8), leaf = document.createElement('div');
      leaf.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;will-change:transform;transform-style:preserve-3d;transform:translate3d(0,-900px,0)`;
      leaf.append(face((near ? set.soft : set.front)[n], size)); if (!near) leaf.append(face(set.back[n], size, true)); else leaf.firstChild.style.backfaceVisibility = leaf.firstChild.style.webkitBackfaceVisibility = 'visible';
      box.append(leaf); flock.push({leaf, size, near, far, x: (i + r()) / many * W * 1.1 - W * .05, sway: (near ? 60 : 40 + r() * 90), beat: 1 + r() * 1.3, start: r() * TAU, turn: r() * 360, flip: (r() < .5 ? -1 : 1) * (near ? 40 : 300 + r() * 420), lean: r() * TAU, time: near ? 1050 + r() * 300 : far ? 2300 + r() * 700 : 1450 + r() * 600, wait: r()});
    }
    return {box, curtain, layers, flock, edge, pad, kind, wide: W, high: H};
  }
  const forever = {iterations: Infinity, easing: 'linear'};
  // One fall: down at a steady pace, side to side, leaning into each turn and rolling over.
  const falling = l => Array.from({length: 15}, (_, i) => { const k = i / 14, a = l.start + k * TAU * l.beat, x = l.x + Math.sin(a) * l.sway - l.size / 2, y = -l.size * 1.3 + (H + l.size * 2.6) * (k + Math.sin(a * 2) * .012); return {transform: `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) perspective(900px) rotateZ(${(l.turn + Math.cos(a) * 34).toFixed(1)}deg) rotate3d(${Math.cos(l.lean).toFixed(2)},${Math.sin(l.lean).toFixed(2)},0,${(l.flip * k + Math.sin(a) * 30).toFixed(1)}deg)`}; });
  const loosen = (flock, spread) => flock.map(l => l.leaf.animate(falling(l), {duration: l.time, delay: l.wait * spread, fill: 'backwards', ...forever}));
  const settle = animation => { const {duration, delay} = animation.effect.getComputedTiming(), past = Math.max(0, (animation.currentTime || 0) - delay); animation.effect.updateTiming({iterations: Math.floor(past / duration) + 1, fill: 'both'}); return animation.finished.catch(() => {}); };

  /** Starts the fall. With `full` the screen is covered from the first frame. */
  function fall(kind, full) {
    clearStage();
    const ready = spare && spare.kind === kind && spare.wide === innerWidth && spare.high === innerHeight ? spare : null;
    parts = ready || build(kind); if (ready) { W = parts.wide; H = parts.high; } spare = null;
    stage = parts.box; stage.style.visibility = ''; if (!stage.isConnected) root.append(stage);
    for (const {canvas, period, seconds} of parts.layers) canvas.animate([{transform: 'translate3d(0,0,0)'}, {transform: `translate3d(0,${period}px,0)`}], {duration: seconds * 1000, ...forever});
    parts.loose = loosen(parts.flock, full ? 0 : 420);
    if (full) return Promise.resolve();
    const way = H + parts.pad * 2 + parts.edge;
    return parts.curtain.animate([{transform: `translate3d(0,${-way}px,0)`}, {transform: 'translate3d(0,0,0)'}], {duration: IN, delay: 60, easing: 'cubic-bezier(.22,.42,.5,1)', fill: 'both'}).finished;
  }
  function lift() {
    const way = H + parts.pad * 2 + parts.edge;
    const down = parts.curtain.animate([{transform: 'translate3d(0,0,0)'}, {transform: `translate3d(0,${way}px,0)`}], {duration: OUT, easing: 'cubic-bezier(.42,0,.74,.62)', fill: 'both'}).finished;
    return Promise.all([down, ...parts.loose.map(settle)]);
  }
  const clearStage = () => { stage?.remove(); stage = null; parts = null; phase = 'none'; };

  // Built while the pointer is still on its way to the link, so a click starts the fall at once.
  let spare = null, sparing = 0;
  async function prepare(kind) {
    if (reduced.matches || !KINDS[kind]) return;
    await load(kind);
    if (phase !== 'none' || spare?.kind === kind && spare.wide === innerWidth && spare.high === innerHeight) return;
    spare?.box.remove(); spare = build(kind); spare.box.style.visibility = 'hidden'; root.append(spare.box);
    clearTimeout(sparing); sparing = setTimeout(() => { if (spare) { spare.box.remove(); spare = null; } }, 20000);
  }

  let parted, isParted = false, gone = false, travelling = 0, clear;
  const shut = () => { isParted = false; root.classList.remove('is-parted'); clear = new Promise(resolve => { parted = () => { if (isParted) return; isParted = true; root.classList.remove('is-covered'); root.classList.add('is-parted'); resolve(); }; }); };
  shut();
  const storm = window.leafStorm = {
    paint, load, prepare, kindOf,
    /** Resolves once the page can be seen: at once, or as the leaves start to thin. */
    get clear() { return clear; },
    get covering() { return phase === 'covering'; },
    get falling() { return phase === 'falling'; },
    /** True once this page is hidden for good, on its way to the next. */
    get leaving() { return phase === 'covering' && gone; },
    /** Set by main.js: puts the next page in place behind the leaves. Without it the browser loads the page. */
    travel: null,
    /** The page calls this when it has something to show. */
    release() {
      if (phase === 'covering') { phase = 'parting'; gone = false; clearTimeout(travelling); document.dispatchEvent(new Event('leaf-part')); const mine = stage; lift().then(() => { if (stage === mine) clearStage(); }); setTimeout(parted, OUT * .5); }
      else if (!isParted && phase === 'none') parted();
    },
    /** Lets the leaves fall and goes to the address behind them. */
    leave(url, options = {}) {
      if (phase === 'falling' || phase === 'covering') return false;
      const kind = options.kind || kindOf(url), note = () => { try { sessionStorage.setItem(KEY, JSON.stringify({url: url.href, kind, time: Date.now()})); } catch {} };
      const go = () => { note(); location.href = url.href; };
      if (reduced.matches) { root.style.transition = 'opacity .16s'; root.style.opacity = 0; setTimeout(go, 170); setTimeout(() => { root.style.opacity = ''; }, 3000); return true; }
      const down = fall(kind); phase = 'falling'; gone = true; stage.style.pointerEvents = 'auto';
      const next = storm.travel?.(url, options);
      down.then(async () => {
        phase = 'covering'; document.dispatchEvent(new Event('leaf-covered'));
        // Whatever happens, never leave anyone looking at leaves.
        travelling = setTimeout(() => { if (phase === 'covering' && !document.hidden) { parted(); storm.release(); } }, 9000);
        const enter = await next;
        if (!enter) return go();
        shut(); root.classList.add('is-covered');
        try { await enter(); } catch (error) { console.info('Loading the page the usual way.', error); go(); }
      });
      return true;
    },
    /** A few loose leaves past the eye, for the opening scene. */
    async gust(kind) {
      if (phase !== 'none' || reduced.matches || tier > 2) return;
      await load(kind); if (phase !== 'none') return;
      phase = 'gust'; parts = build(kind); stage = parts.box; parts.curtain.remove(); root.append(stage);
      const mine = stage; Promise.all(loosen(parts.flock, 900).map(settle)).then(() => { if (stage === mine) clearStage(); });
    }
  };

  // ---- arriving by a full page load
  let note;
  try { note = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); localStorage.removeItem('karthik-beige-theme'); } catch {}
  const arrival = performance.getEntriesByType('navigation')[0]?.type, bare = url => url.split('#')[0];
  if (!reduced.matches && (note && bare(note.url) === bare(location.href) && Date.now() - note.time < 15000 && arrival !== 'reload' || arrival === 'back_forward')) {
    root.classList.add('is-covered');
    fall(KINDS[note?.kind] && arrival !== 'back_forward' ? note.kind : kindOf(location), true); phase = 'covering';
    setTimeout(() => storm.release(), 8000);
  }
  // Coming back to a page the browser kept: it is still covered from when you left it.
  addEventListener('pageshow', event => { if (event.persisted && phase !== 'none') { phase = 'covering'; storm.release(); } });

  // ---- leaving
  const inside = link => {
    if (!link || link.target && link.target !== '_self' || link.hasAttribute('download')) return null;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/(\/|\.html)$/.test(url.pathname) || bare(url.href) === bare(location.href)) return null;
    return url;
  };
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]'), url = inside(link);
    if (!url) return;
    event.preventDefault();
    // A page can ask for a moment first, for example to let a lantern flare up.
    const detail = {link, wait: 0};
    document.dispatchEvent(new CustomEvent('leaf-leave', {detail}));
    setTimeout(() => storm.leave(url), reduced.matches ? 0 : detail.wait);
  });
  const ahead = event => { const url = inside(event.target.closest?.('a[href]')); if (!url) return; prepare(kindOf(url)); if (!site.lean) storm.fetchAhead?.(url); };
  for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, ahead, {passive: true});
  // The leaves for the pages linked from here, once this page has settled.
  addEventListener('load', () => setTimeout(() => { if (!reduced.matches && !site.lean) for (const kind of new Set([...document.links].map(inside).filter(Boolean).map(kindOf))) load(kind); }, 2500));
})();
