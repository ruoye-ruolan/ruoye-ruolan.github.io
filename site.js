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

// A local illustration of restoring settings independently of source data.
const plot = $('.plot');
const groups = all('.plot > div');
const order = $('#order');
const reopen = $('#reopen');
function drawGroups() {
  const rows = groups.slice();
  if (order.value === 'descending') {
    rows.sort((a, b) => Number(b.dataset.value) - Number(a.dataset.value));
  }
  plot.replaceChildren(...rows);
}
function showSource(available, message) {
  order.disabled = !available;
  plot.hidden = !available;
  $('.missing').hidden = available;
  reopen.textContent = available ? 'Reopen without file' : 'Restore sample file';
  $('#feedback').textContent = message;
}
order.onchange = () => {
  drawGroups();
  $('#feedback').textContent = 'Order saved. Reopen the figure to see which settings survive.';
};
reopen.onclick = () => {
  const savedOrder = order.selectedOptions[0].textContent;
  if (plot.hidden) {
    drawGroups();
    showSource(true, 'Sample file restored. The figure uses your saved order, “' + savedOrder + '”.');
  } else {
    plot.replaceChildren();
    showSource(false, 'Saved order “' + savedOrder + '” recovered. Restore the sample file to draw the figure again.');
  }
};
const initialFeedback = $('#feedback').textContent;
$('#reset').onclick = () => {
  order.value = 'original';
  drawGroups();
  showSource(true, initialFeedback);
};
drawGroups();
loadStats();
