// Maps the existing page sections onto the scene: where each stop sits in the scroll,
// which panel is showing, and which seasonal colours the interface uses.
import {SEASONS, STOPS, MOTION} from './seasons.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class ScrollOverlay {
  constructor(onMove) {
    this.root = document.documentElement;
    this.onMove = onMove;
    this.stops = STOPS.map(config => {
      const element = document.querySelector(`[data-stop="${config.id}"]`);
      return {config, element, view: element.querySelector('.stop-view'), start: 0, end: 0};
    });
    this.abort = new AbortController();
    const {signal} = this.abort;
    addEventListener('scroll', () => this.read(), {passive: true, signal});
    addEventListener('resize', () => this.measure(), {passive: true, signal});
    this.sizes = new ResizeObserver(() => this.measure());
    for (const stop of this.stops) this.sizes.observe(stop.view);

    document.querySelector('.season-continue')?.addEventListener('click', event => {
      event.preventDefault();
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({top: this.stops[1].start + innerHeight * .06, behavior: still ? 'instant' : 'smooth'});
    }, {signal});
    this.measure();

    // The page is still growing when the browser follows a #link, so land on it again once settled.
    if (location.hash.length > 1) {
      let moved = false;
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => { moved = true; }, {passive: true, once: true, signal});
      const settle = () => { if (!moved) { this.measure(); dispatchEvent(new HashChangeEvent('hashchange')); } };
      if (document.readyState === 'complete') settle();
      else addEventListener('load', () => document.fonts.ready.then(() => setTimeout(settle, 80)), {once: true, signal});
    }
  }

  measure() {
    const vh = innerHeight;
    for (const stop of this.stops) {
      const height = stop.view.offsetHeight;
      // Panels taller than the screen scroll through fully before they hold.
      stop.view.style.top = Math.min(0, vh - height) + 'px';
      stop.start = stop.element.getBoundingClientRect().top + scrollY;
      stop.end = Math.max(stop.start, stop.start + stop.element.offsetHeight - vh);
    }
    this.limit = document.documentElement.scrollHeight - vh;
    this.read();
  }

  read() {
    const y = clamp(scrollY, 0, this.limit), vh = innerHeight, last = this.stops.length - 1;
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
      const active = y > stop.start - vh * early && (i === last || y < stop.end + vh * .34);
      if (stop.active !== active) {
        stop.active = active;
        stop.element.classList.toggle('is-active', active);
        if (active) stop.element.dispatchEvent(new Event('stop-active'));
      }
    });
    const nearest = STOPS[Math.round(position)];
    if (this.current !== nearest) {
      this.current = nearest;
      const {accent, accentSoft, tint, night, glow} = SEASONS[nearest.season].ui;
      this.root.dataset.season = nearest.season;
      this.root.dataset.at = nearest.id;
      this.root.style.setProperty('--season-accent', accent);
      this.root.style.setProperty('--season-soft', accentSoft);
      this.root.style.setProperty('--season-tint', tint);
      this.root.style.setProperty('--season-night', night);
      this.root.style.setProperty('--season-glow', glow);
    }
    this.position = position;
    this.onMove(position);
  }

  dispose() {
    this.abort.abort();
    this.sizes.disconnect();
  }
}
