const root = document.documentElement;
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const profile = 'https://raw.githubusercontent.com/ruoye-ruolan/ruoye-ruolan/main/assets/';
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const pref = (key, value) => {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch { return null; }
};

function loadStats() {
  if (!$('#stats').open) return;
  const theme = root.classList.contains('dark') ? 'dark' : 'light';
  for (const image of all('[data-card]')) {
    image.hidden = false;
    image.onerror = () => { image.hidden = true; };
    image.src = profile + image.dataset.card + '-' + theme + '.svg';
  }
}
$('#stats').addEventListener('toggle', loadStats);
function displayTheme(theme) {
  root.classList.toggle('dark', theme === 'dark');
  loadStats();
}
function defaultTheme() {
  displayTheme(pref('theme') || (systemTheme.matches ? 'dark' : 'light'));
}
systemTheme.addEventListener('change', defaultTheme);
defaultTheme();
$('#mode').onclick = () => {
  const theme = root.classList.contains('dark') ? 'light' : 'dark';
  displayTheme(theme);
  pref('theme', theme);
};

function setMenu(open) {
  $('#nav').classList.toggle('open', open);
  $('#menu').setAttribute('aria-expanded', String(open));
}
$('#menu').onclick = () => setMenu(!$('#nav').classList.contains('open'));
document.addEventListener('click', e => {
  if (!e.target.closest('#menu')) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#nav').classList.contains('open')) {
    setMenu(false);
    $('#menu').focus();
  }
});
const links = all('nav a');
function updateNav() {
  const bottom = scrollY + innerHeight >= root.scrollHeight - 3;
  const active = bottom ? links.at(-1) : links.filter(a => $(a.hash).getBoundingClientRect().top <= 110).at(-1);
  for (const a of links) {
    a.classList.toggle('active', a === active);
    if (a === active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
}
addEventListener('scroll', updateNav, {passive:true});
addEventListener('resize', updateNav);
updateNav();

function illustration(id, markup) {
  $(id).innerHTML = '<svg aria-hidden="true" viewBox="0 0 90 70">' + markup + '</svg>';
}
function dot(x,y,r,accent=false) {
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="'+(accent?'dot':'')+'"/>';
}
let ladder = '';
for (let i=0; i<=14; i++) {
  const x = i*4.8, y = 13*Math.cos(i*Math.PI/7);
  ladder += '<path d="M'+x+' '+y+'v'+(-2*y)+'"/>';
}
illustration('#helix','<g transform="translate(6 48) rotate(-22)">'+ladder+
  '<path stroke-width="2.5" d="M0 13C15 13 19-13 34-13S53 13 68 13M0-13C15-13 19 13 34 13S53-13 68-13"/>'+
  dot(34,-13,3,true)+dot(68,13,2.6,true)+'</g>');
illustration('#network','<path d="M10 38 25 12 45 34 59 9 77 30 65 56 45 34 28 59 10 38 45 34 77 30M25 12 59 9M28 59 65 56M25 12 28 59"/>'+
  [[10,38],[25,12],[45,34],[59,9],[77,30],[65,56],[28,59]].map(([x,y],i)=>dot(x,y,i===2?6:4,i===2)).join(''));
illustration('#cause','<path d="M39 19 20 45m0-7v7l7-2m23-24 19 26m0-7v7l-7-2M27 54h34m-5-5 5 5-5 5"/>'+
  dot(44.5,12,7,true)+dot(15,54,8)+dot(74,54,8));

// Synthetic values for the interactive figure. No files leave the browser.
const series = [
  ['A', [12, 18, 24, 36, 42, 55, 78, 91, 48, 26, 18, 8]],
  ['B', [96, 90, 82, 78, 67, 46, 38, 55, 76, 88, 92, 94]],
  ['C', [26, 41, 76, 91, 86, 67, 45, 28, 17, 25, 55, 91]],
  ['D', [82, 88, 95, 92, 86, 75, 88, 96, 100, 99, 97, 94]]
].map(([label, values]) => ({
  label, values, mean: Math.round(values.reduce((a, b) => a+b, 0) / values.length)
}));
const plot = $('.plot');
const order = $('#order');
const reopen = $('#reopen');
const feedback = $('#feedback');
const initialFeedback = feedback.textContent;
let view = 'matrix';
const palette = ['#274e50','#387171','#60958c','#8eb4a4','#c0d0b5','#eedcb2','#ecc197','#e39a77','#c9664c','#a84031'];
function drawGroups() {
  const rows = series.slice();
  if (order.value !== 'original') {
    const direction = order.value === 'ascending' ? 1 : -1;
    rows.sort((a, b) => direction * (a.mean - b.mean));
  }
  const matrix = view === 'matrix';
  $('#reading').textContent = matrix ? 'Select a cell to see its value' : 'Average across each row';
  $('#scale').textContent = matrix ? '12 values per group' : 'Mean of 12 values';
  $('.legend').classList.toggle('means', !matrix);
  plot.innerHTML = rows.map(({label, values, mean}) => {
    const tiles = values.map((n, i) => {
      const text = 'Group '+label+' · '+(i+1)+' of 12 · Value '+n;
      return '<button type="button" aria-label="'+text+'" aria-pressed="false" style="background:'+
        palette[Math.min(9,Math.floor(n/10))]+'"></button>';
    }).join('');
    const bar = '<i class="bar-fill" style="width:'+mean+'%"></i>';
    return '<div><span>Group '+label+'</span><div class="cells">'+(matrix ? tiles : bar)+'</div>'+
      '<b title="Group mean">'+mean+'</b></div>';
  }).join('');
  plot.querySelectorAll('button').forEach((tile, i) => { tile.tabIndex = i === 0 ? 0 : -1; });
  for (const button of all('.views button')) {
    button.setAttribute('aria-pressed', String(button.id === view));
  }
}
function inspectCell(cell) {
  for (const tile of plot.querySelectorAll('button')) {
    tile.setAttribute('aria-pressed', String(tile === cell));
    tile.tabIndex = tile === cell ? 0 : -1;
  }
  $('#reading').textContent = cell.getAttribute('aria-label');
}
plot.addEventListener('click', e => {
  if (e.target.matches('.cells button')) inspectCell(e.target);
});
plot.addEventListener('keydown', e => {
  const columns = series[0].values.length;
  const delta = {ArrowLeft:-1, ArrowRight:1, ArrowDown:columns, ArrowUp:-columns}[e.key];
  if (!delta) return;
  e.preventDefault();
  const tiles = all('.cells button');
  const next = tiles[tiles.indexOf(e.target) + delta];
  if (next) {
    inspectCell(next);
    next.focus();
  }
});
function showSource(available, message) {
  $('.plot-heading').style.visibility = available ? 'visible' : 'hidden';
  $('.legend').style.visibility = available ? 'visible' : 'hidden';
  order.disabled = !available;
  for (const button of all('.views button')) button.disabled = !available;
  plot.hidden = !available;
  $('.missing').hidden = available;
  $('#fileState').textContent = available ? 'Sample loaded' : 'File missing';
  reopen.textContent = available ? 'Reopen without file' : 'Restore sample file';
  feedback.textContent = message;
}
function saveView() {
  drawGroups();
  feedback.textContent = 'Settings saved. Reopen the figure to see what survives.';
}
order.onchange = saveView;
for (const button of all('.views button')) {
  button.onclick = () => { view = button.id; saveView(); };
}
reopen.onclick = () => {
  const selection = $('#'+view).textContent + ' · ' + order.selectedOptions[0].textContent;
  if (plot.hidden) {
    drawGroups();
    showSource(true, 'Restored the sample with your saved settings ('+selection+').');
  } else {
    plot.replaceChildren();
    showSource(false, 'Recovered '+selection+'. Restore the file to redraw.');
  }
};
$('#reset').onclick = () => {
  order.value = 'original';
  view = 'matrix';
  drawGroups();
  showSource(true, initialFeedback);
};
drawGroups();
loadStats();

for (const button of all('.pipeline button')) {
  button.onclick = () => {
    for (const step of all('.pipeline button')) {
      step.setAttribute('aria-pressed', String(button === step));
      document.getElementById(step.getAttribute('aria-controls')).hidden = step !== button;
    }
  };
}

// Illustration of a small low-rank path alongside a larger frozen matrix.
const layers = $('#layers');
const columns = [4, 7, 2, 7, 4].map((count, i) =>
  Array.from({length:count}, (_,j) => [102 + i*74,80 + (j-(count-1)/2)*18]));
let drawing = '';
columns.slice(1).forEach((points,i) => {
  for (const a of columns[i]) for (const b of points) {
    drawing += '<path d="M'+a.join(' ')+'L'+b.join(' ')+'"/>';
  }
});
columns.forEach((points,i) => {
  for (const [x,y] of points) drawing += dot(x,y,i===2?6:4,i===2);
});
layers.innerHTML = drawing;
