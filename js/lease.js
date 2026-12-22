// A small model of a leased job queue. Times are simulated seconds.

const SPEED = 40;            // simulated seconds per real second
const LEASE = 360;
const HEARTBEAT = 120;
const REAPER = 30;
const POLL = 5;
const WORK = 240;
const BACKOFF = 30;
const RESTART = 20;
const MAX_ATTEMPTS = 3;
const LOG_LINES = 7;
const WORKERS = ['A', 'B', 'C'];

const demo = document.querySelector('#lease');
const $ = name => demo.querySelector(`[data-${name}]`);
const buttons = Object.fromEntries([...demo.querySelectorAll('button')].map(b => [b.dataset.do, b]));

let clock, job, workers, events, reaperAt, pollAt, running = false, last = 0;

const time = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const note = (text, tone = '') => { events.unshift({ at: time(clock), text, tone }); events.length = Math.min(events.length, LOG_LINES); $('say').textContent = text; };
const owner = () => workers.find(w => w.name === job?.owner);

function reset() {
  clock = 0; job = null;
  events = [{ at: '0:00', text: 'Three workers are waiting. Submit a job to begin.', tone: '' }];
  reaperAt = REAPER; pollAt = POLL;
  workers = WORKERS.map(name => ({ name, state: 'idle', attempt: 0, done: 0, beatAt: 0, backAt: 0 }));
  $('sql').textContent = 'No write yet.';
  $('rows').textContent = '';
  running = false;
  render();
}

function submit() {
  reset();
  events = [];
  job = { status: 'queued', owner: null, leaseEnd: 0, attempt: 0, max: MAX_ATTEMPTS, runAfter: 0 };
  note('Job submitted.');
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
  render();
}

function claim() {
  if (job.status !== 'queued' || job.runAfter > clock) return;
  const worker = workers.find(w => w.state === 'idle');
  if (!worker) return;
  Object.assign(job, { status: 'processing', owner: worker.name, leaseEnd: clock + LEASE, attempt: job.attempt + 1 });
  Object.assign(worker, { state: 'working', attempt: job.attempt, done: 0, beatAt: clock + HEARTBEAT });
  note(`Worker ${worker.name} claims the job as attempt ${job.attempt}.`);
}

function finish(worker) {
  const accepted = job.status === 'processing' && job.attempt === worker.attempt;
  $('sql').textContent = `UPDATE jobs SET status = 'completed'\nWHERE id = 7 AND status = 'processing' AND attempt = ${worker.attempt}`;
  $('rows').textContent = accepted ? '1 row changed' : '0 rows changed';
  $('rows').dataset.tone = accepted ? 'good' : 'stop';
  if (accepted) {
    Object.assign(job, { status: 'completed', owner: null });
    note(`Worker ${worker.name} finishes attempt ${worker.attempt}. The result is kept.`, 'good');
  } else {
    const why = job.status === 'processing' ? `the job is on attempt ${job.attempt}` : `the job is ${job.status}`;
    note(`Worker ${worker.name} finishes attempt ${worker.attempt}, but ${why}. Write refused.`, 'stop');
  }
  worker.state = 'idle';
}

function reap() {
  if (job.status !== 'processing' || job.leaseEnd > clock) return;
  if (job.attempt >= job.max) {
    Object.assign(job, { status: 'failed', owner: null });
    note(`Lease expired on attempt ${job.attempt} of ${job.max}. The job fails for good.`, 'stop');
    return;
  }
  const wait = BACKOFF * 2 ** (job.attempt - 1);
  Object.assign(job, { status: 'queued', owner: null, runAfter: clock + wait });
  note(`Lease expired. Back in the queue after a ${wait} second wait.`);
}

function advance(seconds) {
  clock += seconds;
  for (const worker of workers) {
    if (worker.state === 'restarting' && worker.backAt <= clock) worker.state = 'idle';
    if (worker.state !== 'working') continue;
    if (worker.beatAt <= clock) {
      worker.beatAt = clock + HEARTBEAT;
      if (job.owner === worker.name) job.leaseEnd = clock + LEASE;
    }
    worker.done += seconds;
    if (worker.done >= WORK) finish(worker);
  }
  if (reaperAt <= clock) { reaperAt = clock + REAPER; reap(); }
  if (pollAt <= clock) { pollAt = clock + POLL; claim(); }
  const busy = workers.some(w => w.state === 'working' || w.state === 'restarting');
  if (!busy && !['queued', 'processing'].includes(job.status)) running = false;
  // Every worker is frozen and nothing is left to expire: wait for the visitor.
  if (!busy && job.status === 'queued' && !workers.some(w => w.state === 'idle') && job.runAfter <= clock) running = false;
}

function tick(now) {
  if (!running) { render(); return; }
  let remaining = Math.min(.1, (now - last) / 1000) * SPEED;
  last = now;
  while (remaining > 0 && running) { const step = Math.min(1, remaining); advance(step); remaining -= step; }
  render();
  if (running) requestAnimationFrame(tick);
}

function resume() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

const actions = {
  submit,
  freeze() {
    const worker = owner();
    worker.state = 'frozen';
    note(`Worker ${worker.name} freezes. Its heartbeats stop.`);
  },
  wake() {
    const worker = workers.find(w => w.state === 'frozen');
    worker.state = 'working';
    worker.beatAt = clock;
    note(`Worker ${worker.name} wakes and carries on with attempt ${worker.attempt}.`);
    resume();
  },
  deploy() {
    const worker = owner();
    Object.assign(job, { status: 'queued', owner: null, runAfter: clock, max: job.max + 1 });
    for (const w of workers) Object.assign(w, { state: 'restarting', backAt: clock + RESTART });
    note(`Deploy: worker ${worker.name} hands the job back. Limit raised to ${job.max}, so nothing was spent.`);
  },
  cancel() {
    const worker = owner();
    Object.assign(job, { status: 'cancelled', owner: null });
    if (worker?.state === 'working') {
      worker.state = 'idle';
      note(`You cancel the job. Worker ${worker.name} is told to stop.`);
    } else {
      note('You cancel the job.');
    }
  },
};

// aria-disabled keeps keyboard focus on a button that has just switched itself off.
function enable(name, on) { buttons[name].setAttribute('aria-disabled', String(!on)); }

function set(node, text) { if (node.textContent !== text) node.textContent = text; }

function render() {
  const live = job && ['queued', 'processing'].includes(job.status);
  const holder = owner();
  set($('clock'), time(clock));
  set($('status'), job ? job.status : 'no job');
  $('status').dataset.tone = { completed: 'good', failed: 'stop', cancelled: 'stop' }[job?.status] ?? '';
  set($('attempt'), job ? `${job.attempt} of ${job.max}` : '–');
  const left = job?.status === 'processing' ? Math.max(0, job.leaseEnd - clock) : 0;
  set($('left'), job?.status === 'processing' ? (left > 0 ? time(left) : 'expired') : '–');
  $('leasebar').style.transform = `scaleX(${left / LEASE})`;
  workers.forEach((worker, i) => {
    const node = demo.querySelectorAll('[data-worker]')[i];
    const busy = worker.state === 'working' || worker.state === 'frozen';
    node.dataset.state = worker.state;
    // A worker still busy on an attempt the job has moved past. Said in words, not only in red.
    const stale = busy && !(job.status === 'processing' && job.attempt === worker.attempt);
    node.classList.toggle('stale', stale);
    set(node.querySelector('span'), busy ? `${worker.state}, attempt ${worker.attempt}${stale ? ', no longer current' : ''}` : worker.state);
    node.querySelector('i').style.transform = `scaleX(${busy ? worker.done / WORK : 0})`;
  });
  buttons.submit.textContent = job ? 'Start again' : 'Submit a job';
  enable('freeze', holder?.state === 'working');
  enable('wake', workers.some(w => w.state === 'frozen'));
  enable('deploy', holder?.state === 'working');
  enable('cancel', Boolean(live));
  const key = events.map(e => e.at + e.text).join();
  const log = $('log');
  if (log.dataset.key !== key) {
    log.dataset.key = key;
    log.replaceChildren(...events.map(({ at, text, tone }) => {
      const item = document.createElement('li');
      const stamp = document.createElement('time');
      stamp.textContent = at;
      item.append(stamp, text);
      item.dataset.tone = tone;
      return item;
    }));
  }
}

demo.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.getAttribute('aria-disabled') === 'true') return;
  actions[button.dataset.do]();
  render();
});
reset();
