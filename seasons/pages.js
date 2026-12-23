// Small behaviours shared by every page except the homepage.
import {playScene} from './scenes.js?v=1';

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
  // The page's own mark travels down the index with you.
  const rider = document.createElement('i'), sign = $('.mark path');
  rider.innerHTML = sign ? `<svg viewBox="0 0 24 24"><path d="${sign.getAttribute('d')}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '';
  $('.index').append(rider);
  const mark = () => {
    const end = scrollY + innerHeight > root.scrollHeight - 260;
    let at = end ? parts.length - 1 : parts.findLastIndex(part => part.getBoundingClientRect().top < innerHeight * .38);
    links.forEach((link, i) => i === Math.max(0, at) ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
    const here = links[Math.max(0, at)];
    rider.style.translate = `0 ${here.offsetTop + (here.offsetHeight - 26) / 2}px`;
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

// ---- the moving picture at the top
playScene(still);

// ---- things arrive as you reach them
root.classList.add('is-live');
if (root.classList.contains('moves')) {
  const heading = $('.title h1');
  heading.innerHTML = heading.textContent.trim().split(/\s+/).map((word, i) => `<span class="w" style="--i:${i}">${word.replace('&', '&amp;')}</span>`).join(' ');
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting || entry.boundingClientRect.top < 0) { entry.target.classList.add('in'); watch.unobserve(entry.target); }
  }, {rootMargin: '0px 0px -9% 0px', threshold: .08});
  const groups = '.sheet h2, .glance > div, .photo, .story > div, article li, .facts > div, article section > p, .lab, .table, article details, .onward-card';
  for (const item of $$(groups)) {
    if (item.closest('details') && item.tagName === 'LI' || item.closest('.projects a') && item.tagName === 'H2') continue;
    item.classList.add('arrive');
    if (item.matches('.photo, .story > div, .facts > div, .tools li')) item.style.setProperty('--i', [...item.parentElement.children].indexOf(item) % (item.matches('.photo') ? 3 : 12));
    watch.observe(item);
  }
  for (const item of $$('.wall li')) $('.photo', item)?.style.setProperty('--i', [...item.parentElement.children].indexOf(item) % 3);

  // Numbers count up, keeping whatever is around them.
  const counter = new IntersectionObserver(entries => {
    for (const {isIntersecting, target} of entries) {
      if (!isIntersecting) continue;
      counter.unobserve(target);
      const text = target.textContent, found = text.match(/\d[\d,]*\.?\d*/g);
      if (!found || /[→–≤]/.test(text)) continue;
      const end = Number(found[0].replace(/,/g, '')), places = (found[0].split('.')[1] || '').length, comma = found[0].includes(','), pad = /^0\d/.test(found[0]), start = performance.now();
      target.style.minWidth = target.offsetWidth + 'px';
      const run = now => {
        const t = Math.min(1, (now - start) / 1300), value = end * (1 - Math.pow(1 - t, 4));
        let shown = comma ? Math.round(value).toLocaleString('en') : value.toFixed(places);
        if (pad) shown = shown.padStart(2, '0');
        target.textContent = t < 1 ? text.replace(found[0], shown) : text;
        if (t < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    }
  }, {threshold: .6});
  for (const number of $$('.glance dd')) counter.observe(number);

  // The dotted path between steps draws itself as you read down it.
  const steps = $$('.steps li');
  if (steps.length) {
    const draw = () => { for (const step of steps) { const box = step.getBoundingClientRect(), k = (innerHeight * .62 - box.top) / box.height; step.style.setProperty('--drawn', Math.min(1, Math.max(0, k)).toFixed(3)); step.classList.toggle('is-past', k > .02); } };
    addEventListener('scroll', draw, {passive: true});
    draw();
  }
}

// ---- all projects: the lanterns follow the pointer and the search
const lamps = $$('.row a');
for (const lamp of lamps) {
  const card = $(`[data-slug="${lamp.dataset.lamp}"]`);
  card.addEventListener('pointerenter', () => lamp.classList.add('is-lit'));
  card.addEventListener('pointerleave', () => lamp.classList.remove('is-lit'));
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
      lamps.find(lamp => lamp.dataset.lamp === card.dataset.slug)?.classList.toggle('is-dim', !fits);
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
