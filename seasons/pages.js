// Small behaviours shared by every page except the homepage.
import {startBar} from './bar.js';
import {confetti, playScene} from './scenes.js';
import {startTrain} from './train.js';
import {startScrollBar} from './scrollbar.js';

const $ = (selector, from = document) => from.querySelector(selector), $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const settle = 'cubic-bezier(.19, 1.12, .3, 1)';

export function open() {
  const root = document.documentElement, body = document.body, storm = window.leafStorm, away = new AbortController(), {signal} = away;
  startBar({signal});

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
    addEventListener('scroll', mark, {passive: true, signal});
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
    // A small pop for every certificate opened.
    if (body.dataset.page === 'certificates') confetti(viewer, event.clientX || innerWidth / 2, event.clientY || innerHeight / 2);
  });
  $('.viewer-prev').addEventListener('click', () => show(slide - 1));
  $('.viewer-next').addEventListener('click', () => show(slide + 1));
  $('.viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', event => { const by = {ArrowLeft: -1, ArrowRight: 1}[event.key]; if (by) show(slide + by); });

  // ---- pictures on a wall lean towards the pointer, with a little weight
  if (matchMedia('(hover: hover)').matches && !still.matches) for (const item of $$('.wall li')) {
    const photo = $('.photo', item); if (!photo) continue;
    let rx = 0, ry = 0, up = 0, tx = 0, ty = 0, on = 0, frame = 0;
    const step = () => { rx += (tx - rx) * .16; ry += (ty - ry) * .16; up += (on - up) * .16; for (const [name, value] of [['--rx', rx], ['--ry', ry], ['--up', up]]) photo.style.setProperty(name, value.toFixed(3)); frame = Math.abs(tx - rx) + Math.abs(ty - ry) + Math.abs(on - up) > .01 ? requestAnimationFrame(step) : 0; };
    const lean = (x, y, o) => { tx = x; ty = y; on = o; frame ||= requestAnimationFrame(step); };
    photo.addEventListener('pointermove', e => { const box = item.getBoundingClientRect(), high = photo.offsetHeight, x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / high; photo.style.setProperty('--gx', x * 100 + '%'); photo.style.setProperty('--gy', y * 100 + '%'); lean((x - .5) * 13, (y - .5) * 11, 1); }, {passive: true});
    photo.addEventListener('pointerleave', () => lean(0, 0, 0));
  }

  // ---- the moving picture at the top
  playScene(still, storm.clear, signal);

  startTrain(still, signal); startScrollBar(signal);

  // ---- two of the leaves that brought you here come to rest on the title, then slip off it
  const paper = $('.title-paper');
  if (!still.matches && window.siteTier.level < 3 && root.classList.contains('is-covered')) storm.clear.then(() => {
    const {front} = storm.paint(storm.kindOf(new URL(location.href))), wide = paper.offsetWidth;
    [[.2, 0, 3400, 1], [.74, 4, 4300, -1]].forEach(([at, kind, stay, way]) => {
      const leaf = document.createElement('canvas'), size = 58, x = wide * at; leaf.width = leaf.height = 116; leaf.getContext('2d').drawImage(front[kind], 0, 0, 116, 116); leaf.setAttribute('aria-hidden', 'true');
      leaf.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;z-index:4;pointer-events:none;will-change:transform`; paper.append(leaf);
      const pose = (dx, y, turn, flat = 1, opacity = 1) => ({transform: `translate(${(x + dx).toFixed(0)}px,${y}px) rotate(${turn}deg) scaleY(${flat})`, opacity}), whole = 900 + stay + 900, t = ms => ms / whole;
      leaf.animate([{...pose(-150 * way, -330, -150 * way), easing: 'ease-in-out'}, {...pose(50 * way, -200, -40 * way, .7), offset: t(300), easing: 'ease-in-out'}, {...pose(-26 * way, -100, -110 * way, .9), offset: t(600), easing: 'ease-in-out'}, {...pose(0, -size * .66, -76 * way, .62), offset: t(900), easing: 'ease-out'}, {...pose(0, -size * .64, -72 * way, .6), offset: t(900 + stay * .8), easing: 'ease-in'},
        {...pose(16 * way, -size * .5, -50 * way, .7), offset: t(900 + stay), easing: 'ease-in'}, {...pose(90 * way, 190, 40 * way, .9), offset: t(900 + stay + 500)}, pose(40 * way, 420, 120 * way, .6, 0)], {duration: whole, fill: 'both'}).finished.then(() => leaf.remove(), () => {});
    });
  });

  // ---- things arrive as you reach them
  root.classList.add('is-live');
  // The page is ready behind the leaves: let them go once the first frame of the picture is painted.
  requestAnimationFrame(() => requestAnimationFrame(() => storm.release()));
  if (root.classList.contains('moves')) {
    const heading = $('.title h1');
    heading.innerHTML = heading.textContent.trim().split(/\s+/).map((word, i) => `<span class="w" style="--i:${i}">${word.replace('&', '&amp;')}</span>`).join(' ');
    const watchers = [];
    storm.clear.then(() => watchers.forEach(start => start()));
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting || entry.boundingClientRect.top < 0) { entry.target.classList.add('in'); watch.unobserve(entry.target); }
    }, {rootMargin: '0px 0px -9% 0px', threshold: .08});
    const groups = '.sheet h2, .glance > div, .photo, .story > div, article li, .facts > div, article section > p, .lab, .table, article details';
    for (const item of $$(groups)) {
      if (item.closest('details') && item.tagName === 'LI' || item.closest('.projects a') && item.tagName === 'H2') continue;
      item.classList.add('arrive');
      if (item.matches('.photo, .story > div, .facts > div, .tools li')) item.style.setProperty('--i', [...item.parentElement.children].indexOf(item) % (item.matches('.photo') ? 3 : 12));
      watchers.push(() => watch.observe(item));
    }
    for (const item of $$('.wall li')) $('.photo', item)?.style.setProperty('--i', [...item.parentElement.children].indexOf(item) % 3);

    // Numbers count up, keeping whatever is around them. The finished number stays in place, unseen, and the count is
    // painted over it, so nothing on the page can move while the digits change width.
    const counter = new IntersectionObserver(entries => {
      for (const {isIntersecting, target} of entries) {
        if (!isIntersecting) continue;
        counter.unobserve(target);
        const text = target.textContent, found = text.match(/\d[\d,]*\.?\d*/g);
        if (!found || /[→–≤]/.test(text)) continue;
        const end = Number(found[0].replace(/,/g, '')), places = (found[0].split('.')[1] || '').length, comma = found[0].includes(','), pad = /^0\d/.test(found[0]), start = performance.now();
        target.classList.add('is-counting');
        const run = now => {
          const t = Math.min(1, (now - start) / 1300), value = end * (1 - Math.pow(1 - t, 4));
          let shown = comma ? Math.round(value).toLocaleString('en') : value.toFixed(places);
          if (pad) shown = shown.padStart(2, '0');
          target.dataset.shown = text.replace(found[0], shown);
          if (t < 1) requestAnimationFrame(run); else { target.classList.remove('is-counting'); delete target.dataset.shown; }
        };
        requestAnimationFrame(run);
      }
    }, {threshold: .6});
    for (const number of $$('.glance dd')) watchers.push(() => counter.observe(number));

    // The dotted path between steps draws itself as you read down it.
    const steps = $$('.steps li');
    if (steps.length) {
      const draw = () => { for (const step of steps) { const box = step.getBoundingClientRect(), k = (innerHeight * .62 - box.top) / box.height; step.style.setProperty('--drawn', Math.min(1, Math.max(0, k)).toFixed(3)); step.classList.toggle('is-past', k > .02); } };
      addEventListener('scroll', draw, {passive: true, signal});
      draw();
    }
  }

  // ---- all projects: the lanterns follow the pointer and the search
  const lamps = $$('.lamps a');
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

  // ---- one highlight slides between choices
  for (const group of $$('.choice')) {
    const pill = document.createElement('i'), place = () => { const on = $('[aria-pressed="true"]', group); Object.assign(pill.style, {translate: `${on.offsetLeft}px ${on.offsetTop}px`, width: on.offsetWidth + 'px', height: on.offsetHeight + 'px'}); };
    group.prepend(pill); group.classList.add('glides');
    new MutationObserver(place).observe(group, {subtree: true, attributes: true, attributeFilter: ['aria-pressed']});
    new ResizeObserver(place).observe(group);
  }

  // ---- all projects: search and filter. Cards that stay slide to their new places, the rest lift off or drop in.
  const search = $('#ap-search-input');
  if (search) {
    const list = $('.projects'), cards = $$('li', list), filters = $$('[data-filter]'), number = $('#ap-results b'), empty = $('.empty'), leaving = new Set();
    const clean = card => { for (const key of ['position', 'left', 'top', 'width', 'zIndex', 'pointerEvents']) card.style[key] = ''; leaving.delete(card); };
    const render = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean), kind = filters.find(f => f.ariaPressed === 'true').dataset.filter, moves = !still.matches;
      const fits = card => { const text = (card.dataset.search + ' ' + card.textContent).toLowerCase(); return (kind === 'all' || card.dataset.category === kind) && words.every(word => text.includes(word)); };
      // Measure where everything is now, mid-flight or not, so a new choice can interrupt the last one.
      const before = new Map(cards.filter(card => !card.hidden).map(card => [card, card.getBoundingClientRect()])), was = list.getBoundingClientRect(), high = list.offsetHeight;
      for (const card of cards) for (const a of card.getAnimations()) a.cancel();
      let count = 0;
      for (const card of cards) {
        const fit = fits(card), box = before.get(card), gone = leaving.has(card);
        lamps.find(lamp => lamp.dataset.lamp === card.dataset.slug)?.classList.toggle('is-dim', !fit);
        count += fit;
        if (fit) { if (gone) clean(card); card.hidden = false; card.returning = gone; }
        else if (box && moves && !card.hidden) { leaving.add(card); Object.assign(card.style, {position: 'absolute', left: box.left - was.left + 'px', top: box.top - was.top + 'px', width: box.width + 'px', zIndex: 0, pointerEvents: 'none'}); }
        else card.hidden = true;
      }
      if (Number(number.textContent) !== count) {
        number.textContent = count;
        if (moves) number.animate([{translate: '0 .7em', opacity: 0}, {translate: '0 0', opacity: 1}], {duration: 420, easing: settle});
      }
      number.nextSibling.textContent = count === 1 ? ' project' : ' projects';
      empty.hidden = count > 0;
      if (!moves) return;
      const now = list.getBoundingClientRect(), tall = list.offsetHeight;
      if (Math.abs(tall - high) > 4) list.animate([{height: high + 'px'}, {height: tall + 'px'}], {duration: 620, easing: 'cubic-bezier(.3, .8, .3, 1)'});
      let late = 0;
      cards.forEach((card, i) => {
        if (card.hidden) return;
        const box = before.get(card), lean = i % 2 ? 1 : -1;
        if (leaving.has(card)) {
          card.animate([{translate: '0 0', rotate: '0deg', opacity: 1}, {translate: `${lean * 34}px -90px`, rotate: lean * 11 + 'deg', scale: .86, opacity: 0}], {duration: 380, easing: 'cubic-bezier(.5, 0, .8, .5)', fill: 'forwards'}).finished.then(a => { a.cancel(); clean(card); card.hidden = true; }, () => {});
        } else if (box) {
          const at = card.getBoundingClientRect(), x = box.left - at.left, y = box.top - was.top - (at.top - now.top);
          if (Math.abs(x) + Math.abs(y) > 2) card.animate([{translate: `${x}px ${y}px`, rotate: '0deg'}, {rotate: Math.sign(x || lean) * -3.2 + 'deg', offset: .45}, {translate: '0 0', rotate: '0deg'}], {duration: 720, easing: 'cubic-bezier(.25, .9, .25, 1)'});
        } else {
          const wait = 130 + late++ * 65, tape = $('.photo', card);
          card.animate([{translate: '0 -70px', rotate: lean * -9 + 'deg', scale: 1.08, opacity: 0}, {opacity: 1, offset: .45}, {translate: '0 0', rotate: '0deg', scale: 1, opacity: 1}], {duration: 760, delay: wait, easing: settle, fill: 'backwards'});
          tape.animate([{scale: '0 1'}, {scale: '1 1'}], {duration: 300, delay: wait + 330, easing: 'ease-out', fill: 'backwards', pseudoElement: '::before'});
        }
      });
    };
    const pick = button => { filters.forEach(f => f.setAttribute('aria-pressed', f === button)); render(); };
    for (const button of filters) button.addEventListener('click', () => pick(button));
    search.addEventListener('input', render);
    $('button', empty).addEventListener('click', () => { search.value = ''; pick(filters[0]); search.focus(); });
  }
  return {close: () => away.abort()};
}
