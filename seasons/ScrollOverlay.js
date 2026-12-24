// Maps the page's sections onto the scene: where each stop sits in the scroll, which panel is
// showing, which seasonal colours the interface uses, and how you travel between sections.
import {SEASONS, STOPS, MOTION} from './seasons.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SECTIONS = {home: 'hero', about: 'about', skills: 'skills', projects: 'projects', contact: 'contact'};

export class ScrollOverlay {
  constructor(onMove, onTravel) {
    this.root = document.documentElement;
    this.onMove = onMove; this.onTravel = onTravel;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.stops = STOPS.map(config => {
      const element = document.querySelector(`[data-stop="${config.id}"]`);
      return {config, element, view: element.querySelector('.stop-view'), start: 0, end: 0};
    });
    this.links = [...document.querySelectorAll('.bar a[href^="#"], .vine a')];
    this.vine = document.querySelector('.vine');
    this.away = false;
    this.abort = new AbortController();
    const {signal} = this.abort;
    addEventListener('scroll', () => this.read(), {passive: true, signal});
    addEventListener('resize', () => this.measure(), {passive: true, signal});
    this.sizes = new ResizeObserver(() => this.measure());
    for (const stop of this.stops) this.sizes.observe(stop.view);
    // Taking over by hand always wins.
    for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, event => { if (type !== 'keydown' || /^(Arrow|Page|Home|End| )/.test(event.key)) this.land(); }, {passive: true, signal});

    document.addEventListener('click', event => {
      if (this.away) return;
      const link = event.target.closest('a[href^="#"]'), id = link && SECTIONS[link.hash.slice(1)];
      if (!id || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(history.state, '', link.hash);
      this.glide(id);
    }, {signal});
    addEventListener('popstate', () => { if (this.away || !/(^|\/)(index\.html)?$/.test(location.pathname)) return; this.glide(SECTIONS[location.hash.slice(1)] || 'hero'); }, {signal});
    this.measure();

    // The page is still growing when the browser follows a #link, so land on it once more when it has settled.
    const id = SECTIONS[location.hash.slice(1)];
    if (id && id !== 'hero') {
      let moved = false;
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => { moved = true; }, {passive: true, once: true, signal});
      const settle = () => { if (!moved) { this.measure(); this.jump(id); } };
      settle();
      this.settled = document.fonts.ready.then(settle);
      addEventListener('load', () => setTimeout(settle, 60), {once: true, signal});
    }
  }

  target(id) { const i = this.stops.findIndex(stop => stop.config.id === id), stop = this.stops[i]; return {i, top: i ? Math.min(this.limit, stop.start + innerHeight * .06) : 0}; }

  jump(id) { scrollTo({top: this.target(id).top, behavior: 'instant'}); this.read(); }

  /** Straight there: the words fade, the camera makes one move, and only the last stop speaks. */
  glide(id) {
    const {i, top} = this.target(id), from = this.position, far = Math.abs(i - from);
    if (this.reduced.matches || far < .3) { this.land(); scrollTo({top, behavior: this.reduced.matches ? 'instant' : 'smooth'}); return; }
    this.gliding = {top};
    this.root.classList.add('is-gliding');
    for (const stop of this.stops) this.activate(stop, false);
    this.paint(STOPS[i]);
    const seconds = this.onTravel(i, clamp(1.05 + far * .12, 1.1, 1.5));
    clearTimeout(this.timer);
    // The page itself moves once its words are gone, and the next ones come in while the camera is still settling.
    this.timer = setTimeout(() => { scrollTo({top, behavior: 'instant'}); this.timer = setTimeout(() => this.land(), seconds * 700 - 210); }, 210);
  }

  /** While another page is showing, and back again. */
  leave() { this.land(); this.away = true; }
  comeBack(hash, y) { this.away = false; this.current = null; this.measure(); if (y === null) this.jump(SECTIONS[hash.slice(1)] || 'hero'); else { scrollTo({top: y, behavior: 'instant'}); this.read(); } }

  land() {
    if (!this.gliding) return;
    clearTimeout(this.timer);
    if (Math.abs(scrollY - this.gliding.top) > 2) scrollTo({top: this.gliding.top, behavior: 'instant'});
    this.gliding = null;
    this.root.classList.remove('is-gliding');
    this.read();
  }

  measure() {
    if (this.away) return;
    const vh = innerHeight;
    for (const stop of this.stops) {
      const height = stop.view.offsetHeight;
      // Panels taller than the screen scroll through fully before they hold.
      stop.view.style.top = Math.min(0, vh - height) + 'px';
      stop.start = stop.element.getBoundingClientRect().top + scrollY;
      stop.end = Math.max(stop.start, stop.start + stop.element.offsetHeight - vh);
    }
    // The story ends where the footer begins; past that the page simply scrolls.
    const foot = document.querySelector('.foot');
    this.limit = (foot ? foot.getBoundingClientRect().top + scrollY : document.documentElement.scrollHeight) - vh;
    this.read();
  }

  activate(stop, active) {
    if (stop.active === active) return;
    stop.active = active;
    stop.element.classList.toggle('is-active', active);
    if (active) stop.element.dispatchEvent(new Event('stop-active'));
    // Nothing left behind keeps the keyboard, so nothing left behind stays on screen.
    else if (stop.element.contains(document.activeElement)) document.activeElement.blur();
  }

  read() {
    if (this.gliding || this.away) return;
    const y = clamp(scrollY, 0, this.limit), vh = innerHeight, last = this.stops.length - 1;
    this.root.classList.toggle('has-scrolled', y > 12);
    let position = last;
    for (let i = 0; i <= last; i++) {
      const {start, end} = this.stops[i];
      if (y <= end || i === last) {
        const drift = MOTION.holdDrift;
        if (y >= start) position = i + (end > start ? clamp((y - start) / (end - start), 0, 1) * 2 - 1 : 0) * drift;
        else {
          const from = this.stops[i - 1].end;
          position = i - 1 + drift + (y - from) / Math.max(1, start - from) * (1 - drift * 2);
        }
        break;
      }
    }
    position = clamp(position, 0, last);
    this.stops.forEach((stop, i) => {
      // The farewell has no panel behind it, so it waits until it is clear of the tree.
      const early = i === last ? .1 : .4;
      this.activate(stop, y > stop.start - vh * early && (i === last || y < stop.end + vh * .34));
    });
    this.paint(STOPS[Math.round(position)]);
    this.position = position;
    this.onMove(position);
  }

  /** The interface takes on the colours of the season it is standing in. */
  paint(stop) {
    if (this.current === stop) return;
    this.current = stop;
    const {accent, accentSoft, tint} = SEASONS[stop.season].ui, {root} = this;
    root.dataset.season = stop.season;
    root.dataset.at = stop.id;
    root.style.setProperty('--season-accent', accent);
    root.style.setProperty('--season-soft', accentSoft);
    root.style.setProperty('--season-tint', tint);
    for (const link of this.links) {
      const id = SECTIONS[link.hash.slice(1)], here = id === stop.id || (!link.closest('.vine') && id === 'about' && stop.id === 'skills');
      if (here) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
      if (here && link.closest('.vine')) this.vine.style.setProperty('--at', [...this.vine.querySelectorAll('a')].indexOf(link));
    }
  }

  dispose() {
    this.abort.abort();
    this.sizes.disconnect();
  }
}
