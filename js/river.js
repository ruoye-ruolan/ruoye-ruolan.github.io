// A hairline river that leaves the painting and winds down the page, with the
// skiff riding it at reading height. Decorative: the page is complete without it.

const SVG = 'http://www.w3.org/2000/svg';
const SKIFF_IN_PAINTING = 0.663; // the painted skiff's x, as a share of the painting's width
const READING_HEIGHT = 0.56;     // where in the viewport the skiff rides
const SAMPLE = 9;                // px between points along the centre line
const BEND_EVERY = 300;          // px of bank between gentle bends
const ROOMY_LANE = 100;          // px; a lane this wide is a column, anything less is a margin
const LANE_SHARE = [.72, .5];    // how far across its lane the river runs: column, margin
const MARGIN_CLEARANCE = 14;     // px above and below a bank that a margin river keeps before it turns
const JOINS_LATE = 130;          // px below the painting before the river settles into its first lane
const SKIFF_LENGTH = 60;         // px from bow to stern at full size
const FADE_IN = 70;              // px over which the river emerges from under the painting
const MOUTH = 460;               // px over which it spreads and fades at the end
const SKIFF_APPEARS = [50, 160]; // px downstream over which the skiff fades in
const WORD_MARGIN = [8, 3];      // px of clear paper kept around words: sideways, up and down

// Strands run beside the centre line. side picks a bank, gap is in river widths,
// and each wanders at its own pace so no two stay parallel for long.
const STRANDS = [
  { side: 0, gap: 0, pace: .05, opacity: .5, width: 1.2, dash: '260 7 180 5 320 9' },
  { side: 1, gap: 1, pace: .083, opacity: .36, width: .9, dash: '120 10 60 16 200 12' },
  { side: -1, gap: .85, pace: .067, opacity: .3, width: .9, dash: '70 12 24 18 130 22' },
  { side: 1, gap: 2.1, pace: .11, opacity: .22, width: .8, dash: '18 30 44 64' },
  { side: -1, gap: 1.9, pace: .095, opacity: .18, width: .8, dash: '10 44 30 86' },
];

const page = document.querySelector('.course');
const svg = page.querySelector('.river');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const columns = matchMedia('(min-width: 1001px)'); // the breakpoint in home.css
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

function make(name, attributes = {}, parent = svg) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

// The same bends on every visit.
function wobble(i) {
  const value = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

// Waypoints: out from under the painted skiff, then down the open side of each
// reach. The river turns only in the clear paper between one reach and the next.
function course(frame) {
  const painting = document.querySelector('.landscape').getBoundingClientRect();
  const points = [{ x: painting.left + painting.width * SKIFF_IN_PAINTING - frame.left, y: 0 }];
  let bends = 0;
  narrowest = Infinity;
  for (const reach of page.querySelectorAll('.reach')) {
    const box = reach.getBoundingClientRect();
    const bank = reach.querySelector('.bank').getBoundingClientRect();
    const onLeft = reach.dataset.bank === 'right';
    const inner = onLeft ? bank.left : bank.right;
    const edge = onLeft ? box.left : box.right;
    const roomy = Math.abs(edge - inner) > ROOMY_LANE;
    const outer = roomy ? edge : onLeft ? frame.left + 4 : frame.right - 4;
    const x = inner + (outer - inner) * LANE_SHARE[roomy ? 0 : 1] - frame.left;
    const top = bank.top - frame.top;
    const bottom = bank.bottom - frame.top;
    const first = points.length === 1;
    narrowest = Math.min(narrowest, Math.abs(outer - inner));
    // In a margin the river comes straight down from the painting, clear of the opening lines.
    if (first && !roomy) points[0].x = x;
    const clearance = roomy ? 0 : MARGIN_CLEARANCE;
    const from = first && roomy ? top + Math.min(JOINS_LATE, (bottom - top) / 2) : top - clearance;
    const to = bottom + clearance;
    const steps = Math.max(1, Math.round((to - from) / BEND_EVERY));
    for (let i = 0; i <= steps; i++) {
      points.push({ x: x + wobble(bends++) * (roomy ? 18 : 2.5), y: from + (to - from) * i / steps });
    }
  }
  points.push({ x: frame.width * .58, y: frame.height - 20 });
  return points;
}

// A smooth curve through the waypoints that runs straight downstream at each
// one, returned as points SAMPLE px apart. y only ever increases along it.
function centreLine(points) {
  const fine = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const reach = (b.y - a.y) / 2;
    const pieces = Math.max(8, Math.ceil((Math.abs(b.x - a.x) + Math.abs(b.y - a.y)) / 4));
    for (let k = i === 1 ? 0 : 1; k <= pieces; k++) {
      const t = k / pieces;
      const u = 1 - t;
      fine.push({
        x: (u * u * u + 3 * u * u * t) * a.x + (3 * u * t * t + t * t * t) * b.x,
        y: u * u * u * a.y + 3 * u * u * t * (a.y + reach) + 3 * u * t * t * (b.y - reach) + t * t * t * b.y,
      });
    }
  }
  const line = [fine[0]];
  let carried = 0;
  for (let i = 1; i < fine.length; i++) {
    let from = fine[i - 1];
    const to = fine[i];
    let left = Math.hypot(to.x - from.x, to.y - from.y);
    while (carried + left >= SAMPLE) {
      const share = (SAMPLE - carried) / left;
      from = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
      line.push(from);
      left = Math.hypot(to.x - from.x, to.y - from.y);
      carried = 0;
    }
    carried += left;
  }
  line.push(fine.at(-1));
  return line;
}

function strand(line, { side, gap, pace }, breadth, base) {
  const shifted = line.map((point, i) => {
    const before = line[Math.max(0, i - 1)];
    const after = line[Math.min(line.length - 1, i + 1)];
    const along = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const offset = side * gap * breadth(i, point.y) + Math.sin(i * pace + gap * 7) * base * .45;
    return { x: point.x - (after.y - before.y) / along * offset, y: point.y + (after.x - before.x) / along * offset };
  });
  let d = `M${shifted[0].x.toFixed(1)} ${shifted[0].y.toFixed(1)}`;
  for (let i = 1; i < shifted.length - 1; i++) {
    const p = shifted[i];
    const q = shifted[i + 1];
    d += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2).toFixed(1)}`;
  }
  return d;
}

// Every line of text on the page, so that the water can break around words the
// way ink lines break at mist.
function wordBoxes(frame) {
  const boxes = [];
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    // Text kept only for screen readers takes up no paper.
    if (!node.nodeValue.trim() || node.parentElement.closest('.hush')) continue;
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      if (box.width > 1 && box.height > 1) boxes.push({ x: box.left - frame.left, y: box.top - frame.top, width: box.width, height: box.height });
    }
  }
  return boxes;
}

function drawSkiff() {
  const skiff = make('g', { class: 'skiff' });
  // Drawn after the painted one: a standing traveller with a sword, and a mat awning.
  make('path', { class: 'ripple', d: 'M-27 11.5h21M5 13.2h20' }, skiff);
  make('path', { class: 'awning', d: 'M0 3.4V-4C0 -11.6 19 -11.6 19 -4V3.4' }, skiff);
  make('path', { class: 'weave', d: 'M2.2 -5.2C5 -9.4 14 -9.4 16.8 -5.2M.6 -1H18.4' }, skiff);
  make('path', { class: 'hull', d: 'M-29 -2.4C-21 5.6 -10 8 0 8C12 8 22.5 5 30 -4.4C21 1.8 11 3.4 0 3.4C-10 3.4 -21 1.8 -29 -2.4Z' }, skiff);
  make('path', { class: 'hull', d: 'M-16.5 3.2L-15.7 -8.6C-15.1 -10.6 -12.3 -10.6 -11.7 -8.6L-10.9 3.2Z' }, skiff);
  make('circle', { class: 'hull', cx: -13.7, cy: -12.6, r: 1.95 }, skiff);
  make('path', { class: 'weave', d: 'M-11.4 -15.2L-17 -4.6' }, skiff);
  return skiff;
}

let line = [];
let skiff = null;
let heading = 1;
let scale = 1;
let narrowest = Infinity; // px across the tightest lane the river runs through
let drawn = '';

function xAt(y) {
  let low = 0;
  let high = line.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (line[middle].y < y) low = middle; else high = middle;
  }
  const a = line[low];
  const b = line[high];
  return a.x + (b.x - a.x) * clamp((y - a.y) / ((b.y - a.y) || 1), 0, 1);
}

function placeSkiff() {
  if (!skiff) return;
  const last = line.at(-1).y - 90;
  const y = calm.matches ? last : clamp(innerHeight * READING_HEIGHT - page.getBoundingClientRect().top, 0, last);
  const drift = xAt(y + 40) - xAt(y - 40);
  // The painted skiff points left; turn it when the river runs the other way.
  if (Math.abs(drift) > 6) heading = drift > 0 ? -1 : 1;
  skiff.setAttribute('transform', `translate(${xAt(y).toFixed(1)} ${y.toFixed(1)}) scale(${heading * scale} ${scale})`);
  skiff.style.opacity = calm.matches ? 1 : clamp((y - SKIFF_APPEARS[0]) / (SKIFF_APPEARS[1] - SKIFF_APPEARS[0]), 0, 1);
}

function draw() {
  const frame = page.getBoundingClientRect();
  const { width, height } = frame;
  drawn = `${width} ${height} ${innerHeight}`;
  svg.replaceChildren();
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const base = columns.matches ? 9 : 3.5;
  // The river breathes in and out along its length, then spreads at the mouth.
  const breadth = (i, y) => base * (1 + .45 * Math.sin(i * .09 + 1.3)) * (1 + 9 * clamp((y - height + MOUTH) / MOUTH, 0, 1) ** 2);

  const defs = make('defs');
  const fade = make('linearGradient', { id: 'river-fade', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 0, y2: height }, defs);
  for (const [at, opacity] of [[0, 0], [FADE_IN / height, 1], [1 - MOUTH * .8 / height, 1], [1 - 30 / height, 0]]) {
    make('stop', { offset: at, 'stop-color': '#fff', 'stop-opacity': opacity }, fade);
  }
  const mask = make('mask', { id: 'river-mask', maskUnits: 'userSpaceOnUse', x: -300, y: 0, width: width + 600, height }, defs);
  make('rect', { x: -300, y: 0, width: width + 600, height, fill: 'url(#river-fade)' }, mask);
  for (const word of wordBoxes(frame)) {
    make('rect', { x: word.x - WORD_MARGIN[0], y: word.y - WORD_MARGIN[1], width: word.width + 2 * WORD_MARGIN[0], height: word.height + 2 * WORD_MARGIN[1], fill: '#000' }, mask);
  }

  line = centreLine(course(frame));
  // In a margin the skiff is sized to pass between the words and the edge of the page.
  scale = columns.matches ? 1.12 : clamp((narrowest - 9) / SKIFF_LENGTH, .45, .66);
  const water = make('g', { mask: 'url(#river-mask)' });
  for (const each of STRANDS) {
    make('path', { d: strand(line, each, breadth, base), 'stroke-opacity': each.opacity, 'stroke-width': each.width, 'stroke-dasharray': each.dash }, water);
  }
  skiff = drawSkiff();
  placeSkiff();
}

// One task per frame. A redraw is never dropped in favour of a cheaper move.
let frameRequest = 0;
let redraw = false;
function soon(needsRedraw) {
  redraw ||= needsRedraw;
  frameRequest ||= requestAnimationFrame(() => {
    frameRequest = 0;
    if (redraw) {
      redraw = false;
      draw();
    } else {
      placeSkiff();
    }
  });
}

function resized() {
  const frame = page.getBoundingClientRect();
  if (drawn !== `${frame.width} ${frame.height} ${innerHeight}`) soon(true);
}

addEventListener('scroll', () => { if (!calm.matches) soon(false); }, { passive: true });
addEventListener('resize', resized);
new ResizeObserver(resized).observe(page);
calm.addEventListener('change', () => soon(true));
document.fonts.ready.then(() => soon(true));
draw();
