// The storm of leaves between pages. Loaded in the head, without defer, so a page that is arrived at
// through the storm is already covered by it on its first frame. Used by every page.
(() => {
  const root = document.documentElement, KEY = 'karthik:leaves', TAU = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const IN = 720, OUT = 900;
  // shape, the colour behind the leaves, then the leaves. The page you are going to decides.
  const KINDS = {
    summer: ['leaf', '#2c5a22', '#3d7a2c', '#579f38', '#7ab648', '#a3cf5e', '#2f6627'],
    spring: ['petal', '#e08aa6', '#f0a0ba', '#f9c2d1', '#ffe3ec', '#ec86a6', '#fff6f8'],
    autumn: ['maple', '#8c3414', '#a82c24', '#d95d24', '#e8a832', '#c4481f', '#f4c659'],
    winter: ['leaf', '#7f9dbb', '#a9c2d8', '#cfdfec', '#f4f9fd', '#8fabc6', '#e3edf5'],
    'outpost-07': ['star', '#1d183f', '#ffd86b', '#4a4096', '#7d70d6', '#fff0b8', '#332b72'],
    'machine-learning': ['petal', '#7a1f3b', '#a02643', '#d04f68', '#f2969c', '#8c2545', '#f8bfb4'],
    'road-safety': ['ginkgo', '#8a5a0c', '#c98a14', '#f2c044', '#ffdf86', '#a8700e', '#e5a92a'],
    'cloud-computing': ['leaf', '#8e3110', '#a53a14', '#e2683a', '#ffa26f', '#c94f22', '#ffc9a0'],
    'data-engineering': ['maple', '#7d400a', '#a85c14', '#cf7a28', '#f2a85a', '#8f4a0c', '#ffcd92'],
    'iot-sustainable-living': ['round', '#515610', '#767e1e', '#9fa732', '#d6cc58', '#5f6412', '#ece394'],
    'engineering-exploration': ['ginkgo', '#86311a', '#b84a26', '#d9683f', '#f29b74', '#9c3b1c', '#ffc09c'],
    internship: ['round', '#3c6b2a', '#4f8a36', '#86bb4e', '#c4dd6a', '#3f7d35', '#e6eba2']
  };
  const HOME = {'#about': 'spring', '#skills': 'spring', '#projects': 'autumn', '#contact': 'winter'};
  const slug = url => url.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  const kindOf = url => { const s = slug(url); return s === 'index' ? HOME[url.hash] || 'summer' : s === 'certificates' ? 'spring' : s === 'all-projects' ? 'autumn' : KINDS[s] ? s : 'summer'; };
  
  // ---- one leaf, drawn about the origin, a little under one unit long
  const SHAPES = {
    leaf(c) { c.moveTo(-.5, 0); c.bezierCurveTo(-.3, -.32, .16, -.34, .5, 0); c.bezierCurveTo(.16, .34, -.3, .32, -.5, 0); },
    round(c) { c.moveTo(-.44, 0); c.bezierCurveTo(-.4, -.44, .3, -.5, .47, -.02); c.bezierCurveTo(.3, .5, -.4, .44, -.44, 0); },
    petal(c) { c.moveTo(-.42, 0); c.bezierCurveTo(-.3, -.3, .2, -.5, .45, -.2); c.lineTo(.36, 0); c.lineTo(.45, .2); c.bezierCurveTo(.2, .5, -.3, .3, -.42, 0); },
    ginkgo(c) { c.moveTo(-.42, 0); c.bezierCurveTo(-.2, -.1, 0, -.5, .2, -.5); c.quadraticCurveTo(.42, -.34, .44, -.05); c.lineTo(.26, 0); c.lineTo(.44, .05); c.quadraticCurveTo(.42, .34, .2, .5); c.bezierCurveTo(0, .5, -.2, .1, -.42, 0); },
    maple(c) {
      const half = [[-.44, 0], [-.2, -.1], [-.33, -.3], [-.1, -.27], [-.08, -.5], [.08, -.33], [.24, -.4], [.21, -.18], [.36, -.14], [.5, 0]];
      half.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); half.slice(0, -1).reverse().forEach(([x, y]) => c.lineTo(x, -y));
    },
    star(c) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? .23 : .5; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }
  };
  const sprites = {};
  function paint(kind) {
    if (sprites[kind]) return sprites[kind];
    const [shape, , ...colors] = KINDS[kind], S = 128;
    const make = color => {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
      canvas.width = canvas.height = S;
      c.translate(S / 2, S / 2); c.scale(S * .97, S * .97);
      c.fillStyle = color; c.lineJoin = 'round'; c.beginPath(); SHAPES[shape](c); c.closePath(); c.fill();
      // Lit along one side, veined, with a small stalk.
      c.save(); c.clip();
      const g = c.createLinearGradient(0, -.45, .1, .45);
      g.addColorStop(0, 'rgba(255,255,235,.36)'); g.addColorStop(.48, 'rgba(255,255,235,.04)'); g.addColorStop(.52, 'rgba(30,14,0,.1)'); g.addColorStop(1, 'rgba(30,14,0,.3)');
      c.fillStyle = g; c.fillRect(-.6, -.6, 1.2, 1.2);
      if (shape !== 'star') {
        c.strokeStyle = 'rgba(40,20,0,.26)'; c.lineWidth = .016; c.lineCap = 'round'; c.beginPath(); c.moveTo(-.46, 0); c.lineTo(.42, 0);
        if (shape === 'ginkgo') for (let i = -4; i <= 4; i++) { c.moveTo(-.36, 0); c.quadraticCurveTo(0, i * .045, .34, i * .1); }
        else if (shape !== 'petal') for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { c.moveTo(-.28 + i * .17, 0); c.lineTo(-.12 + i * .17, s * (.22 - i * .025)); }
        c.stroke();
      }
      c.restore();
      if (shape !== 'star' && shape !== 'petal') { c.strokeStyle = 'rgba(70,36,8,.75)'; c.lineWidth = .02; c.beginPath(); c.moveTo(-.44, 0); c.lineTo(-.5, .03); c.stroke(); }
      return canvas;
    };
    const sharp = colors.map(make);
    // Scaled up from almost nothing: a cheap blur for the leaves right in front of the lens.
    const soft = sharp.map(leaf => { let from = leaf;
      for (const size of [14, 30, 64, 128]) {
        const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), edge = from === leaf ? 2 : 0;
        canvas.width = canvas.height = size; c.imageSmoothingQuality = 'high'; c.drawImage(from, edge, edge, size - edge * 2, size - edge * 2);
        from = canvas;
      }
      return from;
    });
    return sprites[kind] = {sharp, soft};
  }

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

  // ---- the storm: three wide drifts of leaves, painted once and then only slid across, with loose leaves
  // tumbling in front. Sliding is done by the graphics chip, so it keeps moving while a page is busy loading.
  let stage, drifts = [], loose = [], kind, phase = 'none', W, H;
  const prepared = {};
  function carpet(name) {
    if (prepared[name]) return prepared[name];
    const {sharp} = paint(name), S = 520, tile = document.createElement('canvas'), c = tile.getContext('2d');
    let seed = 4409; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    tile.width = tile.height = S;
    // A square of leaves whose edges meet, so it can be laid like a carpet.
    const step = 47, n = Math.round(S / step);
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = ((x + .5 * pass + random() * .7) * S / n) % S, py = ((y + .5 * pass + random() * .7) * S / n) % S, size = 74 + random() * 46, turn = random() * TAU, tip = .66 + random() * .34, leaf = sharp[Math.floor(random() * 5)];
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (px + ox < -size || px + ox > S + size || py + oy < -size || py + oy > S + size) continue;
        c.setTransform(Math.cos(turn) * size, Math.sin(turn) * size, -Math.sin(turn) * size * tip, Math.cos(turn) * size * tip, px + ox, py + oy); c.drawImage(leaf, -.5, -.5, 1, 1);
      }
    }
    return prepared[name] = tile;
  }
  function gather(name) {
    stage?.remove();
    kind = name; W = innerWidth; H = innerHeight;
    stage = document.createElement('div');
    stage.setAttribute('aria-hidden', 'true');
    stage.style.cssText = `position:fixed;inset:0;z-index:2147483000;overflow:hidden;contain:strict;pointer-events:none`;
    const {sharp, soft} = paint(name), tile = carpet(name), small = W < 768, scale = [1, .85, .62, .5][tier], many = tier > 1 ? 2 : 3;
    let seed = 20011; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const back = document.createElement('i'); back.style.cssText = `position:absolute;inset:0;background:${KINDS[name][1]}`; stage.append(back);
    drifts = Array.from({length: many}, (_, k) => {
      // Solid across the middle, with leaves thinning out ahead of it and behind it.
      const edge = W * (small ? .7 : .42), wide = W * 1.14 + edge * 2, tall = H * 1.16, canvas = document.createElement('canvas'), c = canvas.getContext('2d'), z = (small ? .72 : 1) * (.86 + k * .22);
      canvas.width = Math.ceil(wide * scale); canvas.height = Math.ceil(tall * scale);
      canvas.style.cssText = `position:absolute;left:${-edge - W * .07}px;top:${-H * .08}px;width:${wide}px;height:${tall}px;max-width:none;will-change:transform`;
      const pattern = c.createPattern(tile, 'repeat'), x0 = edge + (k - 1) * 34, x1 = wide - edge - (k - 1) * 58;
      c.setTransform(scale, 0, 0, scale, 0, 0);
      // The solid part ends in a ragged line, cut along where leaves will cover the cut.
      c.save(); c.beginPath(); c.moveTo(x0, 0);
      for (let y = 0; y <= tall + 60; y += 60) c.lineTo(x1 + (random() - .5) * 90, y);
      for (let y = tall + 60; y >= -60; y -= 60) c.lineTo(x0 + (random() - .5) * 90, y);
      c.clip(); c.translate(k * 173, k * 97); c.rotate(k * .4); c.scale(z, z); c.fillStyle = pattern;
      const far = (wide + tall) / z; c.fillRect(-far, -far, far * 2, far * 2); c.restore();
      const drop = (x, y, size, tip) => { const turn = random() * TAU, cos = Math.cos(turn) * size * scale, sin = Math.sin(turn) * size * scale; c.setTransform(cos, sin, -sin * tip, cos * tip, x * scale, y * scale); c.drawImage(sharp[Math.floor(random() * 5)], -.5, -.5, 1, 1); };
      // Leaves overlap the cut in a loose fringe, so there is never a straight edge.
      for (const side of [x0, x1]) for (let y = -20; y < tall + 40; y += 17 * z) drop(side + (random() + random() - 1) * 170 * z + (side === x0 ? 20 : -20), y + random() * 20, (70 + random() * 56) * z, .55 + random() * .45);
      const count = Math.round((small ? 70 : 150) * [1, .8, .55, .4][tier]);
      for (let i = 0; i < count; i++) for (const side of [-1, 1]) {
        const away = Math.pow(random(), 1.9), x = side < 0 ? x0 + 46 - away * (edge + 20) : x1 - 46 + away * (edge + 20), size = (52 + random() * 62) * z * (1 - away * .35);
        drop(x, random() * tall, size, .4 + random() * .6);
      }
      stage.append(canvas);
      return {canvas, reach: W * 1.07 + edge * 2 + 30, lean: [-2.2, 1.6, -1][k], late: k * .09};
    });
    loose = Array.from({length: Math.round((small ? 18 : 42) * [1, .7, .35, 0][tier])}, (_, i) => {
      const near = i % 4 === 0, size = near ? (small ? 90 : 170) + random() * (small ? 80 : 190) : 34 + random() * 60, leaf = (near ? soft : sharp)[i % 5], canvas = document.createElement('canvas');
      canvas.width = canvas.height = near ? 96 : 80; canvas.getContext('2d').drawImage(leaf, 0, 0, canvas.width, canvas.height);
      canvas.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;will-change:transform;opacity:0`;
      stage.append(canvas);
      return {canvas, size, x: random() * W, y: random() * H, lift: (random() - .5) * H * .6, turn: random() * 360, spin: (random() < .5 ? -1 : 1) * (240 + random() * 420), late: random(), axis: random()};
    });
    root.append(stage);
    return {back};
  }
  let parts;
  const fly = (el, frames, options) => el.animate(frames, {fill: 'both', ...options});
  const tumble = (l, from, to) => {
    // Three points on a curve, turning over as it goes.
    const at = (k, x, y) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(l.turn + l.spin * k).toFixed(0)}deg) rotateX(${(k * 420 * (l.axis - .3)).toFixed(0)}deg)`, h = l.size / 2;
    return [0, .35, .7, 1].map(k => ({transform: at(k, from + (to - from) * k - h, l.y + l.lift * (k - .5) + Math.sin(k * 5 + l.axis * 6) * 34 - h), offset: k}));
  };
  function blowIn() {
    fly(parts.back, [{opacity: 0}, {opacity: 0, offset: .8}, {opacity: 1}], {duration: IN});
    const last = drifts.map(d => fly(d.canvas, [{transform: `translate3d(${-d.reach}px,${H * .05}px,0) rotate(${d.lean}deg)`}, {transform: 'translate3d(0,0,0) rotate(0deg)'}], {duration: IN * (1 - d.late), delay: IN * d.late, easing: 'cubic-bezier(.3, .3, .25, 1)'}));
    for (const l of loose) { l.canvas.style.opacity = 1; fly(l.canvas, tumble(l, -l.size, W + l.size), {duration: IN * (.75 + l.late * .4), delay: l.late * IN * .45, easing: 'linear'}); }
    return Promise.all(last.map(a => a.finished));
  }
  function rustle() {
    drifts.forEach((d, i) => { const way = i % 2 ? 1 : -1; d.canvas.animate([{transform: 'translate3d(0,0,0) rotate(0deg)'}, {transform: `translate3d(${way * 9}px,${5 - i * 4}px,0) rotate(${way * .35}deg)`}], {duration: 1500 + i * 400, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', fill: 'both'}); });
  }
  function blowOut() {
    fly(parts.back, [{opacity: 1}, {opacity: 0}], {duration: 170});
    drifts.forEach((d, i) => fly(d.canvas, [{transform: getComputedStyle(d.canvas).transform}, {transform: `translate3d(${d.reach}px,${-H * .06}px,0) rotate(${-d.lean}deg)`}], {duration: OUT * (.8 + i * .1), delay: (drifts.length - 1 - i) * 55, easing: 'cubic-bezier(.45, .02, .75, .75)'}));
    const flights = loose.map(l => { l.canvas.style.opacity = 1; return fly(l.canvas, tumble(l, l.x * .5 - W * .35, W + l.size), {duration: OUT * (.8 + l.late * .7), delay: l.late * 260, easing: 'cubic-bezier(.4, .2, .8, .9)'}).finished; });
    return Promise.all([...flights, new Promise(resolve => setTimeout(resolve, OUT + 120))]);
  }
  const clearStage = () => { stage?.remove(); stage = null; drifts = []; loose = []; phase = 'none'; };

  let parted, isParted = false, gone = false;
  const clear = new Promise(resolve => { parted = () => { isParted = true; root.classList.remove('is-covered'); root.classList.add('is-parted'); resolve(); }; });
  const storm = window.leafStorm = {
    /** Resolves once the page can be seen: at once, or as the leaves start to thin. */
    clear, paint,
    get covering() { return phase === 'covering'; },
    /** True once this page is hidden for good, on its way to the next. */
    get leaving() { return phase === 'covering' && gone; },
    /** The page calls this when it has something to show. */
    release() {
      if (phase === 'covering') { phase = 'parting'; gone = false; document.dispatchEvent(new Event('leaf-part')); const mine = stage; blowOut().then(() => { if (stage === mine) clearStage(); }); setTimeout(parted, OUT * .32); }
      else if (!isParted) parted();
    },
    /** Paints a kind of leaf ahead of time, while nothing else is happening. */
    prepare(name) { if (!reduced.matches && KINDS[name]) (window.requestIdleCallback || setTimeout)(() => carpet(name)); },
    /** Blows across and then follows the address. */
    leave(url, name = kindOf(url)) {
      if (phase === 'leaving') return;
      const go = () => { try { sessionStorage.setItem(KEY, JSON.stringify({url: url.href, kind: name, time: Date.now()})); } catch {} location.href = url.href; };
      if (reduced.matches) { root.style.transition = 'opacity .16s'; root.style.opacity = 0; setTimeout(go, 170); setTimeout(() => { root.style.opacity = ''; }, 3000); return; }
      phase = 'leaving'; gone = true;
      parts = gather(name); stage.style.pointerEvents = 'auto';
      blowIn().then(() => { phase = 'covering'; document.dispatchEvent(new Event('leaf-covered')); rustle(); go(); setTimeout(() => { if (phase === 'covering' && !document.hidden) storm.release(); }, 7000); });
    },
    /** A few loose leaves past the lens, for the opening scene. */
    gust(name) {
      if (phase !== 'none' || reduced.matches || tier > 2) return;
      phase = 'gust'; gather(name); stage.firstChild.remove(); for (const d of drifts) d.canvas.remove();
      const mine = stage;
      Promise.all(loose.map(l => { l.canvas.style.opacity = 1; return fly(l.canvas, tumble(l, -l.size, W + l.size), {duration: 1150 + l.axis * 500, delay: l.late * 700, easing: 'linear'}).finished; })).then(() => { if (stage === mine) clearStage(); });
    }
  };

  // ---- arriving
  let note;
  try { note = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); localStorage.removeItem('karthik-beige-theme'); } catch {}
  const arrival = performance.getEntriesByType('navigation')[0]?.type;
  const bare = url => url.split('#')[0];
  if (!reduced.matches && (note && bare(note.url) === bare(location.href) && Date.now() - note.time < 15000 && arrival !== 'reload' || arrival === 'back_forward')) {
    root.classList.add('is-covered');
    parts = gather(KINDS[note?.kind] && arrival !== 'back_forward' ? note.kind : kindOf(location));
    phase = 'covering'; rustle();
    // Whatever happens, never leave anyone looking at leaves.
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
  // Fetch the next page, and paint its leaves, while the pointer is still on its way.
  const fetched = new Set();
  const ahead = event => {
    const link = event.target.closest?.('a[href]'), url = inside(link);
    if (!url) return;
    storm.prepare(kindOf(url));
    if (fetched.has(url.pathname) || site.lean) return;
    fetched.add(url.pathname);
    document.head.append(Object.assign(document.createElement('link'), {rel: 'prefetch', href: bare(url.href)}));
  };
  for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, ahead, {passive: true});
})();
