// The branch along the top. Its tags hang and swing, and it lifts out of the way while you read down a page.
import {hang} from './sway.js';

export function startBar({hide = true} = {}) {
  const bar = document.querySelector('.bar'), menu = bar.querySelector('.bar-menu'), links = [...bar.querySelectorAll('nav a')], contact = bar.querySelector('.bar-contact');
  const open = yes => { bar.classList.toggle('is-open', yes); menu.setAttribute('aria-expanded', yes); };
  menu.addEventListener('click', () => open(!bar.classList.contains('is-open')));
  bar.querySelector('nav').addEventListener('click', event => { if (event.target.closest('a')) open(false); });
  document.addEventListener('click', event => { if (!bar.contains(event.target)) open(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && bar.classList.contains('is-open')) { open(false); menu.focus(); } });

  const tags = links.map((link, i) => hang(link, {period: 1.15 + i % 3 * .16, drag: 1.5, breeze: .55, rest: [-1.1, .9, -.6, 1.2, -.9][i % 5]}));
  const lamp = hang(contact, {period: 1.55, drag: 1.1, breeze: .7});
  hang(menu, {period: 1.3, drag: 1.5, breeze: .6, rest: -1});
  // The tag for where you are drops on its string, and both it and the last one swing from the jolt.
  new MutationObserver(changes => { for (const {target} of changes) tags[links.indexOf(target)]?.push(target.hasAttribute('aria-current') ? 60 : -40); })
    .observe(bar, {subtree: true, attributes: true, attributeFilter: ['aria-current']});

  let before = scrollY;
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - before) < 8) return;
    const away = hide && scrollY > before && scrollY > 260;
    if (bar.classList.contains('is-away') !== away) { bar.classList.toggle('is-away', away); if (!away) { tags.forEach((tag, i) => tag.push(i % 2 ? 46 : -46)); lamp.push(50); } }
    if (away) open(false);
    before = scrollY;
  }, {passive: true});
}
