// Which project faces you and what its note says. The lanterns themselves hang in the 3D scene (LanternFestival.js).
import {PROJECTS as ALL, TOOL_ICONS} from './projects.js';

// Eight is as many as the tree can carry gracefully. The rest live on the all-projects page.
const PROJECTS = ALL.filter(project => project.featured).slice(0, 8);
const TAU = Math.PI * 2, STEP = TAU / PROJECTS.length;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const wrap = i => (i % PROJECTS.length + PROJECTS.length) % PROJECTS.length;

export class LanternWeb {
  constructor(panel, reduced) {
    this.panel = panel;
    this.reduced = reduced;
    this.projects = PROJECTS;
    this.web = panel.querySelector('.lantern-web');
    this.note = panel.querySelector('.lantern-note');
    this.status = panel.querySelector('.lantern-status');
    this.count = panel.querySelector('.web-steps span');
    this.turn = this.goal = this.speed = this.reveal = 0;
    this.index = 0; this.leaving = -1; this.waited = 0; this.held = false; this.auto = false; this.over = null; this.hover = -1;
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
        if (i === this.index) return;
        event.preventDefault();
        this.select(i);
      });
      el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !this.drag) this.hover = i; });
      el.addEventListener('pointerleave', () => { if (this.hover === i) this.hover = -1; });
      return {el, label: el.querySelector('span')};
    });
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
    // Point at a skill and every lantern that uses it lights up.
    this.note.addEventListener('pointerover', event => { this.over = event.pointerType === 'mouse' && event.target.closest('[data-skill]')?.dataset.skill || null; });
    this.note.addEventListener('pointerleave', () => { this.over = null; });
    new ResizeObserver(() => this.resize()).observe(web);
  }

  resize() {
    const w = this.web.clientWidth, h = this.web.clientHeight;
    if (!w) return;
    Object.assign(this, {width: w, height: h, small: w < 600, pull: w < 600 ? 210 : 430});
    for (const item of this.links) item.w = 0;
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
    const before = this.index;
    this.goal = slot * STEP;
    this.index = wrap(slot);
    this.over = null;
    if (this.reduced.matches) { this.turn = this.goal; this.speed = 0; }
    if (this.index !== before) { this.reveal = this.reduced.matches ? 1 : 0; }
    if (this.index !== before) {
      this.write();
      const p = PROJECTS[this.index];
      if (!this.auto) this.status.textContent = `${p.name}. ${p.summary}`;
    }
    this.refresh();
  }

  refresh() { if (this.reduced.matches) this.paint?.(); }

  /** How brightly a lantern burns, 0 … 1. */
  level(i) {
    if (i === this.index) return 1;
    if (this.over) return PROJECTS[i].tools.includes(this.over) ? 1 : .1;
    // One neighbour each side keeps the leader company. The rest are embers.
    const away = Math.min(wrap(i - this.index), wrap(this.index - i));
    return i === this.hover ? 1 : away === 1 ? .55 : .2;
  }

  write() {
    const {note} = this, p = PROJECTS[this.index], text = (selector, value) => { note.querySelector(selector).textContent = value; };
    this.links.forEach(({el}, i) => i === this.index ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current'));
    this.count.textContent = `${this.index + 1} of ${PROJECTS.length}`;
    note.style.setProperty('--ink', p.ink);
    text('h3', p.name); text('.note-kind', p.kind); text('.note-text', p.summary);
    note.querySelector('.note-skills').replaceChildren(...p.tools.slice(0, 4).map(name => {
      const li = document.createElement('li'), icon = TOOL_ICONS[name];
      li.dataset.skill = name;
      if (icon) li.append(Object.assign(new Image(20, 20), {src: `assets/skills/${icon}.svg`, alt: ''}));
      li.append(name);
      return li;
    }));
    const photo = note.querySelector('.note-photo img'), open = note.querySelector('.note-open');
    photo.onerror = p.fallback ? () => { photo.onerror = null; photo.src = p.fallback; } : null;
    if (photo.getAttribute('src') !== p.image) photo.src = p.image;
    photo.alt = p.alt;
    open.href = p.slug + '.html';
    open.setAttribute('aria-label', `Open the ${p.name} project`);
    if (this.festival && !this.reduced.matches) note.querySelector('.note-sheet').animate([{rotate: '5deg', translate: '26px 22px', opacity: .2}, {rotate: '0deg', translate: '0 0', opacity: 1}], {duration: 520, easing: 'cubic-bezier(.2, 1.3, .4, 1)'});
  }

  /** Advances the turn; returns its speed so the lanterns can swing with it. */
  step(delta, near) {
    this.near = near;
    if (near > .92 && !this.held && !this.drag && !this.reduced.matches && !this.panel.querySelector(':focus-visible')) {
      if ((this.waited += delta) > 5.2) { this.waited = 0; this.auto = true; this.next(1); }
    } else if (near < .5) this.waited = 0;
    if (!near) this.shift = 0;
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
    const on = this.near > .35;
    if (!on && !this.wasOn) return;
    this.wasOn = on;
    if (!on) { for (const item of this.links) this.name(item, false); return; }
    const box = this.web.getBoundingClientRect();
    // On phones a long note scrolls this area up. The scene is told, so the lanterns go with it.
    this.shift = clamp(this.web.offsetTop + this.panel.offsetTop - box.top, 0, innerHeight * .4);
    const lamps = this.festival.locate().map(l => ({...l.screen, x: l.screen.x - box.left, y: l.screen.y - box.top}));
    const lead = lamps[this.index];

    // Only the lead is named, and whichever lantern you point at.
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
    lamps.map((l, i) => [l, i]).filter(([, i]) => i !== this.index).sort((a, b) => b[0].front - a[0].front).forEach(([l, i]) => {
      grab(this.links[i].el, l);
      place(this.links[i], l.x, under(l), l.open > .7 && this.hover === i);
    });
  }

  name(item, shown) { if (item.shown !== shown) { item.shown = shown; item.el.classList.toggle('is-named', shown); } }
}
