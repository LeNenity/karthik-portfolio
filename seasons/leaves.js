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
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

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

  let canvas, c, W, H, flock, kind, phase = 'none', frame = 0, began = 0, onEnd;
  // The same viewport always gives the same storm, so the one that leaves a page meets the one that arrives.
  function gather(name) {
    kind = name;
    let seed = 20011;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const small = W < 768, weak = (navigator.hardwareConcurrency || 8) <= 4;
    flock = [];
    const add = (x, y, size, layer) => flock.push({x, y, size, layer, n: Math.floor(random() * 5), turn: random() * TAU, spin: (random() - .5) * 9, tip: .72 + random() * .28, roll: random() * TAU, lift: (random() - .5) * H * .5, late: random(), wave: random() * TAU});
    const far = (small ? 150 : 620) * (weak ? .5 : 1);
    for (let i = 0; i < far; i++) add(random() * W, random() * H, 15 + random() * 24, 0);
    const step = (small ? 58 : 60) * (weak ? 1.25 : 1);
    for (let layer = 0; layer < 2; layer++) for (let y = -step * .4 * layer; y < H + step; y += step * .86) for (let x = -step * .5 * layer; x < W + step; x += step) add(x + (random() - .5) * step * .55, y + (random() - .5) * step * .55, step * (2 + random() * .85), 1);
    for (let i = 0; i < 120; i++) add(random() * W, random() * H, 26 + random() * 40, 1);
    for (let i = 0; i < (small ? 9 : 22); i++) add(random() * W, random() * H, (small ? 130 : 230) + random() * (small ? 110 : 260), 2);
  }
  function stage() {
    canvas?.remove();
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none;margin:0;max-width:none';
    W = innerWidth; H = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, W < 768 ? 1.6 : 1.25);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    c = canvas.getContext('2d');
    c.scale(ratio, ratio);
    root.append(canvas);
  }

  // way: -1 blowing in, 0 covering, 1 blowing out. k runs from 0 to 1, rustle is seconds spent waiting.
  function draw(way, k, rustle = 0) {
    const {sharp, soft} = paint(kind), ratio = canvas.width / W;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, W, H);
    const back = way < 0 ? clamp((k - .86) / .14) : way > 0 ? 1 - clamp(k / .1) : 1;
    if (back) { c.globalAlpha = back; c.fillStyle = KINDS[kind][1]; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    const calm = Math.min(1, rustle);
    for (const l of flock) {
      const across = clamp(l.x / W);
      // Leaves with the farthest to go set off first; on the way out the left side clears first.
      const wait = way < 0 ? (1 - across) * .26 + (l.layer === 0 ? l.late * l.late * .2 : l.late * .24) : across * .22 + l.late * l.late * .34;
      const t = clamp((k - wait) / (1 - (way < 0 ? .5 : .56))), gone = way < 0 ? Math.pow(1 - t, 1.9) : way > 0 ? Math.pow(t, 1.9) : 0;
      const reach = W + l.size * 2.4 + 40, x = l.x + way * gone * reach;
      if (x < -l.size || x > W + l.size) continue;
      const y = l.y + l.lift * gone * (way < 0 ? 1 : .8) + Math.sin(gone * 5 + l.wave) * 26 * Math.min(1, gone * 3) + Math.sin(rustle * 2.4 + l.wave) * 3 * calm;
      const turn = l.turn + way * gone * l.spin + Math.sin(rustle * 2 + l.wave) * .09 * calm, tip = gone ? l.tip + (Math.cos(gone * 9 + l.roll) - l.tip) * Math.min(1, gone * 4) : l.tip;
      const cos = Math.cos(turn) * l.size * ratio, sin = Math.sin(turn) * l.size * ratio;
      c.setTransform(cos, sin, -sin * tip, cos * tip, x * ratio, y * ratio);
      c.globalAlpha = l.layer === 2 ? .94 : 1;
      c.drawImage((l.layer === 2 ? soft : sharp)[l.n], -.5, -.5, 1, 1);
    }
    c.globalAlpha = 1;
  }

  function run(way, time, done, early) {
    cancelAnimationFrame(frame);
    began = 0;
    const step = now => {
      began ||= now;
      const k = clamp((now - began) / time);
      draw(way, k);
      if (early && k > .3) { early(); early = null; }
      if (k < 1) frame = requestAnimationFrame(step); else done();
    };
    frame = requestAnimationFrame(step);
  }
  function wait() {
    phase = 'covering';
    began = 0;
    const step = now => { began ||= now; draw(0, 1, (now - began) / 1000); frame = requestAnimationFrame(step); };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(step);
  }

  let parted, isParted = false;
  const clear = new Promise(resolve => { parted = () => { isParted = true; root.classList.remove('is-covered'); root.classList.add('is-parted'); resolve(); }; });
  const storm = window.leafStorm = {
    /** Resolves once the page can be seen: at once, or as the leaves start to thin. */
    clear,
    get covering() { return phase === 'covering'; },
    /** The page calls this when it has something to show. */
    release() {
      if (phase === 'covering') { phase = 'parting'; run(1, OUT, () => { canvas.remove(); canvas = null; phase = 'none'; }, parted); }
      else if (!isParted) parted();
    },
    /** Blows across and then follows the address. */
    leave(url, name = kindOf(url)) {
      if (phase === 'leaving') return;
      const go = () => { try { sessionStorage.setItem(KEY, JSON.stringify({url: url.href, kind: name, time: Date.now()})); } catch {} location.href = url.href; };
      if (reduced.matches) { root.style.transition = 'opacity .16s'; root.style.opacity = 0; setTimeout(go, 170); setTimeout(() => { root.style.opacity = ''; }, 3000); return; }
      phase = 'leaving';
      stage(); gather(name); canvas.style.pointerEvents = 'auto';
      run(-1, IN, () => { wait(); go(); setTimeout(() => { if (phase === 'covering' && !document.hidden) storm.release(); }, 7000); });
    },
    /** A few loose leaves past the lens, for the opening scene. */
    gust(name, count = 26) {
      if (phase !== 'none' || reduced.matches) return;
      stage(); gather(name);
      flock = flock.filter((l, i) => l.layer !== 1 && i % 7 === 0).slice(-count * 2).map((l, i) => ({...l, x: W * 1.1 + i * 5, size: l.layer === 2 ? l.size * .55 : l.size * 1.5, late: (i % count) / count}));
      phase = 'gust';
      const {sharp, soft} = paint(kind), all = flock;
      began = 0;
      const step = now => {
        began ||= now;
        const k = (now - began) / 1900, ratio = canvas.width / W;
        c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H);
        for (const l of all) {
          const t = (k - l.late * .45) / .55; if (t <= 0 || t >= 1) continue;
          const x = -l.size + t * (W + l.size * 2), y = l.y * .8 + H * .1 + Math.sin(t * 4 + l.wave) * H * .12 - t * H * .1, turn = l.turn + t * l.spin, tip = Math.cos(t * 8 + l.roll);
          c.save(); c.translate(x, y); c.rotate(turn); c.scale(l.size, l.size * tip); c.drawImage((l.layer === 2 ? soft : sharp)[l.n], -.5, -.5, 1, 1); c.restore();
        }
        if (phase !== 'gust') return;
        if (k < 1) frame = requestAnimationFrame(step); else { canvas.remove(); canvas = null; phase = 'none'; }
      };
      frame = requestAnimationFrame(step);
    },
    /** For tests: draws one frame of the storm. */
    still(name, way, k) { stage(); gather(name); draw(way, k); return flock.length; }
  };

  // ---- arriving
  let note;
  try { note = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); localStorage.removeItem('karthik-beige-theme'); } catch {}
  const arrival = performance.getEntriesByType('navigation')[0]?.type;
  const bare = url => url.split('#')[0];
  if (!reduced.matches && (note && bare(note.url) === bare(location.href) && Date.now() - note.time < 15000 && arrival !== 'reload' || arrival === 'back_forward')) {
    root.classList.add('is-covered');
    stage(); gather(KINDS[note?.kind] && arrival !== 'back_forward' ? note.kind : kindOf(location));
    draw(0, 1); wait();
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
  // Fetch the next page while the pointer is still on its way.
  const fetched = new Set();
  const ahead = event => {
    const url = inside(event.target.closest?.('a[href]')), net = navigator.connection;
    if (!url || fetched.has(url.pathname) || net?.saveData || /2g/.test(net?.effectiveType || '')) return;
    fetched.add(url.pathname);
    document.head.append(Object.assign(document.createElement('link'), {rel: 'prefetch', href: bare(url.href)}));
  };
  for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, ahead, {passive: true});
})();
