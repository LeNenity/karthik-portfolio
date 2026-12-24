// The branch along the top. Tags hang from it on tied strings, a small bird keeps the place for the page
// you are on, and the whole branch lifts out of the way while you read down.
import {gsap} from './vendor/gsap.min.js';
import {hang} from './sway.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
// The branch as painted (assets/seasons/limb.webp, 2600 wide): its middle and half its thickness, every 40 px from 1400.
const LIMB = [[48.9, 21.1], [48.0, 20.5], [47.7, 19.9], [47.8, 19.4], [48.3, 18.8], [49.2, 18.3], [50.4, 17.8], [51.7, 17.3], [53.0, 16.8], [54.1, 16.3], [54.8, 15.9], [55.0, 15.5], [54.6, 15.1], [53.8, 14.7], [52.8, 14.3], [51.8, 13.9], [51.0, 13.5], [50.5, 13.1], [50.4, 12.7], [50.7, 12.2], [51.5, 11.8], [52.6, 11.2], [54.1, 10.7], [55.7, 10.0], [57.2, 9.4], [58.2, 8.6], [58.1, 7.7], [56.1, 6.6], [50.9, 5.3], [41.7, 3.6], [24.2, 1.4]];
const BIRD = `<svg viewBox="-26 -34 52 42" width="52" height="42"><g class="legs" fill="none" stroke="#7a4a2a" stroke-width="1.7" stroke-linecap="round"><path d="M-2-6 -3 1M-6 2l3-1 3 1M4-6 4 1M1 2l3-1 3 1"/></g>
<g class="body"><path class="tail" d="M-10-14 -25-10 -24-5 -8-8z" fill="#6b4a35"/><path d="M-13-13C-12-22-3-27 6-26c9 1 13 8 11 14C15-5 6-2-2-4c-7-1-11-4-11-9z" fill="#8a6248"/><path d="M17-15C16-6 7-2-1-4c4-3 8-9 9-17 5-1 9 2 9 6z" fill="#e8713a"/><path d="M6-4c-4 1-8 0-10-1 4-1 7-3 9-6 2 2 2 5 1 7z" fill="#fbe3c8"/>
<g class="head"><circle cx="9" cy="-24" r="8.600" fill="#8a6248"/><path d="M17-27c1 6-3 11-9 11-1-5 2-11 9-11z" fill="#e8713a"/><path d="m16.500-26 6.500 2.200-6 2z" fill="#4a3324"/><circle cx="12.200" cy="-26" r="1.700" fill="#1c120c"/><circle cx="12.800" cy="-26.600" r=".6" fill="#fff"/></g>
<path class="wing" d="M-4-19c7-1 10 3 8 8-3 4-12 6-20 4 6-2 10-6 12-12z" fill="#5f4231"/></g></svg>`;
const NEST = `<svg viewBox="0 0 74 40" width="74" height="40"><g><ellipse cx="29" cy="15" rx="8" ry="10" fill="#bfe0ea" transform="rotate(-14 29 15)"/><ellipse cx="44" cy="15" rx="8" ry="10" fill="#d6edf2" transform="rotate(12 44 15)"/><ellipse cx="36.500" cy="13" rx="8" ry="10.500" fill="#cfe8f0"/><g fill="#7fa9b8"><circle cx="34" cy="8" r=".9"/><circle cx="39" cy="11" r=".8"/><circle cx="27" cy="10" r=".8"/><circle cx="46" cy="9" r=".9"/></g></g><path d="M3 18C12 13 62 13 71 18c-1 13-15 21-34 21S4 31 3 18z" fill="#7b532f"/><g fill="none" stroke-linecap="round" stroke-width="1.900"><path d="M3 19q34-9 68 0M5 24q32 9 64-1M9 30q28 9 57-1M16 35q20 5 42 0" stroke="#c39a62"/><path d="M1 22q36 7 70-4M6 27q34-9 62 1M12 33q26-7 50-2M4 15q30 9 60 2" stroke="#946539"/><path d="M-1 17l12 5M75 15l-13 6M10 35l-6 3M60 34l9 3M20 14l-7-5M56 14l9-5" stroke="#ad8350"/></g></svg>`;
let perch = null;   // where the bird last sat, so on the next page it sets off from there

export function startBar({hide = true, drowsy = false, signal} = {}) {
  const bar = document.querySelector('.bar'), limb = bar.querySelector('.limb'), menu = bar.querySelector('.bar-menu'), nav = bar.querySelector('nav'), links = [...nav.querySelectorAll('a')], contact = bar.querySelector('.bar-contact'), nest = bar.querySelector('.nest');
  const open = yes => { bar.classList.toggle('is-open', yes); menu.setAttribute('aria-expanded', yes); };
  menu.addEventListener('click', () => open(!bar.classList.contains('is-open')));
  nav.addEventListener('click', event => { if (event.target.closest('a')) open(false); });
  document.addEventListener('click', event => { if (!bar.contains(event.target)) open(false); }, {signal});
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && bar.classList.contains('is-open')) { open(false); menu.focus(); } }, {signal});
  nest.insertAdjacentHTML('afterbegin', NEST);

  // ---- strings. Each is wound round the branch where the branch really is, and as long as it needs to be.
  const ties = [], small = matchMedia('(max-width: 900px)');
  const branch = x => { const at = (2600 - (limb.offsetLeft + limb.offsetWidth - x) - 1400) / 40, i = Math.max(0, Math.min(LIMB.length - 2, Math.floor(at))), k = Math.max(0, Math.min(1, at - i)); return {y: LIMB[i][0] + (LIMB[i + 1][0] - LIMB[i][0]) * k, r: LIMB[i][1] + (LIMB[i + 1][1] - LIMB[i][1]) * k}; };
  const left = el => { let x = 0; for (; el && el !== bar; el = el.offsetParent) x += el.offsetLeft; return x; };
  const lay = () => {
    let n = 0;
    const wind = x => { const {y, r} = branch(x), tie = ties[n] ||= bar.insertBefore(Object.assign(document.createElement('i'), {className: 'tie'}), nav); n++; tie.style.cssText = `left:${x.toFixed(1)}px;top:${(y - r - 1.5).toFixed(1)}px;height:${(r * 2 + 3).toFixed(1)}px`; return y + r; };
    for (const el of [...(small.matches ? [menu] : links)]) { const x = left(el), w = el.offsetWidth, top = el.offsetTop; el.style.setProperty('--l', (top + 9 - wind(x + w * .17)).toFixed(1) + 'px'); el.style.setProperty('--r', (top + 9 - wind(x + w * .83)).toFixed(1) + 'px'); }
    const x = left(contact) + contact.offsetWidth / 2; contact.style.setProperty('--l', (contact.offsetTop + 4 - wind(x)).toFixed(1) + 'px');
    ties.splice(n).forEach(tie => tie.remove());
    const home = left(nest) + 37; nest.style.top = (branch(home).y - branch(home).r - 25).toFixed(1) + 'px';
    if (sat && ready && !trip?.isActive()) land(sat, true);
  };

  const gentle = {drag: 2.4, breeze: .1, touch: .1};
  links.forEach((link, i) => hang(link, {period: 1.5 + i % 3 * .2, ...gentle}));
  hang(contact, {period: 1.9, ...gentle, breeze: .16}); hang(menu, {period: 1.6, ...gentle});

  // ---- the bird
  const bird = document.createElement('button'), q = s => bird.querySelector(s);
  Object.assign(bird, {className: 'bird', type: 'button', tabIndex: -1}); bird.setAttribute('aria-hidden', 'true'); bird.innerHTML = BIRD; bar.append(bird);
  let sat = null, ready = false, spotX = 0, spotY = 0, trip = null, facing = 1;
  const seat = el => { const x = el === menu ? left(menu) + menu.offsetWidth + 34 : left(el) + el.offsetWidth * (el === contact ? .8 : .55), {y, r} = branch(x); return {x, y: y - r + 3}; };
  function land(el, now) {
    const to = seat(el), from = {x: spotX, y: spotY}, far = Math.abs(to.x - from.x); sat = el;
    trip?.kill(); perch = to.x;
    if (now || still.matches || far < 6) { spotX = to.x; spotY = to.y; gsap.set(bird, {x: to.x, y: to.y, scale: 1}); return; }
    const way = Math.sign(to.x - from.x); if (way !== facing) { facing = way; gsap.to(bird.firstChild, {scaleX: way, duration: .14}); }
    const hops = Math.max(1, Math.min(4, Math.round(far / 120))), one = Math.min(.3, .2 + far / 2400), body = q('.body'), wing = q('.wing');
    trip = gsap.timeline({onUpdate() { spotX = gsap.getProperty(bird, 'x'); spotY = to.y; }});
    if (far > 520) {
      // Too far to hop: it flies.
      trip.to(body, {rotation: -14, y: 2, duration: .14}).to(bird, {x: to.x, duration: .95, ease: 'power2.inOut'}, .12).to(bird, {y: -6, duration: .42, ease: 'power2.out'}, .12).to(bird, {y: to.y, duration: .5, ease: 'power2.in'}, .56).to(wing, {rotation: -118, duration: .07, repeat: 13, yoyo: true, transformOrigin: '70% 20%'}, .12).to(body, {rotation: 0, y: 0, duration: .5, ease: 'elastic.out(1.1,.5)'}, 1.05);
    } else for (let i = 1; i <= hops; i++) {
      const x = from.x + (to.x - from.x) * i / hops, {y, r} = branch(x), t = (i - 1) * (one + .05);
      trip.to(bird, {x, duration: one, ease: 'none'}, t).to(bird, {y: y - r + 3 - 15, duration: one / 2, ease: 'power2.out'}, t).to(bird, {y: y - r + 3, duration: one / 2, ease: 'power2.in'}, t + one / 2)
        .fromTo(body, {scaleY: .86, scaleX: 1.08}, {scaleY: 1.06, scaleX: .96, duration: one / 2, transformOrigin: '50% 100%'}, t).to(body, {scaleY: .84, scaleX: 1.1, duration: .06}, t + one).to(body, {scaleY: 1, scaleX: 1, duration: .22, ease: 'back.out(3)'}, t + one + .06).to(wing, {rotation: -46, duration: one / 2, yoyo: true, repeat: 1, transformOrigin: '70% 20%'}, t);
    }
    // The tag it lands on dips a little and settles.
    const tag = el.querySelector('span'); if (tag) trip.to(tag, {y: 3, duration: .09, ease: 'power1.out'}, '>-.25').to(tag, {y: 0, duration: .5, ease: 'elastic.out(1,.45)', clearProps: 'transform'});
  }
  const chosen = () => small.matches ? menu : links.find(link => link.hasAttribute('aria-current')) || (contact.hasAttribute('aria-current') ? contact : nest.hasAttribute('aria-current') ? nest : links[0]);
  const flit = () => { if (!bar.isConnected || still.matches) return; const head = q('.head'), pick = Math.random();
    if (!document.hidden && !bar.classList.contains('is-away') && !trip?.isActive()) { if (pick < .5) gsap.timeline().to(head, {rotation: -16, duration: .12, transformOrigin: '40% 90%'}).to(head, {rotation: 9, duration: .13, delay: .55}).to(head, {rotation: 0, duration: .15, delay: .5}); else if (pick < .8) gsap.to(q('.tail'), {rotation: 16, duration: .09, repeat: 3, yoyo: true, transformOrigin: '100% 50%'}); else gsap.timeline().to(head, {x: -7, y: 6, rotation: -34, duration: .22}).to(head, {rotation: -24, duration: .07, repeat: 5, yoyo: true}).to(head, {x: 0, y: 0, rotation: 0, duration: .25}); }
    gsap.delayedCall(2.4 + Math.random() * 3.6, flit); };
  bird.addEventListener('click', () => { if (still.matches || trip?.isActive()) return; const y = spotY; trip = gsap.timeline().to(bird, {y: y - 26, duration: .2, ease: 'power2.out'}).to(bird, {y, duration: .22, ease: 'power2.in'}).to(q('.wing'), {rotation: -118, duration: .06, repeat: 5, yoyo: true, transformOrigin: '70% 20%'}, 0); });

  lay();
  if (perch !== null && bar.offsetWidth) { spotX = Math.max(20, Math.min(bar.offsetWidth - 10, perch)); spotY = branch(spotX).y - branch(spotX).r + 3; gsap.set(bird, {x: spotX, y: spotY}); } else land(chosen(), true);
  sat = chosen(); window.leafStorm.clear.then(() => gsap.delayedCall(.25, () => { ready = true; if (bar.isConnected) land(chosen()); }));
  gsap.delayedCall(3, flit);
  document.fonts.ready.then(lay); new ResizeObserver(lay).observe(bar); small.addEventListener('change', lay, {signal});
  new MutationObserver(() => { const next = chosen(); if (ready && next !== sat) land(next); }).observe(bar, {subtree: true, attributes: true, attributeFilter: ['aria-current']});

  let before = scrollY;
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - before) < 8) return;
    const away = hide && scrollY > before && scrollY > 260 && !document.documentElement.classList.contains('is-gliding');
    show(!away);
    before = scrollY;
  }, {passive: true, signal});
  // On the homepage the scenes fill the screen, so the branch also lifts by itself a moment after you
  // arrive somewhere, and comes back when the pointer goes up to it.
  let nap = 0;
  const busy = () => bar.matches(':hover, :focus-within, .is-open') || scrollY < 260;
  function show(yes) { bar.classList.toggle('is-away', !yes); if (!yes) open(false); clearTimeout(nap); if (yes && drowsy && !small.matches) nap = setTimeout(function rest() { if (busy()) nap = setTimeout(rest, 900); else show(false); }, 2600); }
  if (drowsy) addEventListener('pointermove', event => { if (event.pointerType !== 'touch' && event.clientY < 60 && bar.classList.contains('is-away')) show(true); }, {passive: true, signal});
  if (drowsy) new MutationObserver(() => { if (document.documentElement.classList.contains('is-gliding')) show(true); }).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
}
