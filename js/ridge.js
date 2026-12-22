// A ridgeline plot drawn as ink mountains. Every ridge is a kernel density
// estimate over simulated cells; nothing about the outline is decorative.

const CELLS = 260;
const X_MAX = 6;
const STEPS = 300;
const SVG = 'http://www.w3.org/2000/svg';
const LAYOUTS = {
  wide: { width: 1200, height: 640, left: 150, right: 10, top: 210, bottom: 46, peak: 235 },
  middle: { width: 860, height: 640, left: 150, right: 8, top: 210, bottom: 46, peak: 220 },
  narrow: { width: 600, height: 680, left: 192, right: 8, top: 200, bottom: 56, peak: 200 },
};

const TYPES = ['Platelets', 'Dendritic cells', 'Monocytes', 'Plasma cells', 'B cells', 'NK cells', 'CD8 T cells', 'CD4 T cells'];

// For each signature, the groups of cells in every type: [share, mean score, spread].
const SIGNATURES = {
  'Myeloid': [[[1, 1.9, .5]], [[.75, 4.0, .5], [.25, 2.9, .4]], [[.7, 5.0, .4], [.3, 4.1, .4]], [[1, 1.1, .38]], [[1, 1.4, .42]], [[1, 1.7, .4]], [[1, 1.2, .36]], [[1, 1.0, .36]]],
  'Cytotoxic': [[[1, 1.3, .5]], [[1, 1.5, .45]], [[1, 1.9, .5]], [[1, .9, .34]], [[1, 1.1, .36]], [[.8, 4.9, .42], [.2, 3.7, .4]], [[.45, 2.0, .45], [.55, 4.1, .55]], [[.85, 1.4, .42], [.15, 3.2, .5]]],
  'B lineage': [[[1, 1.0, .4]], [[1, 2.1, .5]], [[1, 1.4, .42]], [[1, 4.2, .6]], [[.7, 4.9, .4], [.3, 4.1, .4]], [[1, 1.1, .36]], [[1, 1.0, .34]], [[1, 1.2, .36]]],
  'Interferon': [[[1, 1.2, .45]], [[.5, 2.6, .5], [.5, 4.1, .5]], [[.4, 2.4, .45], [.6, 4.6, .5]], [[1, 2.4, .6]], [[.7, 1.9, .45], [.3, 3.4, .45]], [[.6, 2.1, .45], [.4, 3.6, .5]], [[.7, 1.8, .42], [.3, 3.3, .5]], [[.8, 1.6, .42], [.2, 3.2, .45]]],
};

function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(signature, row) {
  const groups = SIGNATURES[signature][row];
  const next = random([...(signature + TYPES[row])].reduce((sum, c) => sum * 31 + c.charCodeAt(0) | 0, 7));
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return Array.from({ length: CELLS }, () => {
    let pick = next();
    const [, mean, spread] = groups.find(([share]) => (pick -= share) < 0) ?? groups.at(-1);
    return Math.min(X_MAX, Math.max(0, mean + normal() * spread));
  });
}

function density(cells, bandwidth) {
  const scale = 1 / (cells.length * bandwidth * Math.sqrt(2 * Math.PI));
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = i / STEPS * X_MAX;
    let sum = 0;
    for (const cell of cells) sum += Math.exp(-.5 * ((x - cell) / bandwidth) ** 2);
    return sum * scale;
  });
}

const figure = document.querySelector('#ridge');
const svg = figure.querySelector('svg');
const slider = figure.querySelector('input[type=range]');
const reading = figure.querySelector('output');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const make = (name, attributes, parent = svg) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
};

// The layout follows the space the figure is given, so its labels stay readable.
const layoutFor = width => width < 520 ? 'narrow' : width < 1000 ? 'middle' : 'wide';
let view, rows;

const xAt = value => view.left + value / X_MAX * (view.width - view.left - view.right);

function build() {
  const layout = layoutFor(figure.clientWidth);
  view = LAYOUTS[layout];
  svg.dataset.layout = layout;
  svg.setAttribute('viewBox', `0 0 ${view.width} ${view.height}`);
  svg.replaceChildren();
  const gap = (view.height - view.top - view.bottom) / (TYPES.length - 1);
  const defs = make('defs', {});
  rows = TYPES.map((type, i) => {
    const base = view.top + i * gap;
    const nearness = i / (TYPES.length - 1);
    const gradient = make('linearGradient', { id: 'mist' + i, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: base - view.peak * .85, y2: base }, defs);
    make('stop', { offset: 0, class: 'peak', 'stop-opacity': .3 + nearness * .65 }, gradient);
    make('stop', { offset: .55, class: 'peak', 'stop-opacity': .12 + nearness * .3 }, gradient);
    make('stop', { offset: 1, class: 'peak', 'stop-opacity': 0 }, gradient);
    const veil = make('path', { class: 'veil' });
    const body = make('path', { fill: `url(#mist${i})` });
    const crest = make('path', { class: 'crest', 'stroke-opacity': .55 + nearness * .45, 'stroke-width': 1 + nearness * 1.2 });
    make('text', { x: view.left - 18, y: base - 3, class: 'row', 'text-anchor': 'end' }).textContent = type;
    const sun = make('circle', { r: 6.5, class: 'mean' });
    return { base, veil, body, crest, sun };
  });
  for (let tick = 0; tick <= X_MAX; tick++) {
    make('text', { x: xAt(tick), y: view.height - 12, class: 'tick', 'text-anchor': 'middle' }).textContent = tick;
  }
}

let signature;
let shown = null;
let frame = 0;

function target() {
  const bandwidth = Number(slider.value);
  return TYPES.map((_, row) => {
    const cells = simulate(signature, row);
    return { curve: density(cells, bandwidth), mean: cells.reduce((a, b) => a + b, 0) / cells.length };
  });
}

function draw(state) {
  const height = value => value * view.peak;
  state.forEach(({ curve, mean }, i) => {
    const row = rows[i];
    const line = curve.map((value, j) => `${xAt(j / STEPS * X_MAX).toFixed(1)} ${(row.base - height(value)).toFixed(1)}`).join('L');
    const area = `M${xAt(0)} ${row.base}L${line}L${xAt(X_MAX)} ${row.base}Z`;
    row.veil.setAttribute('d', area);
    row.body.setAttribute('d', area);
    row.crest.setAttribute('d', 'M' + line);
    row.sun.setAttribute('cx', xAt(mean));
    row.sun.setAttribute('cy', row.base - height(curve[Math.round(mean / X_MAX * STEPS)]));
  });
}

const CRAGGY = .12;
const FLAT = .4;

function describe(state) {
  const top = state.reduce((best, row, i) => row.mean > state[best].mean ? i : best, 0);
  const bandwidth = Number(slider.value);
  reading.textContent = `The ${signature} signature scores highest in ${TYPES[top]}. ` +
    (bandwidth < CRAGGY ? 'With this little smoothing, most of the crags are sampling noise.'
      : bandwidth > FLAT ? 'With this much smoothing, separate groups of cells melt into one hill.'
        : 'Two clear summits can mean two groups of cells. Move the slider to see which ones last.');
  svg.setAttribute('aria-label', `Ridgeline plot of simulated ${signature} scores. Mean by cell type: ` +
    state.map((row, i) => `${TYPES[i]} ${row.mean.toFixed(1)}`).join(', ') + '.');
}

function update(animate) {
  cancelAnimationFrame(frame);
  const goal = target();
  describe(goal);
  if (!animate || !shown || calm.matches) {
    shown = goal;
    draw(shown);
    return;
  }
  const from = shown;
  const start = performance.now();
  const DURATION = 700;
  const step = now => {
    const t = Math.min(1, Math.max(0, (now - start) / DURATION));
    const ease = 1 - (1 - t) ** 3;
    shown = goal.map((row, i) => ({
      mean: from[i].mean + (row.mean - from[i].mean) * ease,
      curve: row.curve.map((value, j) => from[i].curve[j] + (value - from[i].curve[j]) * ease),
    }));
    draw(shown);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

figure.addEventListener('change', event => {
  if (event.target.name !== 'signature') return;
  signature = event.target.value;
  update(true);
});
slider.addEventListener('input', () => update(false));
new ResizeObserver(() => {
  if (layoutFor(figure.clientWidth) === svg.dataset.layout) return;
  build();
  update(false);
}).observe(figure);
// Browsers may restore a previous choice on reload.
signature = figure.querySelector('input[name=signature]:checked').value;
build();
update(false);
