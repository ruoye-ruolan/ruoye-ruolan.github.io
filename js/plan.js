// One simulated PCA request: the plan is judged, a person approves that exact
// plan, and the report's numbers are filled in from stored facts.

const GENES_IN_FILE = 5000;
const MIN_SAMPLES = 3;

const demo = document.querySelector('#plan');
const $ = name => demo.querySelector(`[data-${name}]`);
const samples = demo.querySelector('[name=samples]');
const genes = demo.querySelector('[name=genes]');
const method = demo.querySelector('[name=method]');

const state = { revision: 0, stored: '', data: 1, seen: 1, token: 'fresh', stage: 'draft' };
let timer = 0;

const thousands = n => Number(n).toLocaleString('en-US');
const plan = () => ({
  samples: Number(samples.value),
  genes: genes.value === 'all' ? GENES_IN_FILE : Number(genes.value),
  method: method.value,
});

// FNV-1a, so that any change to the plan visibly changes its fingerprint.
function fingerprint(text) {
  let hash = 0x811c9dc5;
  for (const c of text) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function refusal(p) {
  if (p.samples < MIN_SAMPLES) return { text: `PCA needs at least ${MIN_SAMPLES} samples. This cohort has ${p.samples}.`, repairs: [] };
  if (p.method === 'mle' && p.genes > p.samples) {
    return {
      text: `Choosing the component count by maximum likelihood needs at least as many samples as genes. This plan has ${thousands(p.samples)} samples and ${thousands(p.genes)} genes.`,
      repairs: [['two', 'Ask for 2 components'], ['variance', 'Keep 90% of the variance'],
        ...(p.samples >= 50 ? [['genes', `Keep the top ${p.samples >= 100 ? 100 : 50} genes`]] : [])],
    };
  }
  return null;
}

const describe = { two: '2 components', variance: 'enough components for 90% of the variance', mle: 'component count by maximum likelihood' };

function edited() {
  clearTimeout(timer);
  Object.assign(state, { token: 'fresh', stage: 'draft', seen: state.data });
  $('notice').textContent = '';
  render();
}

// Only a plan that could be approved becomes a revision; a refused one is never stored.
function store() {
  const text = JSON.stringify(plan());
  if (refusal(plan())) $('notice').textContent = 'Stopped before approval. ' + refusal(plan()).text;
  else if (text !== state.stored) Object.assign(state, { stored: text, revision: state.revision + 1 });
  render();
}

function report(p) {
  const code = parseInt(fingerprint(JSON.stringify(p)), 16);
  const first = 22 + code % 160 / 10;
  const second = 8 + (code >>> 8) % 60 / 10;
  return [['The analysis used '], [thousands(p.samples), 'samples used'], [' samples and '], [thousands(p.genes), 'genes used'],
    [' genes. The first component explains '], [first.toFixed(1) + '%', 'variance, component 1'],
    [' of the variance and the second '], [second.toFixed(1) + '%', 'variance, component 2'], ['.']];
}

function render() {
  const p = plan();
  const stop = refusal(p);
  $('samples').textContent = thousands(p.samples);
  $('sheet').hidden = Boolean(stop);
  $('stop').hidden = !stop;
  if (stop) {
    $('why').textContent = stop.text;
    $('repairs').replaceChildren(...stop.repairs.map(([id, text]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.repair = id;
      button.textContent = text;
      return button;
    }));
    return;
  }
  $('terms').textContent = `PCA on ${thousands(p.samples)} samples and ${thousands(p.genes)} genes, ${describe[p.method]}, then one scatter figure.`;
  $('revision').textContent = state.revision;
  $('hash').textContent = fingerprint(JSON.stringify(p));
  $('data').textContent = 'version ' + state.seen;
  const waiting = state.stage === 'draft';
  $('approve').hidden = !waiting;
  $('tamper').hidden = !waiting;
  $('sheet').classList.toggle('stamped', !waiting);
  const steps = ['analysis', 'figure', 'report'];
  const reached = { draft: -1, analysis: 0, figure: 1, report: 2 }[state.stage];
  $('steps').hidden = waiting;
  [...$('steps').children].forEach((step, i) => {
    step.dataset.state = i < reached || state.stage === 'report' ? 'done' : i === reached ? 'now' : 'next';
    if (i === reached && steps[i] !== 'report') step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current');
  });
  $('report').hidden = state.stage !== 'report';
  if (state.stage === 'report') {
    $('text').replaceChildren(...report(p).map(([text, fact]) => {
      if (!fact) return text;
      const mark = document.createElement('data');
      mark.value = text;
      mark.title = 'From stored result: ' + fact;
      mark.textContent = text;
      return mark;
    }));
  }
}

function approve() {
  if (state.data !== state.seen) {
    $('notice').textContent = 'Refused. The data changed after this page was drawn, so you would be approving something you have not seen. Here is the current version.';
    Object.assign(state, { seen: state.data, token: 'fresh' });
    render();
    return;
  }
  if (state.token === 'lapsed') {
    $('notice').textContent = 'Refused. This approval page was older than five minutes. Here is a fresh one.';
    state.token = 'fresh';
    render();
    return;
  }
  $('notice').textContent = 'Approved. The run may do what this sheet says and nothing else.';
  const next = stage => {
    state.stage = stage;
    render();
    if (stage === 'report') $('notice').textContent = 'The report is ready.';
    if (stage === 'analysis') timer = setTimeout(next, 1300, 'figure');
    if (stage === 'figure') timer = setTimeout(next, 1100, 'report');
  };
  next('analysis');
  $('title').focus();
}

demo.addEventListener('input', event => { if (event.target.name) edited(); });
demo.addEventListener('change', event => { if (event.target.name) store(); });
demo.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { repair, act } = button.dataset;
  if (repair) {
    if (repair === 'genes') genes.value = plan().samples >= 100 ? '100' : '50';
    else method.value = repair;
    edited();
    store();
    $('approve').focus();
  }
  if (act === 'approve') approve();
  if (act === 'data') { state.data++; $('notice').textContent = 'Someone replaces the data file while you read. Now try to approve.'; }
  if (act === 'wait') { state.token = 'lapsed'; $('notice').textContent = 'Five minutes pass. Now try to approve.'; }
});
if (refusal(plan())) render(); else store();
