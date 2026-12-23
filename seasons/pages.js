// Small behaviours shared by every page except the homepage.
const root = document.documentElement, body = document.body;
const $ = (selector, from = document) => from.querySelector(selector), $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---- the bar
const bar = $('.bar'), menu = $('.bar-menu'), theme = $('.bar-theme');
const label = () => theme.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
label();
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('karthik-beige-theme', root.dataset.theme); } catch {}
  label();
});
const openMenu = open => { bar.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', open); };
menu.addEventListener('click', () => openMenu(!bar.classList.contains('is-open')));
document.addEventListener('click', event => { if (!bar.contains(event.target)) openMenu(false); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && bar.classList.contains('is-open')) { openMenu(false); menu.focus(); } });
let before = scrollY;
addEventListener('scroll', () => {
  if (Math.abs(scrollY - before) < 8) return;
  const away = scrollY > before && scrollY > 260;
  bar.classList.toggle('is-away', away);
  if (away) openMenu(false);
  before = scrollY;
}, {passive: true});

// ---- where you are on the page
const links = $$('.index a'), parts = links.map(link => $(link.hash));
if (links.length) {
  const mark = () => {
    const end = scrollY + innerHeight > root.scrollHeight - 260;
    let at = end ? parts.length - 1 : parts.findLastIndex(part => part.getBoundingClientRect().top < innerHeight * .38);
    links.forEach((link, i) => i === Math.max(0, at) ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
  };
  addEventListener('scroll', mark, {passive: true});
  mark();
}

// ---- pictures, full size
const viewer = $('.viewer'), picture = $('img', viewer), caption = $('figcaption span', viewer), original = $('figcaption a', viewer);
const slides = $$('a.zoom').flatMap(link => (link.dataset.pages || link.dataset.src || link.getAttribute('href')).split(',').map((src, n) => ({link, src, n})));
let slide = 0;
function show(i) {
  slide = (i + slides.length) % slides.length;
  const {link, src} = slides[slide];
  picture.src = src;
  picture.alt = $('img', link)?.alt || link.dataset.title;
  caption.textContent = link.dataset.title;
  original.href = link.href;
}
for (const link of $$('a.zoom')) link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || !viewer.showModal) return;
  event.preventDefault();
  viewer.classList.toggle('is-single', slides.length < 2);
  show(slides.findIndex(s => s.link === link));
  viewer.showModal();
});
$('.viewer-prev').addEventListener('click', () => show(slide - 1));
$('.viewer-next').addEventListener('click', () => show(slide + 1));
$('.viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener('keydown', event => { const by = {ArrowLeft: -1, ArrowRight: 1}[event.key]; if (by) show(slide + by); });

// ---- a few leaves or petals across the sky
const air = $('.air');
if (air && !still.matches) {
  const c = air.getContext('2d'), colors = {dusk: ['#ffb765', '#e8763a', '#ffd9a0'], autumn: ['#d95d24', '#e8a832', '#a8341f'], summer: ['#ffffff', '#fff3b8'], spring: ['#ffc4d8', '#ffffff', '#f79fbd']}[body.dataset.sky];
  const bits = Array.from({length: innerWidth < 768 ? 10 : 20}, (_, i) => ({x: i * .618 % 1, y: i * .377 % 1, s: 4 + i % 4 * 1.6, v: .025 + i % 5 * .008, p: i * 1.7}));
  let w, h, seen = true, frame = 0, last = 0;
  const size = () => { const r = Math.min(2, devicePixelRatio); w = air.clientWidth; h = air.clientHeight; air.width = w * r; air.height = h * r; c.scale(r, r); };
  const draw = now => {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000;
    last = now;
    c.clearRect(0, 0, w, h);
    bits.forEach((b, i) => {
      b.y += b.v * dt * 1.6; b.x += (b.v * .7 + Math.sin(t * .7 + b.p) * .008) * dt;
      if (b.y > 1.04) b.y = -.04; if (b.x > 1.03) b.x = -.03;
      c.save(); c.translate(b.x * w, b.y * h); c.rotate(t * .5 + b.p); c.scale(1, .35 + .65 * Math.abs(Math.sin(t * 1.1 + b.p)));
      c.globalAlpha = .8; c.fillStyle = colors[i % colors.length];
      c.beginPath(); c.moveTo(0, -b.s * 1.5); c.quadraticCurveTo(b.s * 1.15, 0, 0, b.s * 1.5); c.quadraticCurveTo(-b.s * 1.15, 0, 0, -b.s * 1.5); c.fill(); c.restore();
    });
    wake();
  };
  const wake = () => { if (!frame && seen && !document.hidden && !still.matches) frame = requestAnimationFrame(draw); };
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(air);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(size).observe(air);
  wake();
}

// ---- Parkinson's: the two models' recorded results
const models = $('[data-lab="models"]');
if (models) {
  const data = {tree: [7, 3, 3, 26], boost: [9, 1, 1, 28]}, cells = $$('td', models), box = $('.switch input', models), dots = $('.dots', models), buttons = $$('[data-model]', models);
  dots.append(...Array.from({length: 39}, () => document.createElement('i')));
  const percent = (a, b) => (a / b * 100).toFixed(1) + '%';
  const render = () => {
    const v = data[buttons.find(b => b.ariaPressed === 'true').dataset.model], [tn, fp, fn, tp] = v, right = tn + tp;
    $$('i', dots).forEach((dot, i) => dot.classList.toggle('wrong', i >= right));
    cells.forEach((cell, i) => { cell.textContent = box.checked ? percent(v[i], i < 2 ? tn + fp : fn + tp) : v[i]; });
    $('[data-note]', models).textContent = `${right} correct, ${39 - right} errors, ${(right / 39 * 100).toFixed(2)}% test accuracy`;
    $('[data-out="specificity"]', models).textContent = percent(tn, tn + fp);
    $('[data-out="sensitivity"]', models).textContent = percent(tp, tp + fn);
    $('[data-out="precision"]', models).textContent = percent(tp, tp + fp);
  };
  for (const button of buttons) button.addEventListener('click', () => { buttons.forEach(b => b.setAttribute('aria-pressed', b === button)); render(); });
  box.addEventListener('change', render);
  render();
}

// ---- road safety: reported endpoints, as they are or indexed to 100
const roads = $('[data-lab="roads"]');
if (roads) {
  const rows = [['Road traffic death rate', [[2006, 4.7], [2016, 2.2]]], ['Road traffic injury-rate measure', [[2008, 12.2], [2016, 10.3]]]], box = $('.switch input', roads);
  $('.bars', roads).innerHTML = rows.map(([name, ends]) => `<div><b>${name}</b>${ends.map(([year]) => `<div class="bar-row"><span>${year}</span><i></i><span></span></div>`).join('')}</div>`).join('');
  const lines = $$('.bar-row', roads), ends = rows.flatMap(([, [a, b]]) => [[a[1], a[1]], [b[1], a[1]]]);
  const render = () => {
    lines.forEach((line, i) => { const [value, first] = ends[i]; $('i', line).style.width = value / first * 100 + '%'; line.lastElementChild.textContent = (box.checked ? value / first * 100 : value).toFixed(1); });
    $('[data-note]', roads).textContent = box.checked ? 'Indexed values compare relative changes, not counts or causal effects.' : 'Original reported values. Each measure uses its own bar scale; do not compare bar length between measures.';
  };
  box.addEventListener('change', render);
  render();
}

// ---- the tri-star drawing
$('[data-spin]')?.addEventListener('click', ({currentTarget: button}) => {
  const paused = body.classList.toggle('is-still');
  button.setAttribute('aria-pressed', paused);
  button.textContent = paused ? 'spin the wheel' : 'pause the wheel';
});

// ---- all projects: search and filter
const search = $('#ap-search-input');
if (search) {
  const cards = $$('.projects li'), filters = $$('[data-filter]'), results = $('#ap-results'), empty = $('.empty');
  const render = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean), kind = filters.find(f => f.ariaPressed === 'true').dataset.filter;
    let count = 0;
    for (const card of cards) {
      const text = (card.dataset.search + ' ' + card.textContent).toLowerCase(), fits = (kind === 'all' || card.dataset.category === kind) && words.every(word => text.includes(word));
      card.hidden = !fits;
      count += fits;
    }
    results.textContent = `Showing ${count} ${count === 1 ? 'project' : 'projects'}`;
    empty.hidden = count > 0;
  };
  const pick = button => { filters.forEach(f => f.setAttribute('aria-pressed', f === button)); render(); };
  for (const button of filters) button.addEventListener('click', () => pick(button));
  search.addEventListener('input', render);
  $('button', empty).addEventListener('click', () => { search.value = ''; pick(filters[0]); search.focus(); });
}
