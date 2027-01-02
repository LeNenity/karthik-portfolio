// The branch along the top. Its tags hang from it on strings, and it lifts out of the way while you read down a page.
import {hang} from './sway.js';

// The branch as drawn (branch.svg, 920 wide): its middle and half its thickness, every 40.
const BRANCH = [[48, 8], [47.5, 8], [46.5, 7.5], [46.5, 7.2], [46.5, 7], [46.5, 6.8], [46, 6.5], [44, 6.2], [40.5, 6], [37.5, 5.5], [36, 5], [36.5, 5], [38.5, 5], [40.5, 5], [41.5, 5], [41.5, 4.7], [42, 4.5], [44, 4], [47, 4], [49.5, 3.5], [50.5, 3.3], [49, 3], [46.5, 2.5]];

export function startBar({hide = true, signal} = {}) {
  const bar = document.querySelector('.bar'), menu = bar.querySelector('.bar-menu'), links = [...bar.querySelectorAll('nav a')], contact = bar.querySelector('.bar-contact');
  const open = yes => { bar.classList.toggle('is-open', yes); menu.setAttribute('aria-expanded', yes); };
  menu.addEventListener('click', () => open(!bar.classList.contains('is-open')));
  bar.querySelector('nav').addEventListener('click', event => { if (event.target.closest('a')) open(false); });
  document.addEventListener('click', event => { if (!bar.contains(event.target)) open(false); }, {signal});
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && bar.classList.contains('is-open')) { open(false); menu.focus(); } }, {signal});

  const calm = {drag: 2.6, breeze: .09, touch: .1};
  const tags = links.map((link, i) => hang(link, {period: 1.3 + i % 3 * .16, ...calm, rest: [-.7, .5, -.4, .7, -.5][i % 5]}));
  const lamp = hang(contact, {period: 1.7, ...calm, breeze: .14});
  hang(menu, {period: 1.4, ...calm, rest: -.6});

  // Every string is wound round the branch where the branch really is, and reaches from there to its tag.
  const limb = bar.querySelector('.limb'), small = matchMedia('(max-width: 900px)'), ties = [];
  const lay = () => {
    // Also asked as a page leaves, when there is nothing left to measure.
    if (!bar.isConnected || !limb.offsetWidth) return;
    const wide = small.matches ? 760 : limb.offsetWidth, scale = wide / 920; let n = 0;
    for (const el of small.matches ? [menu, contact] : [...links, contact]) {
      let x = el.offsetWidth / 2; for (let up = el; up && up !== bar; up = up.offsetParent) x += up.offsetLeft;
      const at = Math.max(0, Math.min(BRANCH.length - 1.001, (x - limb.offsetLeft) / scale / 40)), i = Math.floor(at), k = at - i, [y, r] = BRANCH[i].map((v, c) => (v + (BRANCH[i + 1][c] - v) * k) * scale);
      const tie = ties[n] ||= bar.insertBefore(Object.assign(document.createElement('i'), {className: 'tie'}), menu); n++;
      tie.style.cssText = `left:${x.toFixed(1)}px;top:${(y - r - 1.5).toFixed(1)}px;height:${(r * 2 + 3).toFixed(1)}px`;
      el.style.setProperty('--string', (el.offsetTop - y - r + 1).toFixed(1) + 'px');
    }
    ties.splice(n).forEach(tie => tie.remove());
  };
  lay(); document.fonts.ready.then(lay); new ResizeObserver(lay).observe(bar); small.addEventListener('change', lay, {signal});

  // The tag for where you are drops on its string, and both it and the last one swing from the jolt.
  new MutationObserver(changes => { for (const {target} of changes) tags[links.indexOf(target)]?.push(target.hasAttribute('aria-current') ? 14 : -9); })
    .observe(bar, {subtree: true, attributes: true, attributeFilter: ['aria-current']});

  const sheet = document.querySelector('.sheet'), paper = () => { if (!sheet?.isConnected) return; const {top, bottom} = sheet.getBoundingClientRect(); bar.classList.toggle('on-paper', top < 30 && bottom > 150); };
  paper();
  let before = scrollY;
  addEventListener('scroll', () => {
    paper();
    if (Math.abs(scrollY - before) < 8) return;
    const away = hide && scrollY > before && scrollY > 260;
    if (bar.classList.contains('is-away') !== away) { bar.classList.toggle('is-away', away); if (!away) { tags.forEach((tag, i) => tag.push(i % 2 ? 13 : -13)); lamp.push(14); } }
    if (away) open(false);
    before = scrollY;
  }, {passive: true, signal});
}
