// The approval seal on the home page: change the plan on one slip and the seal
// across the join no longer lines up.

const figure = document.querySelector('#joint');
const button = figure.querySelector('button');
const output = figure.querySelector('output');
const changed = figure.querySelector('[data-changed]');

const STATES = {
  whole: {
    genes: 'top 500',
    action: 'Change the plan after approval',
    verdict: 'The plan matches its approval. The job can run.',
  },
  broken: {
    genes: 'top 100',
    action: 'Put it back',
    verdict: 'This is no longer the plan that was approved. The job is refused.',
  },
};

function show(name) {
  const state = STATES[name];
  figure.toggleAttribute('data-broken', name === 'broken');
  changed.textContent = state.genes;
  button.textContent = state.action;
  output.textContent = state.verdict;
}

button.hidden = false;
button.addEventListener('click', () => show(figure.hasAttribute('data-broken') ? 'whole' : 'broken'));
