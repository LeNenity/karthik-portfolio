// Painted plants, shared by the meadow in the scene and the planters on the page's panels.
const TAU = Math.PI * 2;

// Whole plants, stem and all, painted into sixteen 128 x 256 cells. The foot is at the bottom centre.
export const PLANTS = ['daisy', 'poppy', 'cornflower', 'lavender', 'buttercup', 'tulip', 'bluebell', 'narcissus',
  'goldenrod', 'toadstool', 'mushroom', 'seedhead', 'fern', 'snowdrop', 'berries', 'frosted'];

export function plantTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d');
  c.lineCap = 'round';
  const oval = (x, y, rx, ry, turn, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); };
  const line = (color, width, ...p) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke();
  };
  const blade = (x, y, tx, ty, w, fill) => {
    c.fillStyle = fill; c.beginPath(); c.moveTo(x - w * .4, y);
    c.quadraticCurveTo((x + tx) / 2 - w, (y + ty) / 2, tx, ty); c.quadraticCurveTo((x + tx) / 2 + w, (y + ty) / 2, x + w * .4, y); c.fill();
  };
  const petals = (x, y, n, reach, rx, ry, fills, squash = .72) => {
    c.save(); c.translate(x, y); c.scale(1, squash);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + .3; oval(Math.cos(a) * reach, Math.sin(a) * reach, rx, ry, a, fills[i % fills.length]); }
    c.restore();
  };
  // Three stems of different heights make each plant read as a small clump.
  const stems = [[64, 74, 60], [34, 128, 48], [96, 112, 70]];
  const clump = (green, leaf, head, scale = [1, .78, .86]) => {
    stems.forEach(([x, y, bend], i) => line(green, 5, 64 + (x - 64) * .2, 256, bend, 180, x, y));
    if (leaf) leaf();
    stems.forEach(([x, y], i) => { c.save(); c.translate(x, y); c.scale(scale[i], scale[i]); head(i); c.restore(); });
  };
  const grassy = (fill, w = 9) => () => { blade(58, 256, 18, 168, w, fill); blade(70, 256, 112, 160, w, fill); blade(64, 256, 50, 140, w, fill); };
  const draw = {
    daisy: () => clump('#4f8a34', grassy('#5d9a3c', 7), () => { petals(0, 0, 12, 19, 13, 5.5, ['#ffffff', '#eceae4']); oval(0, 0, 9, 7, 0, '#f2b62e'); }),
    poppy: () => clump('#4c7a35', grassy('#588a3c', 7), () => {
      petals(0, 0, 4, 13, 20, 19, ['#d92f22', '#ee4a30'], .8); petals(0, 3, 3, 8, 14, 13, ['#f4593a', '#e03a26'], .8); oval(0, 2, 7, 6, 0, '#2a1a1c'); }),
    cornflower: () => clump('#5b8250', grassy('#6b935c', 6), () => { petals(0, 0, 9, 17, 12, 6, ['#3f62d8', '#5b83ee']); petals(0, 0, 6, 8, 7, 4, ['#7a4fd0', '#9068e0']); }),
    lavender: () => clump('#6d8a5e', grassy('#7d9a6c', 5), () => {
      for (let i = 0; i < 9; i++) { const y = -20 + i * 9; oval(-6, y, 7.5, 5.5, .5, i % 2 ? '#8662cf' : '#9d7be2'); oval(6, y + 4, 7.5, 5.5, -.5, i % 2 ? '#a88bea' : '#7a57c4'); } oval(0, -27, 5, 8, 0, '#b59af0'); }),
    buttercup: () => clump('#56913a', grassy('#64a044', 7), () => { petals(0, 0, 5, 11, 11, 10, ['#ffd21f', '#f6bd12']); oval(0, 0, 6, 5, 0, '#e09a10'); }),
    tulip: () => clump('#4f8f3c', grassy('#5fa24a', 15), i => {
      const [a, b, d] = [['#e8437a', '#f66d98', '#c92f63'], ['#f7a531', '#ffc35a', '#e0851c'], ['#f4eef4', '#ffffff', '#e4c8dc']][i];
      oval(-11, -4, 11, 24, -.14, d); oval(11, -4, 11, 24, .14, d); oval(0, -2, 14, 26, 0, a); oval(-3, -5, 6, 18, 0, b); }),
    bluebell: () => clump('#4b7f49', grassy('#5a9456', 11), i => {
      for (let k = 0; k < 5; k++) { const s = k % 2 ? 1 : -1, y = -14 + k * 14; line('#5a8f5c', 3, 0, y - 6, s * 8, y - 8, s * 12, y); oval(s * 12, y + 6, 8, 10, s * -.2, k % 2 ? '#6f7fe8' : '#5566d6'); oval(s * 12, y + 13, 9, 3.5, 0, '#8f9cf5'); } }),
    narcissus: () => clump('#4f8f45', grassy('#60a254', 11), i => { petals(0, 0, 6, 16, 14, 8, i ? ['#fffbe8', '#f6efcf'] : ['#ffe45c', '#fbd63c'], .85); oval(0, 1, 11, 9, 0, '#f79a1c'); oval(0, 2, 6.5, 5, 0, '#d9740e'); }),
    goldenrod: () => clump('#7c7a35', grassy('#8f8a3c', 7), () => {
      for (let i = 0; i < 34; i++) { const t = i / 34, s = i % 2 ? 1 : -1; oval(s * (4 + t * 21) * random(), -28 + t * 58, 6, 5, 0, ['#f0b429', '#dd9a18', '#ffcb4d'][i % 3]); } }),
    toadstool: () => { for (const [x, y, k] of [[56, 176, 1], [96, 212, .62], [22, 222, .5]]) {
      c.save(); c.translate(x, y); c.scale(k, k);
      c.fillStyle = '#f1e6d2'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.lineTo(13, (256 - y) / k); c.lineTo(-13, (256 - y) / k); c.fill(); oval(0, 17, 15, 5, 0, '#dccdb2');
      c.fillStyle = '#cf2a1e'; c.beginPath(); c.moveTo(-41, 6); c.bezierCurveTo(-36, -46, 36, -46, 41, 6); c.quadraticCurveTo(0, 17, -41, 6); c.fill();
      for (const [a, b, q] of [[-18, -9, 6], [3, -23, 6.5], [21, -7, 5.5], [1, -3, 5], [-31, 2, 4], [32, 3, 3.5]]) oval(a, b, q, q * .8, 0, '#fff4e4'); c.restore(); } },
    mushroom: () => { for (const [x, y, k] of [[50, 190, .9], [84, 208, .8], [26, 222, .6]]) {
      c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#e4d2b4'; c.fillRect(-7, 0, 14, (256 - y) / k);
      c.fillStyle = '#9a6236'; c.beginPath(); c.moveTo(-32, 6); c.bezierCurveTo(-28, -30, 28, -30, 32, 6); c.quadraticCurveTo(0, 14, -32, 6); c.fill(); oval(-8, -9, 11, 5, -.3, '#ba8050'); c.restore(); } },
    seedhead: () => clump('#a4824a', grassy('#b5954f', 6), () => { for (let i = 0; i < 9; i++) { const y = -30 + i * 8; oval(-6, y, 5, 9, .5, '#c9a25c'); oval(6, y + 3, 5, 9, -.5, '#a87f40'); } }),
    fern: () => { for (const [tx, ty] of [[14, 128], [44, 78], [88, 86], [118, 136]]) for (let i = 2; i <= 11; i++) {
      const t = i / 11, x = 64 + (tx - 64) * t * t * .6 + (tx - 64) * t * .4, y = 256 + (ty - 256) * (1 - (1 - t) ** 1.6), l = 13 * (1.15 - t);
      const a = Math.atan2(ty - 256, tx - 64); for (const s of [1, -1]) oval(x + Math.cos(a + s) * l * .8, y + Math.sin(a + s) * l * .8, l, 3.6, a + s, i % 2 ? '#b8652a' : '#d18436'); } },
    snowdrop: () => clump('#5c8a5c', grassy('#6d9d6c', 8), () => { line('#5c8a5c', 4, 0, 0, 6, -14, 13, -2); oval(13, 4, 5, 5, 0, '#7cb07a'); oval(6, 17, 6.5, 15, .28, '#ffffff'); oval(20, 17, 6.5, 15, -.28, '#e9f0f6'); oval(13, 18, 6.5, 15, 0, '#ffffff'); }, [.95, .85, .9]),
    berries: () => { for (const [x, y, bx] of [[60, 60, 78], [22, 104, 44], [108, 92, 84], [92, 146, 74]]) { line('#5a4038', 5, 64, 256, bx, 170, x, y);
      for (let i = 0; i < 7; i++) { const t = i / 7; oval(x + (random() - .5) * 26 + (64 - x) * t * .4, y + t * 70, 7.5, 7.5, 0, i % 2 ? '#cf2032' : '#a81428'); } oval(x, y - 5, 11, 5, 0, '#ffffff'); } },
    frosted: () => clump('#a9a296', grassy('#c9d3da', 6), () => { for (let i = 0; i < 9; i++) { const a = -Math.PI + i / 8 * Math.PI; line('#c4c6c4', 3, 0, 8, Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 25, Math.sin(a) * 25); oval(Math.cos(a) * 26, Math.sin(a) * 26, 6, 5, 0, '#ffffff'); } })
  };
  PLANTS.forEach((name, i) => {
    c.save(); c.translate(i % 8 * 128, Math.floor(i / 8) * 256);
    c.beginPath(); c.rect(2, 2, 124, 254); c.clip();
    draw[name](); c.restore();
  });
  return canvas;
}

// Season's plants growing along the top edge of every [data-planter] panel.
export function plantPanels(kindsFor) {
  let sheet;
  const panels = [...document.querySelectorAll('[data-planter]')].map(panel => {
    const canvas = document.createElement('canvas');
    canvas.className = 'planter';
    canvas.setAttribute('aria-hidden', 'true');
    panel.prepend(canvas);
    return {panel, canvas, kinds: kindsFor(panel.closest('.stop').dataset.stop)};
  });
  function draw() {
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    sheet ||= plantTexture(random);
    for (const {canvas, kinds} of panels) {
      const width = canvas.clientWidth, height = canvas.clientHeight, scale = Math.min(2, devicePixelRatio || 1);
      if (!width) continue;
      canvas.width = width * scale; canvas.height = height * scale;
      const c = canvas.getContext('2d');
      c.scale(scale, scale);
      // Two loose clumps, one at each shoulder, with a few strays between.
      const spots = [];
      const count = Math.round(width / 17);
      for (let i = 0; i < count; i++) {
        const u = i % 7 === 0 ? random() : i % 2 ? Math.pow(random(), 1.7) * .3 : 1 - Math.pow(random(), 1.5) * .42;
        spots.push([u, .5 + random() * .5]);
      }
      spots.sort((a, b) => b[1] - a[1]);
      for (const [u, size] of spots) {
        const kind = PLANTS.indexOf(kinds[Math.min(3, Math.floor((u * 1.7 % 1 + random() * .5) * 2.7))]);
        const h = height * size, w = h / 2;
        c.save();
        c.translate(w * .4 + u * (width - w * .8), height);
        c.rotate((random() - .5) * .16);
        c.drawImage(sheet, kind % 8 * 128, Math.floor(kind / 8) * 256, 128, 256, -w / 2, -h, w, h);
        c.restore();
      }
    }
  }
  draw();
  const sizes = new ResizeObserver(draw);
  for (const {canvas} of panels) sizes.observe(canvas);
}
