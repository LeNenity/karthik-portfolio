// The two big headings: letters roll in as one wave, then lift gently under the pointer.
export function greet(art, reduced, opened) {
  const letters = [];
  for (const word of art.children) {
    word.replaceChildren(...[...word.textContent].map(character => {
      const node = document.createElement('i');
      node.textContent = character === ' ' ? '\u00a0' : character;
      letters.push({node, lift: 0, x: 0, y: 0});
      return node;
    }));
  }
  // Each heading rolls in once, the first time its stop comes into view.
  const play = () => {
    if (!reduced.matches) letters.forEach(({node}, i) => node.animate([
      {opacity: 0, transform: 'translateY(.5em)'},
      {opacity: 1, transform: 'translateY(-.05em)', offset: .62},
      {opacity: 1, transform: 'none'}
    ], {duration: 1150, delay: 180 + i * 48, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'backwards'}));
  };
  const stop = art.closest('.stop');
  if (opened && stop.dataset.stop === 'hero') opened.then(play);
  else if (stop.classList.contains('is-active')) play();
  else stop.addEventListener('stop-active', play, {once: true});

  let pointer = null, frame = 0, reach = 100;
  function measure() {
    reach = parseFloat(getComputedStyle(art).fontSize) * 1.1;
    for (const l of letters) {
      const box = l.node.getBoundingClientRect();
      l.x = box.left + box.width / 2;
      l.y = box.top + box.height / 2;
    }
  }
  function tick() {
    let moving = false;
    for (const l of letters) {
      const near = pointer ? Math.exp(-(((pointer.x - l.x) / reach) ** 2) - ((pointer.y - l.y) / (reach * .8)) ** 2) : 0;
      l.lift += (near - l.lift) * .11;
      if (Math.abs(near - l.lift) > .002) moving = true; else l.lift = near;
      l.node.style.translate = `0 ${(-.13 * l.lift).toFixed(4)}em`;
    }
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
  art.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    if (!pointer) measure();
    pointer = {x: event.clientX, y: event.clientY};
    wake();
  });
  art.addEventListener('pointerleave', () => { pointer = null; wake(); });
}
