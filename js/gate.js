// Checks a small expression table the way a differential expression run should
// before any statistics start: refuse and name the cell, never repair.

const isMissing = text => ['', 'na', 'nan', 'n/a', 'null'].includes(text.trim().toLowerCase());
const INTEGER_MAX = 2147483647;

const METHODS = {
  DESeq2: 'integer counts',
  edgeR: 'counts, fractions allowed',
  'limma-voom': 'counts, fractions allowed',
  limma: 'any finite value',
};

const SAMPLES = ['case_1', 'case_2', 'case_3', 'ctrl_1', 'ctrl_2', 'ctrl_3'];
const GENES = ['gene_1', 'gene_2', 'gene_3', 'gene_4', 'gene_5'];
const COUNTS = [
  [512, 604, 571, 130, 98, 142],
  [87, 65, 92, 301, 288, 340],
  [1204, 1377, 1150, 1262, 1198, 1305],
  [0, 3, 1, 0, 2, 0],
  [44, 51, 39, 47, 40, 55],
];

const clean = () => ({ samples: [...SAMPLES], genes: [...GENES], cells: COUNTS.map(row => row.map(String)) });
const EXAMPLES = {
  clean: () => clean(),
  normalised: () => ({ ...clean(), cells: COUNTS.map(row => row.map(n => (n * .137).toFixed(2))) }),
  missing: () => { const t = clean(); t.cells[1][4] = 'NA'; return t; },
  duplicate: () => { const t = clean(); t.samples[2] = 'case_2'; return t; },
  empty: () => { const t = clean(); t.cells.forEach(row => { row[5] = '0'; }); return t; },
};

function duplicate(ids) {
  const at = ids.findIndex((id, i) => ids.indexOf(id) !== i);
  return at < 0 ? null : { at, id: ids[at] };
}

export function check({ samples, genes, cells }, method) {
  for (const [kind, ids] of [['sample', samples], ['gene', genes]]) {
    const blank = ids.findIndex(isMissing);
    if (blank >= 0) return { message: `Missing ${kind} ID at position ${blank + 1}.`, [kind]: blank };
    const twice = duplicate(ids.map(id => id.trim()));
    if (twice) return { message: `${twice.id} appears twice. Repeated ${kind} IDs are never averaged for you.`, [kind]: twice.at };
  }
  const counts = method !== 'limma';
  const tests = [
    [isMissing, () => 'is missing. A zero will not be put in its place.'],
    [v => Number.isNaN(Number(v)), v => `is “${v}”, which is not a number.`],
    [v => !Number.isFinite(Number(v)), () => 'is too large to represent.'],
    [v => counts && Number(v) < 0, v => `is ${v}. Counts cannot be negative.`],
    [v => method === 'DESeq2' && !Number.isInteger(Number(v)), v => `is ${v}. DESeq2 needs whole counts, and nothing is rounded here.`],
    [v => method === 'DESeq2' && Number(v) > INTEGER_MAX, v => `is ${v}, beyond the largest integer DESeq2 can hold.`],
  ];
  for (const [fails, explain] of tests) {
    for (let gene = 0; gene < genes.length; gene++) {
      for (let sample = 0; sample < samples.length; sample++) {
        const value = cells[gene][sample].trim();
        if (fails(value)) return { message: `${genes[gene]} in ${samples[sample]} ${explain(value)}`, gene, sample };
      }
    }
  }
  if (counts) {
    const sample = samples.findIndex((_, i) => cells.every(row => Number(row[i]) === 0));
    if (sample >= 0) return { message: `${samples[sample]} has no reads at all.`, sample, column: true };
  }
  return null;
}

const demo = document.querySelector('#gate');
if (demo) {
  const table = demo.querySelector('table');
  const method = demo.querySelector('select');
  const verdict = demo.querySelector('output');
  let data = clean();

  const field = (value, label, write) => {
    const input = document.createElement('input');
    input.value = value;
    input.setAttribute('aria-label', label);
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.addEventListener('input', () => { write(input.value); judge(); });
    return input;
  };

  const build = () => {
    const head = document.createElement('tr');
    const corner = document.createElement('td');
    head.append(corner, ...data.samples.map((id, i) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.append(field(id, `Sample ${i + 1} ID`, v => { data.samples[i] = v; }));
      return th;
    }));
    const body = data.genes.map((id, g) => {
      const row = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      th.append(field(id, `Gene ${g + 1} ID`, v => { data.genes[g] = v; }));
      row.append(th, ...data.cells[g].map((value, s) => {
        const td = document.createElement('td');
        td.append(field(value, `Gene ${g + 1}, sample ${s + 1}`, v => { data.cells[g][s] = v; }));
        return td;
      }));
      return row;
    });
    table.replaceChildren(head, ...body);
  };

  const judge = () => {
    const refusal = check(data, method.value);
    demo.querySelector('[data-needs]').textContent = METHODS[method.value];
    verdict.dataset.tone = refusal ? 'stop' : 'good';
    verdict.textContent = refusal
      ? `Refused. ${refusal.message}`
      : `Accepted. ${data.genes.length} genes in 3 cases and 3 controls go to ${method.value} exactly as typed.`;
    [...table.rows].forEach((row, r) => [...row.cells].forEach((cell, c) => {
      const hit = refusal && (refusal.column
        ? c === refusal.sample + 1
        : r === (refusal.gene ?? -1) + 1 && c === (refusal.sample ?? -1) + 1);
      cell.classList.toggle('bad', Boolean(hit));
      cell.querySelector('input')?.setAttribute('aria-invalid', String(Boolean(hit)));
    }));
  };

  demo.addEventListener('click', event => {
    const example = event.target.dataset?.example;
    if (!example) return;
    data = EXAMPLES[example]();
    build();
    judge();
    // On a narrow screen the refused cell can sit outside the visible part of the table.
    const bad = table.querySelector('.bad');
    const pane = table.parentElement;
    pane.scrollLeft = bad ? bad.offsetLeft - (pane.clientWidth - bad.offsetWidth) / 2 : 0;
  });
  method.addEventListener('change', judge);
  build();
  judge();
}
