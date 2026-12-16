// The Hamster Wheel demo (from the hamster-wheel project), running entirely in the browser.
// The real project does this on a server. Here the agents are stand-ins: nothing calls GitHub or an AI model.
const $ = id => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const AGENTS = [
  { role: 'Scout', job: "Reads the repos and decides what is worth building. Can't change anything." },
  { role: 'Builder', job: "Writes the feature on a branch. Can't approve its own work." },
  { role: 'Judge', job: "Runs the checks and approves or rejects. Can't write code." },
  { role: 'Merger', job: 'Merges only what the Judge approved.' },
];
const STAGE_AGENT = { Scouting: 'Scout', Building: 'Builder', Judging: 'Judge', Merging: 'Merger' };
const ALLOWED = {
  'contents:Read': 'read code', 'contents:Write': 'write code',
  'issues:Read': 'read issues',
  'pull_requests:Read': 'read pull requests', 'pull_requests:Write': 'change pull requests',
  'checks:Read': 'read checks', 'checks:Write': 'post checks',
};
const STATUS = {
  Scouting: () => "He's sniffing around the repos for something to build.",
  Building: r => `He's off. Building ${r.proposal.feature} for ${r.proposal.repo}.`,
  Judging: () => 'Holding very still while the Judge reads his code.',
  Merging: () => 'Approved. Sprinting to the merge.',
  Merged: r => `Merged ${r.proposal.feature}. He gets a sunflower seed.`,
  Rejected: () => 'Rejected. The wheel threw him.',
  NothingToAdd: () => 'Nothing worth building, so he went back to sleep.',
  Stopped: () => "You stopped the run. He's asleep.",
  Failed: () => 'Something broke, and the wheel threw him.',
};
const CLIP = {
  Scouting: 'scout', Building: 'run', Judging: 'judge', Merging: 'sprint', Merged: 'snack',
  Rejected: 'thrown', Failed: 'thrown', NothingToAdd: 'sleep', Stopped: 'sleep',
};
const ENDED = { Merged: 'Merged', Rejected: 'Rejected', NothingToAdd: 'Nothing to add', Stopped: 'Stopped', Failed: 'Failed' };

let run;              // the run on screen

const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const sentence = text => text[0].toUpperCase() + text.slice(1);
const list = new Intl.ListFormat('en');

const rows = Object.fromEntries(AGENTS.map(({ role, job }) => {
  const item = el('li', 'agent');
  const top = el('div', 'agent-top');
  const time = el('time');
  top.append(el('h3', '', role), time);
  const about = el('p', 'job', job);
  const lines = el('ol', 'lines');
  const access = el('p', 'access');
  item.append(top, about, lines, access);
  $('agents').append(item);
  return [role, { item, time, about, lines, access }];
}));

function renderAgent(role) {
  const { item, about, lines, access, time } = rows[role];
  const grant = run.grants.findLast(g => g.role === role);
  const working = !run.isFinished && STAGE_AGENT[run.stage] === role;
  item.dataset.state = working ? 'working' : grant ? 'done' : run.isFinished ? 'skipped' : 'waiting';
  about.hidden = Boolean(grant);

  const events = run.events.filter(e => e.actor === role);
  for (const event of events.slice(lines.childElementCount)) {
    const line = el('li');
    line.append(el('time', '', clock(new Date(event.at) - new Date(run.startedAt))), el('span', '', event.message));
    lines.append(line);
  }

  access.replaceChildren();
  access.classList.toggle('closed', Boolean(grant?.revokedAt));
  if (grant) {
    const can = Object.entries(grant.permissions).map(([name, level]) => ALLOWED[`${name}:${level}`] ?? `${level} ${name}`);
    access.append(el('b', '', grant.revokedAt ? 'Access revoked. ' : 'Access open. '),
      `${grant.revokedAt ? 'Could' : 'Can'} ${list.format(can)} in ${list.format(grant.repos)}.`);
  } else {
    time.textContent = run.isFinished ? 'not needed' : 'waiting';
  }
}

function renderResult() {
  const box = $('result');
  box.hidden = !run.isFinished;
  box.className = run.stage === 'Rejected' || run.stage === 'Failed' ? 'bad' : '';
  if (!run.isFinished) return;
  const { proposal, summary } = run;

  if (run.stage !== 'Merged') {
    const [title, lead] = {
      Rejected: () => [`${sentence(proposal.feature)} didn't make it`, `${run.events.at(-1).message}. Nothing was merged into ${proposal.repo}.`],
      NothingToAdd: () => ['Nothing worth adding', 'The Scout looked at every repo and decided against adding something just to add it.'],
      Stopped: () => ['You stopped this run', 'Nothing was recorded as merged, and every agent lost its access.'],
      Failed: () => ['The run broke', 'Nothing was recorded as merged. Wake him up to try again.'],
    }[run.stage]();
    box.replaceChildren(el('h2', '', title), el('p', 'lead', lead));
    return;
  }

  const did = el('ul', 'did');
  did.append(...summary.did.map(text => el('li', '', text)));
  const files = el('table', 'files');
  for (const file of summary.files) {
    const row = files.insertRow();
    row.insertCell().textContent = file.path;
    row.insertCell().append(el('span', 'plus', `+${file.added}`), ' ', el('span', 'minus', `−${file.removed}`));
  }
  const took = clock(new Date(run.finishedAt) - new Date(run.startedAt));
  box.replaceChildren(
    el('h2', '', `${sentence(proposal.repo)} now has ${proposal.feature}`),
    el('p', 'lead', proposal.reason),
    el('h3', '', 'What we did'), did,
    el('h3', '', 'What was merged'), files,
    el('p', 'fine', `Commit ${summary.commit.slice(0, 7)}. ${summary.checksPassed} checks passed. Took ${took}.`),
    el('h3', '', 'What could come next'),
    el('p', '', `${sentence(summary.next)} was the runner-up this time.`));
}

function renderHistory(past) {
  $('past').hidden = !past.length;
  $('history').replaceChildren(...past.map(old => {
    const row = el('li', 'past-run');
    const what = old.proposal ? `${sentence(old.proposal.feature)} for ${old.proposal.repo}` : 'No feature picked';
    row.append(el('span', '', what), el('time', '', ENDED[old.stage] ?? ''));
    return row;
  }));
}

function render([current, ...past]) {
  if (!current) return;
  const isNew = current.id !== run?.id;
  const changed = isNew || current.stage !== run.stage;
  run = current;
  if (isNew) {
    for (const role in rows) rows[role].lines.replaceChildren();
    $('panel').scrollTo({ top: 0 });
    renderHistory(past);
  }
  for (const { role } of AGENTS) renderAgent(role);
  if (changed) {
    $('status').textContent = STATUS[run.stage](run);
    scene = CLIP[run.stage];
    show();
    $('run').hidden = !run.isFinished;
    $('run').textContent = 'Go again';
    $('stop').hidden = run.isFinished;
    $('logTitle').textContent = run.isFinished ? 'How it went' : 'Happening now';
    renderResult();
    if (run.isFinished) $('panel').scrollTo({ top: 0 });
  }
  tick();
  if (!run.isFinished) follow();
}

const saved = () => { try { return localStorage.getItem('hamsterView'); } catch { return null; } };
let view = ['corner', 'front', 'close'].includes(saved()) ? saved() : 'corner';
let scene = 'sleep';
const MOVING = new Set(['corner-run']); // the rest are still pictures until their clips exist
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Fades to the clip for the current scene and camera. Clips are pre-rendered by tools/render. */
function show() {
  const [next, old] = [...document.querySelectorAll('.scene')].sort((a, b) => a.classList.contains('on') - b.classList.contains('on'));
  const file = `nhi/${view}-${scene}`;
  if (old.dataset.file === file) return;
  const swap = () => {
    if (next.dataset.file !== file) return;
    next.classList.add('on');
    old.classList.remove('on');
    old.pause();
  };
  next.dataset.file = file;
  next.poster = `${file}.jpg`;
  next.loop = scene !== 'thrown';
  if (still.matches || !MOVING.has(`${view}-${scene}`)) {
    next.removeAttribute('src');
    next.load();
    // Wait for the picture, so a slow connection never fades to an empty scene.
    const picture = new Image();
    picture.onload = picture.onerror = swap;
    picture.src = `${file}.jpg`;
    return;
  }
  next.src = `${file}.mp4`;
  next.play().then(swap, swap);
}
for (const button of document.querySelectorAll('[data-view]')) {
  const press = () => document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  button.addEventListener('click', () => {
    view = button.dataset.view;
    try { localStorage.setItem('hamsterView', view); } catch {}
    press();
    show();
  });
  press();
}
show();

/** Keeps the working agent in view inside the panel, without moving the page itself. */
function follow() {
  const panel = $('panel'), row = rows[STAGE_AGENT[run.stage]].item;
  const over = row.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 24;
  if (over > 0 && panel.scrollHeight > panel.clientHeight) panel.scrollBy({ top: over, behavior: 'smooth' });
}

function tick() {
  if (!run) return;
  const now = Date.now();
  for (const grant of run.grants) {
    const end = grant.revokedAt ? new Date(grant.revokedAt) : now;
    rows[grant.role].time.textContent = clock(end - new Date(grant.issuedAt));
  }
}
setInterval(tick, 250);

// ---------- The run, simulated here ----------
const REPOS = ['demo-repo-one', 'demo-repo-two'];
// The most each role may ever be given. Nobody gets to edit the CI that checks them.
const PERMISSIONS = {
  Scout: { contents: 'Read', issues: 'Read', pull_requests: 'Read' },
  Builder: { contents: 'Write', pull_requests: 'Write' },
  Judge: { contents: 'Read', pull_requests: 'Read', checks: 'Write' },
  Merger: { contents: 'Write', pull_requests: 'Write', checks: 'Read' },
};
const IDEAS = [
  { feature: 'keyboard shortcuts', reason: 'Every action needs a mouse today.',
    did: ['Added shortcuts for search, save and close', 'Added a help window that lists them', 'Kept shortcuts off while you are typing in a field'],
    files: [['src/shortcuts.ts', 84, 0], ['src/HelpDialog.tsx', 52, 3], ['tests/shortcuts.test.ts', 61, 0]] },
  { feature: 'CSV export', reason: 'Data goes in, but there is no way to get it back out.',
    did: ['Added an Export button to the table', 'Escaped commas, quotes and line breaks', 'Stopped spreadsheet formulas from running when the file opens'],
    files: [['src/export.ts', 73, 0], ['src/Table.tsx', 18, 4], ['tests/export.test.ts', 88, 0]] },
  { feature: 'a health check', reason: 'Nothing reports whether the service is up.',
    did: ['Added a /healthz endpoint', 'Made it check the database as well as the app', 'Pointed the container health check at it'],
    files: [['src/health.ts', 37, 0], ['Dockerfile', 2, 0], ['tests/health.test.ts', 44, 0]] },
];
const STOPPED = Symbol('stopped');
const runs = []; // newest first
let stopRun = null;

const pick = items => items[Math.floor(Math.random() * items.length)];
const sha = () => Array.from({ length: 40 }, () => pick('0123456789abcdef')).join('');

async function simulate(outcome) {
  const me = {
    id: sha(), startedAt: Date.now(), finishedAt: null, stage: 'Scouting',
    proposal: null, summary: null, grants: [], events: [], isFinished: false,
  };
  runs.unshift(me);
  runs.length = Math.min(runs.length, 8);
  const save = () => render(runs.map(r => ({ ...r })));
  const stopped = new Promise((_, reject) => { stopRun = () => reject(STOPPED); });
  stopped.catch(() => {});

  const log = (stage, actor, message) => {
    me.stage = stage;
    me.isFinished = stage in ENDED;
    if (me.isFinished) me.finishedAt = Date.now();
    me.events.push({ at: Date.now(), stage, actor, message });
    save();
  };
  // One step under its own identity. Access is always revoked afterwards, even if the run is stopped.
  const as = async (stage, role, repos, work) => {
    const grant = { role, repos, permissions: PERMISSIONS[role], issuedAt: Date.now(), revokedAt: null };
    me.grants.push(grant);
    me.stage = stage;
    save();
    try {
      return await work(async (message, ms) => {
        log(stage, role, message);
        await Promise.race([new Promise(done => setTimeout(done, ms)), stopped]);
      });
    } finally {
      grant.revokedAt = Date.now();
      save();
    }
  };

  try {
    const idea = await as('Scouting', 'Scout', REPOS, async say => {
      for (const name of REPOS) await say(`Reading ${name}`, 1300);
      await say('Comparing ideas with what has been built before', 1600);
      return outcome === 'Nothing' ? null : pick(IDEAS);
    });
    if (!idea) return log('NothingToAdd', 'Scout', 'Nothing worth adding right now');
    const repo = pick(REPOS);
    me.proposal = { repo, feature: idea.feature, reason: idea.reason };
    log('Scouting', 'Scout', `Picked ${idea.feature} for ${repo}`);

    await as('Building', 'Builder', [repo], async say => {
      await say('Started a new branch', 1000);
      for (const [path] of idea.files) await say(`Writing ${path}`, 1900);
      await say('Opened a pull request', 900);
    });
    await as('Judging', 'Judge', [repo], async say => {
      await say('Running the tests', 2200);
      await say('Reading the change line by line', 2200);
    });
    if (outcome === 'Reject') return log('Rejected', 'Judge', 'Rejected: the tests do not cover the new code');
    log('Judging', 'Judge', 'Approved: 14 checks passed and the change matches the plan');

    await as('Merging', 'Merger', [repo], async say => {
      await say('Confirming this is the commit that was approved', 1300);
      await say('Merging into main', 1300);
    });
    me.summary = {
      commit: sha(), did: idea.did, checksPassed: 14,
      files: idea.files.map(([path, added, removed]) => ({ path, added, removed })),
      next: IDEAS[(IDEAS.indexOf(idea) + 1) % IDEAS.length].feature,
    };
    log('Merged', 'Merger', `Merged into ${repo}`);
  } catch (error) {
    if (error !== STOPPED) console.error(error);
    log(error === STOPPED ? 'Stopped' : 'Failed', null, error === STOPPED ? 'Run stopped' : 'Something broke');
  }
}

$('run').addEventListener('click', () => {
  if (runs[0] && !runs[0].isFinished) return;
  for (const name of new Set(Object.values(CLIP))) new Image().src = `nhi/${view}-${name}.jpg`; // ready before each fade
  simulate($('outcome').value);
  $('stop').focus({ preventScroll: true });
});
$('stop').addEventListener('click', () => stopRun?.());
