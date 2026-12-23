// Projects as paper lanterns, tied by string to the tools they were made with. The web turns
// in 3D but is painted on a flat canvas; every lantern and tool is a real link or button on top.
import {PROJECTS as ALL, TOOL_ICONS} from './projects.js';

// The web stays readable up to about this many. Later entries live on the all-projects page.
const PROJECTS = ALL.slice(0, 14);

const TAU = Math.PI * 2, EYE = 3.5;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const LEAF_COLORS = ['#ffb03b', '#ff7f3a', '#f2593c', '#ffd15c'];

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function halo(color) {
  const [canvas, c] = surface(128, 128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color + 'cc'); g.addColorStop(.25, color + '66'); g.addColorStop(.6, color + '1c'); g.addColorStop(1, color + '00');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return canvas;
}

// One lantern, painted once at 3× and stamped every frame. 60 × 84 units, centred on the paper.
const SHAPES = {round: [25, 22, .5], tall: [18, 27, .32], drum: [23, 20, .16]};
function lantern({shape, color, mark}) {
  const S = 3, [canvas, c] = surface(64 * S, 96 * S), [rx, ry, curve] = SHAPES[shape];
  c.scale(S, S); c.translate(32, 44);
  const body = new Path2D(), n = 28, half = y => rx * (curve > .4 ? Math.sqrt(1 - (y * .93) ** 2) : 1 - curve * Math.pow(Math.abs(y), 3));
  for (let i = 0; i <= n; i++) { const y = i / n * 2 - 1; body.lineTo(half(y), y * ry); }
  for (let i = n; i >= 0; i--) { const y = i / n * 2 - 1; body.lineTo(-half(y), y * ry); }
  body.closePath();
  c.fillStyle = color; c.fill(body);
  c.save(); c.clip(body);
  const light = c.createRadialGradient(0, 3, 0, 0, 3, Math.max(rx, ry) * 1.15);
  light.addColorStop(0, '#fffbe6'); light.addColorStop(.42, 'rgba(255,240,190,.75)'); light.addColorStop(.8, 'rgba(255,205,120,.12)'); light.addColorStop(1, 'rgba(110,30,10,.4)');
  c.fillStyle = light; c.fillRect(-32, -44, 64, 96);
  // Bamboo ribs under the paper.
  c.strokeStyle = 'rgba(130,52,14,.34)'; c.lineWidth = .8;
  const ribs = Math.round(ry / 3.6);
  for (let i = 1; i < ribs; i++) {
    const y = i / ribs * 2 - 1, w = half(y);
    c.beginPath(); c.ellipse(0, y * ry - 1.5, w, 2.6, 0, 0, Math.PI); c.stroke();
  }
  c.restore();
  const cap = half(1) * .86 + 2;
  c.fillStyle = '#4a2412';
  for (const y of [-ry - 3, ry - 1]) { c.beginPath(); c.roundRect(-cap, y, cap * 2, 4.2, 1.6); c.fill(); }
  c.fillStyle = 'rgba(255,214,150,.35)'; c.fillRect(-cap + 1.5, -ry - 2.4, cap * 2 - 3, .9);
  // Tassel.
  c.strokeStyle = '#b8321f'; c.lineCap = 'round'; c.lineWidth = 1.3;
  for (const x of [-2.2, 0, 2.2]) { c.beginPath(); c.moveTo(0, ry + 3); c.lineTo(x, ry + 13 - Math.abs(x)); c.stroke(); }
  // The painted mark, brushed on in ink.
  c.save(); c.translate(-12.5, -12); c.scale(1.04, 1.04);
  c.strokeStyle = '#5c2208'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(new Path2D(mark));
  c.restore();
  return canvas;
}

function leaf(color) {
  const [canvas, c] = surface(72, 72);
  c.translate(36, 36); c.scale(1.5, 1.5);
  c.fillStyle = color; c.beginPath(); c.moveTo(0, -20);
  c.bezierCurveTo(13, -12, 14, 6, 0, 16); c.bezierCurveTo(-14, 6, -13, -12, 0, -20); c.fill();
  c.strokeStyle = 'rgba(110,34,8,.6)'; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 21);
  for (const y of [-6, 1, 8]) { c.moveTo(-6, y - 5); c.lineTo(0, y); c.lineTo(6, y - 5); }
  c.stroke();
  return canvas;
}

/** Places everything on a loose sphere: lanterns outside, shared tools further in. */
function weave() {
  const nodes = PROJECTS.map((project, i) => {
    const y = 1 - (i + .5) / PROJECTS.length * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y);
    return {project, name: project.short || project.name, size: 1, out: .9, p: [Math.cos(a) * r * .9, y * .8, Math.sin(a) * r * .9]};
  });
  const tools = new Map();
  PROJECTS.forEach((project, i) => project.tools.forEach(tool => tools.set(tool, [...tools.get(tool) || [], i])));
  let k = 0;
  for (const [name, uses] of tools) {
    const p = [0, 1, 2].map(axis => uses.reduce((sum, i) => sum + nodes[i].p[axis], 0) / uses.length + Math.sin(++k * 12.9898) * .3);
    nodes.push({tool: name, name, uses, size: uses.length > 1 ? 1.25 : 1, out: uses.length > 3 ? .3 : uses.length > 1 ? .72 : 1.12, p});
  }
  // With more projects each tool tugs less, or the lanterns would bunch together.
  const pull = Math.min(1, 7 / PROJECTS.length) ** 2;
  const links = nodes.flatMap((node, j) => node.uses ? node.uses.map(i => [i, j]) : []);
  // A short, repeatable settling: push everything apart, pull tied things together.
  for (let step = 0; step < 260; step++) {
    const force = nodes.map(() => [0, 0, 0]), cool = .05 * (1 - step / 300);
    for (let i = 0; i < nodes.length; i++) for (let j = 0; j < i; j++) {
      const a = nodes[i], b = nodes[j], d = a.p.map((v, n) => v - b.p[n]), l = Math.hypot(...d) + .02, f = (a.project && b.project ? .5 + Math.max(0, PROJECTS.length - 7) * .09 : .13) / (l * l) / l;
      d.forEach((v, n) => { force[i][n] += v * f; force[j][n] -= v * f; });
    }
    for (const [i, j] of links) {
      const d = nodes[i].p.map((v, n) => nodes[j].p[n] - v), l = Math.hypot(...d), f = (l - .5) * (nodes[j].uses.length > 1 ? .7 : 2.4) / l;
      d.forEach((v, n) => { force[i][n] += v * f * .3 * pull; force[j][n] -= v * f; });
    }
    const middle = [0, 1, 2].map(n => PROJECTS.length > 7 ? nodes.slice(0, PROJECTS.length).reduce((sum, node) => sum + node.p[n], 0) / PROJECTS.length : 0);
    nodes.forEach((node, i) => {
      if (node.project) node.p = node.p.map((v, n) => v - middle[n] * .5);
      node.p = node.p.map((v, n) => v + clamp(force[i][n], -3, 3) * cool);
      const l = Math.hypot(...node.p) || 1;
      node.p = node.p.map(v => v * (1 + (node.out / l - 1) * .25));
    });
  }
  return {nodes, links};
}

export class LanternWeb {
  constructor(panel, reduced) {
    this.panel = panel;
    this.reduced = reduced;
    this.web = panel.querySelector('.lantern-web');
    this.canvas = this.web.querySelector('canvas');
    this.c = this.canvas.getContext('2d');
    this.note = panel.querySelector('.lantern-note');
    this.status = panel.querySelector('.lantern-status');
    Object.assign(this, weave());
    // Lanterns shrink a little as projects are added, so the web never feels packed.
    this.crowd = clamp(Math.pow(8 / PROJECTS.length, .4), .62, 1);
    this.yaw = .4; this.pitch = -.12; this.spin = 0; this.tip = 0; this.time = 0; this.open = 0; this.frame = 0; this.focus = 1;
    this.embers = Array.from({length: 80}, (_, i) => {
      const y = ((i * .754877) % 1) * 2 - 1, a = i * 2.39996, r = 1.15 + (i * .618034 % 1) * .75;
      return [Math.cos(a) * Math.sqrt(1 - y * y) * r, y * r * .85, Math.sin(a) * Math.sqrt(1 - y * y) * r, i * 1.7];
    });
    this.halo = halo('#ffb054');
    this.leaves = LEAF_COLORS.map(leaf);
    for (const extra of this.web.querySelectorAll('.web-lantern')) if (!PROJECTS.some(p => p.slug === extra.dataset.project)) extra.remove();
    this.build();
    this.select(this.nodes[0], false);
    this.listen();
    this.resize();
    // The first one is only a suggestion, so the web keeps turning until someone picks.
    this.chosen = false;
  }

  build() {
    this.nodes.forEach((node, i) => {
      if (node.project) {
        node.art = lantern(node.project);
        node.halo = halo(node.project.color);
        node.el = this.web.querySelector(`[data-project="${node.project.slug}"]`);
        if (!node.el) {
          // Not listed in index.html yet: add its link here.
          node.el = document.createElement('a');
          node.el.className = 'web-lantern';
          node.el.dataset.project = node.project.slug;
          node.el.href = node.project.slug + '.html';
          node.el.append(document.createElement('span'));
          node.el.firstChild.textContent = node.name;
          this.web.append(node.el);
        }
      } else {
        node.art = this.leaves[i % this.leaves.length];
        node.el = document.createElement('button');
        node.el.type = 'button';
        node.el.className = 'web-tool';
        node.el.innerHTML = `<span>${node.name}</span>`;
        node.el.setAttribute('aria-label', `${node.name}, used in ${node.uses.length} ${node.uses.length > 1 ? 'projects' : 'project'}`);
        this.web.append(node.el);
      }
      node.el.draggable = false;
      node.el.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (this.dragged) return event.preventDefault();
        // A second tap on the open lantern follows its link.
        if (node.project && node === this.selected && this.chosen) return;
        event.preventDefault();
        this.select(node);
      });
      node.el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !this.drag) this.point(node); });
      node.el.addEventListener('pointerleave', () => this.point(null));
      node.el.addEventListener('focus', () => { if (node.el.matches(':focus-visible')) this.turnTo(node); });
    });
    this.web.classList.add('is-ready');
  }

  listen() {
    const {web} = this;
    web.addEventListener('pointerdown', event => {
      if (event.button) return;
      this.dragged = false;
      this.drag = {x: event.clientX, y: event.clientY, from: event.clientX, at: performance.now(), touch: event.pointerType === 'touch', id: event.pointerId};
      this.spin = 0;
    });
    web.addEventListener('pointermove', event => {
      const d = this.drag;
      if (!d || d.id !== event.pointerId) return;
      const dx = event.clientX - d.x, dy = event.clientY - d.y, now = performance.now();
      if (!this.dragged) {
        if (Math.abs(event.clientX - d.from) < 6 && Math.abs(dy) < 6) return;
        this.dragged = true;
        this.turn = null;
        web.setPointerCapture(event.pointerId);
        web.classList.add('is-dragging');
      }
      const reach = this.radius * .85;
      this.yaw += dx / reach;
      // On a phone an up-down swipe belongs to the page.
      if (!d.touch) this.pitch = clamp(this.pitch + dy / reach, -.75, .75);
      this.spin = this.spin * .6 + dx / reach / Math.max(8, now - d.at) * 400;
      Object.assign(d, {x: event.clientX, y: event.clientY, at: now});
      this.wake();
    });
    const end = event => {
      if (!this.drag || event.pointerId !== this.drag.id) return;
      if (performance.now() - this.drag.at > 90 || this.reduced.matches) this.spin = 0;
      this.spin = clamp(this.spin, -7, 7);
      this.drag = null;
      if (this.dragged) this.free = true;
      web.classList.remove('is-dragging');
      setTimeout(() => { this.dragged = false; });
      this.wake();
    };
    for (const type of ['pointerup', 'pointercancel']) web.addEventListener(type, end);
    new ResizeObserver(() => this.resize()).observe(web);
    new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; this.wake(); }).observe(web);
    this.panel.closest('.stop').addEventListener('stop-active', () => { this.lit = true; this.wake(); });
    if (this.panel.closest('.stop').classList.contains('is-active')) this.lit = true;
    document.addEventListener('visibilitychange', () => this.wake());
    this.reduced.addEventListener('change', () => this.wake());
    this.note.addEventListener('click', event => {
      const pick = event.target.closest('[data-pick]');
      if (pick) this.select(this.nodes.find(node => node.name === pick.dataset.pick));
    });
  }

  resize() {
    const {web} = this, w = web.clientWidth, h = web.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, w < 600 ? 2 : 1.5);
    this.width = w; this.height = h; this.ratio = ratio;
    this.canvas.width = Math.round(w * ratio); this.canvas.height = Math.round(h * ratio);
    this.small = w < 600;
    // Wider than it is tall, to use the room beside the note.
    this.radius = this.small ? w * .37 : Math.min(w * .39, h * .56);
    this.rise = Math.min(this.radius * 1.12, h * (this.small ? .35 : .345));
    this.scale = clamp(Math.sqrt(this.radius * this.rise) / 255, .62, 1.35) * this.crowd;
    for (const node of this.nodes) { const label = node.el.querySelector('span'); node.w = label.offsetWidth; node.h = label.offsetHeight; }
    this.draw();
    this.wake();
  }

  /** The nodes tied to this one, itself included. */
  family(node) {
    const set = new Set([node]);
    for (const [i, j] of this.links) {
      if (this.nodes[i] === node) set.add(this.nodes[j]);
      if (this.nodes[j] === node) set.add(this.nodes[i]);
    }
    return set;
  }

  point(node) {
    this.hover = node;
    this.lead = node || this.selected;
    this.near = this.family(this.lead);
    this.wake();
  }

  turnTo(node) {
    const [x, y, z] = node.p, flat = Math.hypot(x, z);
    let yaw = (flat < .12 ? this.yaw : -Math.atan2(x, z)) - this.yaw;
    yaw -= Math.round(yaw / TAU) * TAU;
    const pitch = clamp(Math.atan2(y, flat) * .55, -.5, .5) - this.pitch;
    this.spin = 0;
    if (this.reduced.matches) { this.yaw += yaw; this.pitch += pitch; this.draw(); return; }
    this.turn = {yaw, pitch, from: [this.yaw, this.pitch], at: 0};
    this.wake();
  }

  select(node, move = true) {
    this.selected?.el.removeAttribute('aria-current');
    this.selected = node;
    this.chosen = true;
    this.free = false;
    node.el.setAttribute('aria-current', 'true');
    this.flash = 1;
    this.point(node);
    this.write(node);
    if (move) {
      this.turnTo(node);
      this.status.textContent = node.project ? `${node.project.name}. ${node.project.summary}` : `${node.name}, used in ${node.uses.map(i => PROJECTS[i].name).join(', ')}`;
    }
  }

  write(node) {
    const {note} = this, p = node.project, text = (selector, value) => { note.querySelector(selector).textContent = value; };
    note.classList.toggle('is-tool', !p);
    note.style.setProperty('--ink', p ? p.ink : '#a5441a');
    text('h3', p ? p.name : node.name);
    text('.note-kind', p ? p.kind : `Used in ${node.uses.length} ${node.uses.length > 1 ? 'projects' : 'project'}`);
    text('.note-text', p ? p.summary : '');
    const list = note.querySelector('.note-ties');
    list.replaceChildren(...(p ? p.tools : node.uses.map(i => PROJECTS[i].short || PROJECTS[i].name)).map(name => {
      const li = document.createElement('li'), pick = document.createElement('button');
      pick.type = 'button'; pick.dataset.pick = name; pick.textContent = name;
      li.append(pick);
      return li;
    }));
    const photo = note.querySelector('.note-photo img'), icon = note.querySelector('.note-icon');
    if (p) {
      photo.onerror = p.fallback ? () => { photo.onerror = null; photo.src = p.fallback; } : null;
      if (photo.getAttribute('src') !== p.image) photo.src = p.image;
      photo.alt = p.alt;
      const open = note.querySelector('.note-open');
      open.href = p.slug + '.html';
      open.setAttribute('aria-label', `Open the ${p.name} project`);
    } else {
      icon.hidden = !TOOL_ICONS[node.name];
      if (!icon.hidden) icon.querySelector('img').src = `assets/skills/${TOOL_ICONS[node.name]}.svg`;
    }
    if (this.lit && !this.reduced.matches) note.querySelector('.note-sheet').animate([{rotate: '5deg', translate: '26px 22px', opacity: .2}, {rotate: '0deg', translate: '0 0', opacity: 1}], {duration: 520, easing: 'cubic-bezier(.2, 1.3, .4, 1)'});
  }

  wake() {
    if (this.frame || document.hidden || !this.visible) return;
    if (this.reduced.matches) { this.open = 1; this.draw(); return; }
    this.last = performance.now();
    this.frame = requestAnimationFrame(now => this.tick(now));
  }

  tick(now) {
    this.frame = 0;
    if (document.hidden || !this.visible || this.reduced.matches) return;
    this.step(Math.min(.05, (now - this.last) / 1000));
    this.last = now;
    this.draw();
    this.frame = requestAnimationFrame(next => this.tick(next));
  }

  step(dt) {
    this.time += dt;
    if (this.lit) this.open = Math.min(1, this.open + dt / 2.1);
    this.flash = Math.max(0, (this.flash || 0) - dt / .9);
    const t = this.turn;
    if (t) {
      t.at = Math.min(1, t.at + dt / 1.15);
      const k = 1 - Math.pow(1 - t.at, 4);
      this.yaw = t.from[0] + t.yaw * k;
      this.pitch = t.from[1] + t.pitch * k;
      if (t.at === 1) this.turn = null;
      return;
    }
    if (this.drag) return;
    this.yaw += this.spin * dt;
    this.spin *= Math.exp(-dt * 1.9);
    // Drift on until something is picked; pointing at a lantern holds the web still.
    const drift = (!this.chosen || this.free) && !this.hover ? .13 : 0;
    this.tip += (drift - this.tip) * (1 - Math.exp(-dt * 3));
    this.yaw += this.tip * dt;
  }

  project([x, y, z]) {
    const [sy, cy, sp, cp] = this.turned, x1 = x * cy + z * sy, z1 = z * cy - x * sy, y1 = y * cp - z1 * sp, z2 = z1 * cp + y * sp;
    const k = EYE / (EYE - z2);
    return [this.width / 2 + x1 * k * this.radius, this.height * (this.small ? .47 : .485) - y1 * k * this.rise, z2, k];
  }

  draw() {
    const {c, nodes, near, lead, time} = this;
    if (!this.width) return;
    const sway = this.reduced.matches ? 0 : 1, yaw = this.yaw + (this.chosen && !this.free ? Math.sin(time * .5) * .05 * sway : 0);
    this.turned = [Math.sin(yaw), Math.cos(yaw), Math.sin(this.pitch), Math.cos(this.pitch)];
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, this.width, this.height);
    nodes.forEach((node, i) => {
      // They unfurl from the middle, one after another.
      const o = ease(clamp(this.open * 1.9 - (node.project ? i * .1 : .45 + i % 9 * .05))), bob = Math.sin(time * 1.1 + i * 2.1) * .014 * sway;
      const [x, y, z, k] = this.project([node.p[0] * o, node.p[1] * o + bob, node.p[2] * o]);
      node.x = x; node.y = y; node.z = z; node.k = k; node.o = o;
      node.light = clamp(.32 + (z + 1) * .36, .3, 1) * o;
      node.on = near.has(node);
    });

    c.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      const [x, y, z, k] = this.project(e), a = this.open * (.16 + .5 * Math.max(0, Math.sin(time * .9 + e[3])) ** 2) * clamp(.5 + z * .3);
      if (a < .03) continue;
      const s = 9 * k * this.scale;
      c.globalAlpha = a; c.drawImage(this.halo, x - s, y - s, s * 2, s * 2);
      c.fillStyle = '#fff0c4'; c.fillRect(x - .9, y - .9, 1.8, 1.8);
    }

    // Strings hang a little, like fairy lights.
    c.globalCompositeOperation = 'source-over';
    c.lineCap = 'round';
    for (const [i, j] of this.links) {
      const a = nodes[i], b = nodes[j], tied = a === lead || b === lead, o = Math.min(a.o, b.o);
      if (o < .02) continue;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.hypot(a.x - b.x, a.y - b.y) * .16 + 6;
      c.globalAlpha = o * (tied ? 1 : .2 + .42 * clamp((a.z + b.z) / 2 * .5 + .5));
      c.strokeStyle = tied ? '#ffe2a6' : '#ffe9cb';
      c.lineWidth = tied ? 2.1 : 1.2;
      c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke();
      if (!tied) continue;
      const from = a === lead ? a : b, to = from === a ? b : a;
      c.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 3; n++) {
        const t = ((time * .42 + n / 3 + i * .13 + j * .07) % 1), u = 1 - t;
        const x = u * u * from.x + 2 * u * t * mx + t * t * to.x, y = u * u * from.y + 2 * u * t * my + t * t * to.y, s = 9 * this.scale;
        c.globalAlpha = Math.sin(t * Math.PI) * o;
        c.drawImage(this.halo, x - s, y - s, s * 2, s * 2);
        c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    }

    const order = [...nodes].sort((a, b) => a.z - b.z);
    order.forEach((node, depth) => {
      const lit = node === lead, quiet = node.on ? 1 : .72, s = node.k * this.scale * node.size * (.3 + .7 * node.o) * (lit ? 1.16 : 1);
      node.s = s;
      if (node.project) {
        const flicker = 1 + Math.sin(time * 6 + depth) * .03 * sway + Math.sin(time * 9.7 + depth * 2) * .02 * sway, r = (lit ? 92 + this.flash * 46 : 62) * s * flicker;
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = node.light * quiet * (lit ? .95 : .62);
        c.drawImage(node.halo, node.x - r, node.y - r, r * 2, r * 2);
        c.globalCompositeOperation = 'source-over';
        c.save(); c.translate(node.x, node.y - 24 * s); c.rotate(Math.sin(time * 1.3 + depth) * .035 * sway); c.translate(0, 24 * s);
        c.globalAlpha = clamp(node.light * 1.3) * (node.on ? 1 : .86);
        c.drawImage(node.art, -32 * s, -44 * s, 64 * s, 96 * s);
        c.restore();
      } else {
        const g = 20 * s * (node.on ? 1.5 : 1), l = 13 * s;
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = node.light * (node.on ? .9 : .4);
        c.drawImage(this.halo, node.x - g, node.y - g, g * 2, g * 2);
        c.globalCompositeOperation = 'source-over';
        c.save(); c.translate(node.x, node.y); c.rotate(node.name.length * .7 + Math.sin(time * .9 + node.name.length) * .2 * sway);
        c.globalAlpha = node.light * quiet;
        c.drawImage(node.art, -l, -l, l * 2, l * 2);
        c.restore();
      }
    });
    c.globalAlpha = 1;
    this.label(order);
  }

  // Labels give way to whatever is nearer the front, so they never pile up.
  label(order) {
    const placed = [], rank = node => (node === this.lead ? 100 : 0) + (node.project ? 40 : 0) + (node.on ? 20 : 0) + node.z;
    for (const node of [...order].sort((a, b) => rank(b) - rank(a))) {
      const {el} = node, lift = (node.project ? 41 : 11) * node.s, w = node.w + 8, h = node.h + 4;
      const x = clamp(node.x, w / 2, this.width - w / 2), box = [x - w / 2, node.y + lift, x + w / 2, node.y + lift + h];
      const wanted = node.o > .8 && (node === this.lead || node.on || (node.project ? node.z > -.5 : !this.small && node.z > .1));
      const clear = wanted && (node === this.lead || !placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]));
      if (clear) placed.push(box);
      if (node.project) { const r = 24 * node.s; placed.push([node.x - r, node.y - r, node.x + r, node.y + r]); }
      el.style.transform = `translate(${node.x.toFixed(1)}px, ${(node.y + lift).toFixed(1)}px)`;
      el.style.setProperty('--slide', (x - node.x).toFixed(1) + 'px');
      el.style.setProperty('--grab', (node.project ? 78 * node.s : 30).toFixed(0) + 'px');
      el.style.zIndex = Math.round((node.z + 2) * 20) + (node.project ? 1 : 0);
      if (node.shown !== clear) { node.shown = clear; el.classList.toggle('is-named', clear); }
    }
  }
}
