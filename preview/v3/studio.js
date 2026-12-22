const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const menu = $('#toggle');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#menu').classList.toggle('open', open);
}
menu.onclick = () => showMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false);
    menu.focus();
  }
});

function choices(selector, change) {
  const buttons = all(selector);
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      change(index, button.textContent);
    };
  });
}
choices('.layout button', index => $('.cases').classList.toggle('list', index === 1));
choices('.filters button', (index, label) => {
  for (const note of all('.notes li')) note.hidden = index !== 0 && note.dataset.topic !== label;
});

import {initArtwork} from './illustrations.js';
import {initNetwork} from './network.js';

choices('.lab-switch button', index => {
  $('#network').hidden = index === 0;
  $('#ridge').hidden = index !== 0;
});
initNetwork($('#network'));
initArtwork($('#helix'),$('#weave'));

const sections = all('#menu a');
function markSection() {
  const atEnd = window.innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? sections.at(-1) : sections.filter(link => $(link.hash).getBoundingClientRect().top <= 148).at(-1);
  sections.forEach(link => {
    if (link === current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', markSection, {passive:true});
window.addEventListener('resize', markSection);
markSection();
