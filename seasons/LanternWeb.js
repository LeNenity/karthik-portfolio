// Which project faces you, what its note says, and the strings that tie it to its tools and
// to other projects. The lanterns themselves hang in the 3D scene (LanternFestival.js).
import {PROJECTS as ALL, TOOL_ICONS} from './projects.js';

// Eight is as many as the tree can carry gracefully. The rest live on the all-projects page.
const PROJECTS = ALL.filter(project => project.featured).slice(0, 8);
const TAU = Math.PI * 2, STEP = TAU / PROJECTS.length;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const wrap = i => (i % PROJECTS.length + PROJECTS.length) % PROJECTS.length;
const usedBy = tool => PROJECTS.flatMap((project, i) => project.tools.includes(tool) ? [i] : []);

function sprite(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  return canvas;
}
const glowSprite = () => sprite(96, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,214,130,.9)'); g.addColorStop(.25, 'rgba(255,170,70,.42)'); g.addColorStop(1, 'rgba(255,140,40,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
});
const leafSprite = color => sprite(96, c => {
  c.translate(48, 46); c.scale(2.1, 2.1);
  c.fillStyle = color; c.beginPath(); c.moveTo(0, -20);
  c.bezierCurveTo(13, -12, 14, 6, 0, 16); c.bezierCurveTo(-14, 6, -13, -12, 0, -20); c.fill();
  c.strokeStyle = 'rgba(110,34,8,.65)'; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 21);
  for (const y of [-6, 1, 8]) { c.moveTo(-6, y - 5); c.lineTo(0, y); c.lineTo(6, y - 5); }
  c.stroke();
});

export class LanternWeb {
  constructor(panel, reduced) {
    this.panel = panel;
    this.reduced = reduced;
    this.projects = PROJECTS;
    this.web = panel.querySelector('.lantern-web');
    this.canvas = this.web.querySelector('canvas');
    this.c = this.canvas.getContext('2d');
    this.note = panel.querySelector('.lantern-note');
    this.status = panel.querySelector('.lantern-status');
    this.count = panel.querySelector('.web-steps span');
    this.turn = this.goal = this.speed = this.time = this.reveal = 0;
    this.index = 0; this.leaving = -1; this.waited = 0; this.held = false; this.auto = false; this.tool = null; this.hover = -1; this.sparks = [];
    this.glow = glowSprite();
    this.leaves = ['#ffb03b', '#ff7f3a', '#f2593c', '#ffd15c'].map(leafSprite);
    panel.querySelector('.note-all span').textContent = `See all ${ALL.length} projects`;
    this.steps = panel.querySelector('.web-steps');
    this.build();
    this.write();
    this.listen();
    this.resize();
  }

  /** Called once the 3D scene is up. Until then the projects are a plain list of links. */
  attach(tree, festival, paint) {
    Object.assign(this, {tree, festival, paint});
    this.web.classList.add('is-ready');
    tree.onRender = () => this.draw();
    this.resize();
  }

  build() {
    for (const extra of this.web.querySelectorAll('.web-lantern')) if (!PROJECTS.some(p => p.slug === extra.dataset.project)) extra.remove();
    this.links = PROJECTS.map((project, i) => {
      let el = this.web.querySelector(`[data-project="${project.slug}"]`);
      if (!el) {
        // Not listed in index.html yet: add its link here.
        el = document.createElement('a');
        el.className = 'web-lantern'; el.dataset.project = project.slug; el.href = project.slug + '.html';
        el.append(document.createElement('span'));
        el.firstChild.textContent = project.short || project.name;
        this.web.append(el);
      }
      el.draggable = false;
      el.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (this.dragged) return event.preventDefault();
        // A second tap on the lantern in front follows its link.
        if (i === this.index && !this.tool) return;
        event.preventDefault();
        this.select(i);
      });
      el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !this.drag) this.hover = i; });
      el.addEventListener('pointerleave', () => { if (this.hover === i) this.hover = -1; });
      return {el, label: el.querySelector('span')};
    });
    this.tools = new Map();
    for (const name of new Set(PROJECTS.flatMap(project => project.tools))) {
      const el = document.createElement('button'), uses = usedBy(name);
      el.type = 'button'; el.className = 'web-tool'; el.hidden = true;
      el.innerHTML = `<span>${name}</span>`;
      el.setAttribute('aria-label', `${name}, used in ${uses.length} ${uses.length > 1 ? 'projects' : 'project'}`);
      el.addEventListener('click', () => { if (!this.dragged) this.pick(this.tool === name ? null : name); });
      el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') this.over = name; });
      el.addEventListener('pointerleave', () => { if (this.over === name) this.over = null; });
      this.web.append(el);
      this.tools.set(name, {name, el, label: el.firstChild, uses, leaf: this.leaves[this.tools.size % 4]});
    }
  }

  listen() {
    const {web} = this;
    // Left alone, the ring turns by itself. It waits while you are reading or reaching for something.
    for (const part of [web, this.note, this.steps]) {
      part.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') this.held = true; });
      part.addEventListener('pointerleave', () => { this.held = false; });
    }
    const wait = () => { this.waited = -13; this.auto = false; };
    this.panel.addEventListener('pointerdown', wait); this.panel.addEventListener('keydown', wait);
    web.addEventListener('pointerdown', event => {
      if (event.button || !this.festival) return;
      this.dragged = false;
      this.drag = {x: event.clientX, from: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId};
    });
    web.addEventListener('pointermove', event => {
      const d = this.drag;
      if (!d || d.id !== event.pointerId) return;
      if (!this.dragged) {
        if (Math.abs(event.clientX - d.from) < 7) return;
        this.dragged = true;
        this.hover = -1;
        web.setPointerCapture(event.pointerId);
        web.classList.add('is-dragging');
        this.panel.classList.add('has-walked');   // the hint has done its job
      }
      const now = performance.now(), by = -(event.clientX - d.x) / this.pull;
      this.turn += by;
      this.speed = this.speed * .5 + by / Math.max(8, now - d.at) * 500;
      Object.assign(d, {x: event.clientX, at: now});
      if (this.reduced.matches) this.paint();
    });
    const end = event => {
      if (!this.drag || event.pointerId !== this.drag.id) return;
      if (performance.now() - this.drag.at > 90) this.speed = 0;
      this.drag = null;
      web.classList.remove('is-dragging');
      if (this.dragged) {
        // Always come to rest on a project.
        this.speed = clamp(this.speed, -6, 6);
        const slot = Math.round((this.turn + this.speed * .3) / STEP);
        this.go(slot);
        setTimeout(() => { this.dragged = false; });
      }
    };
    for (const type of ['pointerup', 'pointercancel']) web.addEventListener(type, end);
    this.panel.addEventListener('keydown', event => {
      const by = {ArrowLeft: -1, ArrowRight: 1}[event.key];
      if (!by || !event.target.closest('.lantern-web, .web-steps')) return;
      event.preventDefault();
      this.next(by);
    });
    for (const button of this.panel.querySelectorAll('[data-step]')) button.addEventListener('click', () => this.next(Number(button.dataset.step)));
    this.note.addEventListener('click', event => {
      const button = event.target.closest('[data-pick]');
      if (!button) return;
      const at = PROJECTS.findIndex(p => p.slug === button.dataset.pick);
      if (at < 0) this.pick(button.dataset.pick); else this.select(at);
    });
    new ResizeObserver(() => this.resize()).observe(web);
  }

  resize() {
    const w = this.web.clientWidth, h = this.web.clientHeight, ratio = Math.min(devicePixelRatio || 1, w < 600 ? 2 : 1.5);
    if (!w) return;
    Object.assign(this, {width: w, height: h, ratio, small: w < 600, pull: w < 600 ? 210 : 430});
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio);
    for (const item of [...this.links, ...this.tools.values()]) { item.w = 0; }
  }

  next(by) { this.go(Math.round(this.goal / STEP) + by); }

  /** The short way round to a project. */
  select(i) {
    const slot = Math.round(this.goal / STEP);
    let by = wrap(i - slot);
    if (by > PROJECTS.length / 2) by -= PROJECTS.length;
    this.go(slot + by);
  }

  go(slot) {
    const before = this.index, tool = this.tool;
    this.goal = slot * STEP;
    this.index = wrap(slot);
    this.tool = null;
    if (this.reduced.matches) { this.turn = this.goal; this.speed = 0; }
    if (this.index !== before) { this.reveal = this.reduced.matches ? 1 : 0; this.burst = true; }
    if (this.index !== before || tool) {
      this.write();
      const p = PROJECTS[this.index];
      if (!this.auto) this.status.textContent = `${p.name}. ${p.summary}`;
    }
    this.refresh();
  }

  pick(tool) {
    this.tool = tool;
    this.write();
    if (tool) this.status.textContent = `${tool}, used in ${usedBy(tool).map(i => PROJECTS[i].name).join(', ')}`;
    this.refresh();
  }

  refresh() { if (this.reduced.matches) this.paint?.(); }

  /** How brightly a lantern burns, 0 … 1. */
  level(i) {
    const tool = this.tool || this.over;
    if (tool && this.tools.get(tool).el.hidden === false) return this.tools.get(tool).uses.includes(i) ? 1 : .16;
    return i === this.index || i === this.hover ? 1 : .66;
  }

  write() {
    const {note, tool} = this, p = tool ? null : PROJECTS[this.index], uses = tool ? usedBy(tool) : [];
    const text = (selector, value) => { note.querySelector(selector).textContent = value; };
    this.links.forEach(({el}, i) => i === this.index ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current'));
    this.count.textContent = `${this.index + 1} of ${PROJECTS.length}`;
    note.classList.toggle('is-tool', !p);
    note.style.setProperty('--ink', p ? p.ink : '#a5441a');
    text('h3', p ? p.name : tool);
    text('.note-kind', p ? p.kind : `Used in ${uses.length} ${uses.length > 1 ? 'projects' : 'project'}`);
    text('.note-text', p ? p.summary : '');
    note.querySelector('.note-ties').replaceChildren(...(p ? p.tools.map(name => [name, name]) : uses.map(i => [PROJECTS[i].slug, PROJECTS[i].short || PROJECTS[i].name])).map(([key, name]) => {
      const li = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.dataset.pick = key; button.textContent = name;
      li.append(button);
      return li;
    }));
    if (p) {
      const photo = note.querySelector('.note-photo img'), open = note.querySelector('.note-open');
      photo.onerror = p.fallback ? () => { photo.onerror = null; photo.src = p.fallback; } : null;
      if (photo.getAttribute('src') !== p.image) photo.src = p.image;
      photo.alt = p.alt;
      open.href = p.slug + '.html';
      open.setAttribute('aria-label', `Open the ${p.name} project`);
    } else {
      const icon = note.querySelector('.note-icon');
      icon.hidden = !TOOL_ICONS[tool];
      if (!icon.hidden) icon.querySelector('img').src = `assets/skills/${TOOL_ICONS[tool]}.svg`;
    }
    if (this.festival && !this.reduced.matches) note.querySelector('.note-sheet').animate([{rotate: '5deg', translate: '26px 22px', opacity: .2}, {rotate: '0deg', translate: '0 0', opacity: 1}], {duration: 520, easing: 'cubic-bezier(.2, 1.3, .4, 1)'});
  }

  /** Advances the turn; returns its speed so the lanterns can swing with it. */
  step(delta, near) {
    this.near = near;
    if (near > .92 && !this.held && !this.drag && !this.tool && !this.reduced.matches && !this.panel.querySelector(':focus-visible')) {
      if ((this.waited += delta) > 5.2) { this.waited = 0; this.auto = true; this.next(1); }
    } else if (near < .5) this.waited = 0;
    if (!near) this.shift = 0;
    this.time += delta;
    if (!this.drag || !this.dragged) {
      // A soft spring, so it leans past the project slightly and settles.
      for (let left = Math.min(delta, .1); left > 0; left -= .012) {
        const dt = Math.min(left, .012);
        this.speed += ((this.goal - this.turn) * (this.auto ? 6 : 21) - this.speed * (this.auto ? 4.3 : 7)) * dt;
        this.turn += this.speed * dt;
      }
    }
    const settled = Math.abs(this.goal - this.turn) < STEP * .45 && !this.dragged && near > .9;
    this.reveal = clamp(this.reveal + (settled ? delta / 1.1 : -delta / .3));
    return this.speed;
  }

  draw() {
    const on = this.near > .35, {c} = this;
    if (!on && !this.wasOn) return;
    this.wasOn = on;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, this.width, this.height);
    if (!on) { for (const item of [...this.links, ...this.tools.values()]) this.name(item, false); return; }
    const box = this.web.getBoundingClientRect();
    // On phones a long note scrolls this area up. The scene is told, so the lanterns go with it.
    this.shift = clamp(this.web.offsetTop + this.panel.offsetTop - box.top, 0, innerHeight * .4);
    const time = this.time, moving = this.reduced.matches ? 0 : 1;
    const lamps = this.festival.locate().map(l => ({...l.screen, x: l.screen.x - box.left, y: l.screen.y - box.top}));
    const lead = lamps[this.index], unit = clamp(lead.unit * lead.half * 1.35, 56, 118), show = this.reduced.matches ? 1 : this.reveal;
    if (this.burst && show > .02) { this.burst = false; if (moving) this.spark(lead); }

    // The front project's tools hang either side of it, like the branches of a small tree.
    const names = PROJECTS[this.index].tools, left = Math.ceil(names.length / 2), active = this.tool || this.over;
    const reach = this.small ? Math.min(unit * 1.55, lead.x - 74, this.width - lead.x - 74) : unit * 1.95;
    const ties = names.map((name, i) => {
      const side = i < left ? -1 : 1, many = side < 0 ? left : names.length - left, k = side < 0 ? i : i - left;
      const v = many === 1 ? .1 : k / (many - 1) * 2 - 1, o = ease(clamp(show * 1.9 - i * .14));
      const x = lead.x + side * reach * (1 - v * v * .16) * (.35 + .65 * o), y = lead.y + (v * .92 + .06) * unit * (.35 + .65 * o) + Math.sin(time * 1.2 + i * 1.8) * 2.5 * moving;
      return {...this.tools.get(name), x, y, o, side};
    });

    c.lineCap = 'round';
    for (const tie of ties) {
      if (tie.o < .01) continue;
      const loud = active === tie.name, hush = active && !loud;
      for (const i of tie.uses) if (i !== this.index) this.string(tie, lamps[i], tie.o * lamps[i].open * (loud ? .95 : hush ? .05 : .2), loud ? 2 : 1.1, loud);
      this.string({x: lead.x + tie.side * lead.wide * lead.unit * .8, y: lead.y}, tie, tie.o * (hush ? .25 : .95), 2, !hush);
    }
    for (const tie of ties) {
      const loud = active === tie.name, s = (loud ? 21 : 16) * (this.small ? .8 : 1) * (.4 + .6 * tie.o), g = s * (loud ? 3 : 2);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = tie.o * (loud ? 1 : .6);
      c.drawImage(this.glow, tie.x - g, tie.y - g, g * 2, g * 2);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = tie.o * (active && !loud ? .5 : 1);
      c.save(); c.translate(tie.x, tie.y); c.rotate(tie.side * .7 + Math.sin(time * 1.1 + tie.name.length) * .16 * moving);
      c.drawImage(tie.leaf, -s, -s, s * 2, s * 2);
      c.restore();
    }
    this.fly(lead, moving);
    c.globalAlpha = 1;

    // Names: the lead first, then its tools, then whichever lanterns have room.
    const placed = [];
    const place = (item, x, y, wanted) => {
      if (!item.w) { item.w = item.label.offsetWidth; item.h = item.label.offsetHeight; }
      const cx = clamp(x, item.w / 2 + 2, this.width - item.w / 2 - 2), b = [cx - item.w / 2 - 5, y - 3, cx + item.w / 2 + 5, y + item.h + 3];
      const clear = wanted && !placed.some(p => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
      if (clear) placed.push(b);
      item.el.style.transform = `translate(${cx.toFixed(1)}px, ${y.toFixed(1)}px)`;
      this.name(item, clear);
    };
    const under = l => l.y + (l.half + .43) * l.unit;
    // The arrows stay right under the lantern they turn.
    if (!this.small) { const y = Math.min(this.panel.clientHeight - 92, this.web.offsetTop + under(lead) + 50); this.steps.style.transform = `translate(calc(${(this.web.offsetLeft + lead.x).toFixed(1)}px - 50%), ${y.toFixed(1)}px)`; }
    // On phones they sit either side of its name instead.
    else this.steps.style.transform = `translateY(${(this.web.offsetTop + Math.min(under(lead), this.web.clientHeight + 18) + 14 - this.steps.offsetTop - this.steps.offsetHeight / 2).toFixed(1)}px)`;
    const grab = (el, l) => { el.style.setProperty('--grab-w', (l.wide * 2.2 * l.unit).toFixed(0) + 'px'); el.style.setProperty('--grab-h', ((l.half * 2 + .5) * l.unit).toFixed(0) + 'px'); el.style.zIndex = Math.round((l.front + 2) * 20); };
    grab(this.links[this.index].el, lead);
    place(this.links[this.index], lead.x, under(lead), lead.open > .7);
    placed.push([lead.x - lead.wide * lead.unit, lead.y - lead.half * lead.unit, lead.x + lead.wide * lead.unit, under(lead)]);
    for (const {el} of this.tools.values()) if (!names.includes(el.firstChild.textContent) && !el.hidden) { el.hidden = true; }
    // Each tool's label tries below its leaf, then beside it, then above, keeping off the other lanterns if it can.
    const others = lamps.filter((l, i) => i !== this.index && l.open > .5).map(l => [l.x - l.wide * l.unit, l.y - (l.half + .12) * l.unit, l.x + l.wide * l.unit, l.y + (l.half + .3) * l.unit]);
    const apart = (a, b) => a[0] >= b[2] || a[2] <= b[0] || a[1] >= b[3] || a[3] <= b[1];
    for (const tie of ties) {
      const item = this.tools.get(tie.name);
      if (item.el.hidden) item.el.hidden = false;
      if (!item.w) { item.w = item.label.offsetWidth; item.h = item.label.offsetHeight; }
      const drop = this.small ? 14 : 19, spots = [[tie.x, tie.y + drop], [tie.x + tie.side * (item.w / 2 + drop), tie.y - item.h / 2], [tie.x, tie.y - drop - item.h], [tie.x + tie.side * (item.w / 2 + drop), tie.y + drop], [tie.x + tie.side * (item.w / 2 + drop), tie.y - drop - item.h]];
      const boxAt = ([x, y]) => [x - item.w / 2 - 3, y - 2, x + item.w / 2 + 3, y + item.h + 2], fits = b => b[0] > 0 && b[2] < this.width && placed.every(p => apart(b, p));
      // Stay where it was if that still works, so labels do not hop about.
      const order = item.at ? [spots[item.at], ...spots] : spots, best = order.find(q => { const b = boxAt(q); return fits(b) && others.every(o => apart(b, o)); }) || order.find(q => fits(boxAt(q))) || spots[0];
      item.at = spots.indexOf(best); place(item, best[0], best[1], tie.o > .75);
    }
    lamps.map((l, i) => [l, i]).filter(([, i]) => i !== this.index).sort((a, b) => b[0].front - a[0].front).forEach(([l, i]) => {
      grab(this.links[i].el, l);
      place(this.links[i], l.x, under(l), l.open > .7 && l.x > 0 && l.x < this.width && (l.front > -.75 || this.hover === i));
    });
  }

  name(item, shown) { if (item.shown !== shown) { item.shown = shown; item.el.classList.toggle('is-named', shown); } }

  string(a, b, alpha, thick, lights) {
    const {c} = this, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.abs(a.x - b.x) * .2 + 5;
    c.globalCompositeOperation = 'source-over';
    // Dark thread with a light on it, so it reads against bright sky and dark bark alike.
    c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y);
    c.globalAlpha = alpha * .6; c.strokeStyle = '#7a3a10'; c.lineWidth = thick + 1.4; c.stroke();
    c.globalAlpha = alpha; c.strokeStyle = '#ffe9bd'; c.lineWidth = thick * .8; c.stroke();
    if (!lights || this.reduced.matches) return;
    c.globalCompositeOperation = 'lighter';
    for (let n = 0; n < 2; n++) {
      const t = (this.time * .5 + n / 2 + b.x * .003) % 1, u = 1 - t, x = u * u * a.x + 2 * u * t * mx + t * t * b.x, y = u * u * a.y + 2 * u * t * my + t * t * b.y;
      c.globalAlpha = alpha * Math.sin(t * Math.PI);
      c.drawImage(this.glow, x - 10, y - 10, 20, 20);
      c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }

  spark({x, y, unit}) {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996, v = unit * (.35 + (i * .618 % 1) * .9);
      this.sparks.push({x: x + Math.cos(a) * unit * .42, y: y + Math.sin(a) * unit * .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - unit * .4, life: 1, fade: .45 + (i * .37 % 1) * .5, turn: i % 2 ? 1 : -1});
    }
  }

  // Sparks when a lantern arrives, and two moths that cannot leave it alone.
  fly(lead, moving) {
    const {c, time} = this, dt = Math.min(.05, time - (this.flown ?? time));
    this.flown = time;
    if (!moving) return;
    c.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter(s => (s.life -= dt * s.fade) > 0);
    for (const s of this.sparks) {
      const drag = Math.exp(-dt * 2.2);
      s.vx = s.vx * drag + Math.sin(time * 5 + s.fade * 40) * 26 * dt * s.turn; s.vy = s.vy * drag - 34 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const r = 8 * s.life + 3;
      c.globalAlpha = s.life; c.drawImage(this.glow, s.x - r, s.y - r, r * 2, r * 2);
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 2; i++) {
      const t = time * (1.25 + i * .32) + i * 2.6, r = lead.unit * (.62 + .16 * Math.sin(t * 1.7)), x = lead.x + Math.cos(t) * r, y = lead.y - lead.unit * .1 + Math.sin(t * 1.55) * r * .62;
      const flap = Math.abs(Math.sin(time * 17 + i)) * .85 + .15, s = this.small ? 4 : 5.5;
      c.globalAlpha = .92 * this.near * lead.open; c.fillStyle = '#fff0cf';
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * .6);
      for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * s * .55 * flap, -s * .2, s * .62 * flap, s * .8, side * .5, 0, TAU); c.fill(); }
      c.restore();
    }
  }
}
