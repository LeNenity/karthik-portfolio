// The bar along the top: its menu on small screens, and stepping aside while you read down a page.
export function startBar({hide = true} = {}) {
  const bar = document.querySelector('.bar'), menu = bar.querySelector('.bar-menu');
  const open = yes => { bar.classList.toggle('is-open', yes); menu.setAttribute('aria-expanded', yes); };
  menu.addEventListener('click', () => open(!bar.classList.contains('is-open')));
  bar.querySelector('nav').addEventListener('click', event => { if (event.target.closest('a')) open(false); });
  document.addEventListener('click', event => { if (!bar.contains(event.target)) open(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && bar.classList.contains('is-open')) { open(false); menu.focus(); } });
  let before = scrollY;
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - before) < 8) return;
    const away = hide && scrollY > before && scrollY > 260;
    bar.classList.toggle('is-away', away);
    if (away) open(false);
    before = scrollY;
  }, {passive: true});
}
