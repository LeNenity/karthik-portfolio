// The way in to every page, and the way between them. The first page is loaded by the browser as usual.
// After that the next page is put in place inside this one, behind the falling leaves, so the leaves never
// have to stop for it. The homepage is kept, scene and all, so coming back to it is immediate.
const root = document.documentElement, storm = window.leafStorm, site = window.siteTier;
const path = url => new URL(url, location.href).pathname.replace(/index\.html$/, '');
const pages = new Map(), kept = new Map();
let here = null;

/** Starts whatever the page in the document needs. */
async function furnish() {
  const home = root.classList.contains('seasons');
  const {open} = await import(home ? './home.js' : './pages.js');
  here = {path: path(location.href), home, body: document.body, ...open()};
}

const load = url => {
  const key = path(url);
  if (!pages.has(key)) pages.set(key, fetch(url.href.split('#')[0]).then(answer => { if (!answer.ok) throw new Error(answer.status); return answer.text(); }).then(text => new DOMParser().parseFromString(text, 'text/html')).catch(error => { pages.delete(key); throw error; }));
  return pages.get(key);
};
storm.fetchAhead = url => { if (!kept.has(path(url))) load(url).then(styles).catch(() => {}); import(path(url).endsWith('/') ? './home.js' : './pages.js').catch(() => {}); };

/** Brings in the next page's stylesheets, switched off until they are needed. */
function styles(page) {
  return Promise.all([...page.querySelectorAll('link[rel="stylesheet"]')].map(link => {
    const href = new URL(link.getAttribute('href'), location.href).href;
    if ([...document.styleSheets].some(sheet => sheet.href === href) || [...document.querySelectorAll('link[rel="stylesheet"]')].some(l => l.href === href)) return null;
    return new Promise(resolve => { const copy = Object.assign(document.createElement('link'), {rel: 'stylesheet', href, media: 'not all'}); copy.onload = copy.onerror = resolve; document.head.append(copy); });
  }));
}
const wear = names => { for (const link of document.querySelectorAll('link[rel="stylesheet"]')) link.media = names.includes(link.href) ? 'all' : 'not all'; };
const LASTING = ['is-covered', 'is-parted'];
const look = () => ({names: [...document.querySelectorAll('link[rel="stylesheet"]')].filter(l => l.media !== 'not all').map(l => l.href), title: document.title, classes: [...root.classList].filter(c => !LASTING.includes(c)), season: root.dataset.season, at: root.dataset.at, style: root.getAttribute('style')});

function dress({names, title, classes, season, at, style}) {
  const lasting = LASTING.filter(c => root.classList.contains(c));
  root.className = [...classes, ...lasting].join(' ');
  for (const [key, value] of Object.entries({season, at})) if (value) root.dataset[key] = value; else delete root.dataset[key];
  if (style) root.setAttribute('style', style); else root.removeAttribute('style');
  document.title = title; wear(names);
}

const spot = () => { try { history.replaceState({...history.state, y: Math.round(scrollY)}, ''); } catch {} };
storm.travel = async (url, {back = false, y = 0} = {}) => {
  const key = path(url), room = kept.get(key);
  let page;
  try {
    history.scrollRestoration = 'manual';
    if (!room) { page = await load(url); if (!page.querySelector('main')) return null; await Promise.all([styles(page), import(page.documentElement.classList.contains('seasons') ? './home.js' : './pages.js')]); }
  } catch { return null; }
  // Runs once the screen is covered.
  return async () => {
    if (!back) { spot(); history.pushState({y: 0}, '', url.href); }
    here.pause?.();
    if (here.home) kept.set(here.path, {...here, look: look()}); else here.close?.();
    if (room) {
      document.body.replaceWith(room.body); dress(room.look); here = room;
      scrollTo({top: y, behavior: 'instant'});
      await room.resume(url, back ? y : null);
    } else {
      const names = [...page.querySelectorAll('link[rel="stylesheet"]')].map(l => new URL(l.getAttribute('href'), location.href).href), classes = [...page.documentElement.classList];
      // What each page's own first script would have done.
      classes.push(classes.includes('seasons') ? 'season-waiting' : 'moves');
      try { sessionStorage.setItem('karthik:grown', '1'); } catch {}
      document.body.replaceWith(document.importNode(page.body, true));
      dress({names, title: page.title, classes, season: page.documentElement.dataset.season, style: null});
      scrollTo({top: 0, behavior: 'instant'});
      await furnish();
      // A link can point at one part of the next page.
      if (y) scrollTo({top: y, behavior: 'instant'}); else if (!back && url.hash.length > 1) document.getElementById(url.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
    }
    document.getElementById('main-content')?.focus({preventScroll: true});
  };
};

addEventListener('popstate', event => {
  if (!here || path(location.href) === here.path) return;
  const url = new URL(location.href), go = () => storm.leave(url, {back: true, y: event.state?.y || 0});
  // Already on the way somewhere: wait for that, then follow the address.
  if (!go()) { const later = setInterval(() => { if (path(location.href) === here.path) clearInterval(later); else if (go()) clearInterval(later); }, 120); }
});
// The browser looks after the place on the page itself when it is refreshed.
addEventListener('pagehide', () => { try { history.scrollRestoration = 'auto'; } catch {} });

// The bird on the tab goes grey, asleep, while you are looking at another tab.
const lamp = document.querySelector('link[rel="icon"]'), lit = lamp?.href; let unlit;
document.addEventListener('visibilitychange', async () => {
  if (!lit) return;
  if (!document.hidden) { lamp.href = lit; return; }
  unlit ||= fetch(lit).then(r => r.text()).then(svg => 'data:image/svg+xml,' + encodeURIComponent(svg.replace('#f4702a', '#8d7462').replace('#8f6242', '#6f645c').replaceAll('#5a3b28', '#4d4742').replace('#f3b52f', '#a3937a'))).catch(() => null);
  const dark = await unlit; if (dark && document.hidden) lamp.href = dark;
});

furnish();
