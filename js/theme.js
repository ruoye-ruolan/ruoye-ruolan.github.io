// The first line of every page's <head> sets data-theme; this wires the button.
const button = document.querySelector('#theme');
const system = matchMedia('(prefers-color-scheme: dark)');

function stored() {
  try { return localStorage.getItem('theme'); } catch { return null; }
}

function show(theme) {
  document.documentElement.dataset.theme = theme;
  // The browser's own chrome follows the page's choice, not only the system's.
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  for (const meta of document.querySelectorAll('meta[name=theme-color]')) meta.content = paper;
  button.setAttribute('aria-label', theme === 'dark' ? 'Switch to day' : 'Switch to night');
}

show(document.documentElement.dataset.theme);

button.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  show(theme);
  // Storage can be blocked in private windows; the choice then lasts for this page.
  try { localStorage.setItem('theme', theme); } catch { /* nothing to save to */ }
});

system.addEventListener('change', event => {
  if (!stored()) show(event.matches ? 'dark' : 'light');
});
