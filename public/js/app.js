import { MODES } from './protocol.js';
import { score, isValid, firstAndLastThird, lateCounters } from './score.js';
import { drawChart, drawLegend, clock } from './chart.js';
import { History } from './storage.js';
import { sessionCsv, historyCsv } from './csv.js';
import { exampleSession } from './example.js';
import { comparable, compareRows } from './compare.js';
import { runTest } from './stage.js';

const $ = (id) => document.getElementById(id);
const example = exampleSession();
const history = new History();
let current = example;
let pair = null;

const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const ms = (x) => Math.round(x).toLocaleString('en-US');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const when = (session) => new Date(session.startedAt).toLocaleString('en-US', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

function metricRows(s, mode) {
  return [
    ['Median reaction time', ms(s.median), 'ms', 'Half your responses were faster and half slower.'],
    ['Response speed', s.speed.toFixed(2), 'per second', 'Mean reciprocal reaction time. Higher is faster.'],
    ['Lapses', s.lapses, `of ${s.valid}`, `Responses of ${mode.lapseMs} ms or slower.`],
    ['False starts', s.falseStarts, '', 'Pressed with no counter showing, or under 100 ms.'],
    ['Fastest 10%', ms(s.fastest), 'ms', `Average of your fastest ${plural(s.tenth, 'response')}.`],
    ['Slowest 10%', ms(s.slowest), 'ms', `Average of your slowest ${plural(s.tenth, 'response')} (${s.slowestSpeed.toFixed(2)} per second).`],
  ];
}

function trendText(session, mode) {
  const { first, last } = firstAndLastThird(session.trials, mode);
  if (first === null || last === null) return '';
  const gap = Math.round(last) - Math.round(first);
  const minutes = mode.durationMs / 60000;
  const span = minutes === 3 ? ['first minute', 'last minute'] : ['first third', 'last third'];
  if (gap === 0) return `The median was ${ms(first)} ms in both the ${span[0]} and the ${span[1]}.`;
  return `The median went from ${ms(first)} ms in the ${span[0]} to ${ms(last)} ms in the ${span[1]}, ` +
    (gap > 0
      ? `${gap} ms slower. Tiredness can cause that, but one session can't show that it did.`
      : `${-gap} ms faster.`);
}

function timingText(session) {
  const late = lateCounters(session.trials, session.frameMs);
  const counters = session.trials.filter((t) => t.drawGap !== null).length;
  const parts = [];
  if (session.frameMs) parts.push(`Your screen refreshed every ${session.frameMs} ms.`);
  if (late !== null) parts.push(`${late === 0 ? 'No counters' : `${late} of ${plural(counters, 'counter')}`} reached the screen late.`);
  const input = { keyboard: 'the keyboard', touch: 'touch', mouse: 'the mouse', mixed: 'more than one input' }[session.input];
  if (input) parts.push(`You responded with ${input}.`);
  const held = session.trials.filter((t) => t.type === 'held').length;
  if (held) parts.push(`Left out because the button was held for 3 seconds or more: ${held}.`);
  return parts.join(' ');
}

const byDate = (sessions) => [...sessions].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

const RESULT_NAMES = { response: 'Response', timeout: 'No response, lapse', 'false-start': 'False start', held: 'Held too long, left out' };

function showSession(session) {
  current = session;
  const isExample = session === example;
  const mode = MODES[session.mode];
  const s = score(session.trials, mode);

  $('result-title').textContent = isExample ? 'Example result' : 'Your result';
  $('result-note').textContent = isExample
    ? 'Simulated data for a 10-minute test. Your own result replaces it when you finish a test.'
    : `${mode.name}, ${when(session)}.`;

  $('metrics').replaceChildren(...metricRows(s, mode).map(([name, value, unit, what]) => make('div', {},
    make('dt', { textContent: name }),
    make('dd', { className: 'value' }, String(value), unit && make('span', { className: 'unit', textContent: ` ${unit}` })),
    make('dd', { className: 'what', textContent: what }),
  )));
  $('trend').textContent = trendText(session, mode);
  $('timing-note').textContent = isExample ? '' : timingText(session);
  $('show-example').hidden = isExample;
  $('trials').replaceChildren(...session.trials.map((t, i) => make('tr', {},
    make('td', { textContent: i + 1 }),
    make('td', { textContent: t.shownAt === null ? '' : clock(t.shownAt) }),
    make('td', { textContent: RESULT_NAMES[t.type] + (t.type === 'response' && t.rt >= mode.lapseMs ? ', lapse' : '') }),
    make('td', { className: 'num', textContent: t.rt === null ? '' : `${t.rt.toLocaleString('en-US')} ms` }),
  )));
  drawLegend($('legend'), mode);
  drawChart($('chart'), session.trials, mode);
}

function showHistory() {
  const sessions = byDate(history.sessions);
  $('history').hidden = $('history-link').hidden = sessions.length === 0;
  $('history-note').textContent = history.persistent
    ? 'Saved only in this browser.'
    : "This browser won't store new results, so they'll be lost when you close the page. Download them as CSV to keep them.";

  $('session-rows').replaceChildren(...sessions.map((session) => {
    const mode = MODES[session.mode];
    const s = score(session.trials, mode);
    const cell = (label, text) => {
      const td = make('td', { className: 'num', textContent: text });
      td.dataset.label = label;
      return td;
    };
    const action = (name, handler) => {
      const button = make('button', { type: 'button', className: 'link', textContent: name, onclick: handler });
      button.setAttribute('aria-label', `${name} result from ${when(session)}`);
      return button;
    };
    return make('tr', {},
      make('td', { textContent: when(session) }),
      make('td', { textContent: `${mode.durationMs / 60000} minutes` }),
      cell('Median', `${ms(s.median)} ms`),
      cell('Speed', `${s.speed.toFixed(2)}/s`),
      cell('Lapses', s.lapses),
      cell('False starts', s.falseStarts),
      make('td', { className: 'row-actions' },
        action('View', () => { showSession(session); goTo('result'); }),
        action('Delete', (event) => confirmThen(event.currentTarget, 'Confirm delete', () => {
          history.remove(session.id);
          if (current === session || current.id === session.id) showSession(example);
          showHistory();
          focusHistory();
        })),
      ),
    );
  }));
  showCompare();
}

function fillPicker(select, sessions, chosen) {
  select.replaceChildren(...sessions.map((s) => make('option', {
    value: s.id, textContent: `${when(s)}, ${MODES[s.mode].durationMs / 60000} min`, selected: s === chosen,
  })));
}

function showCompare(firstId, secondId) {
  const sessions = byDate(comparable(history.sessions));
  $('compare').hidden = sessions.length === 0;
  pair = null;
  if (!sessions.length) return;

  const second = sessions.find((s) => s.id === secondId);
  const first = sessions.find((s) => s.id === firstId) ??
    sessions.find((s) => s !== (second ?? sessions[0]) && s.mode === (second ?? sessions[0]).mode);
  const others = sessions.filter((s) => s !== first && s.mode === first.mode);
  pair = [first, others.includes(second) ? second : others[0]];

  fillPicker($('first-session'), sessions, pair[0]);
  fillPicker($('second-session'), others, pair[1]);
  const [a, b] = pair.map((s) => s.input);
  $('compare-note').textContent = a && b && a !== b
    ? 'You used a different input in each session, which changes the timing delay and may explain part of the difference.'
    : 'Two sessions can differ by chance. A different device or browser changes the scores too.';
  $('compare-rows').replaceChildren(...compareRows(...pair).map((r) => make('tr', {},
    Object.assign(make('th', { textContent: r.name }), { scope: 'row' }),
    make('td', { className: 'num', textContent: r.first }),
    make('td', { className: 'num', textContent: r.second }),
    make('td', { className: 'num', textContent: r.change }),
  )));
  drawPair();
}

function drawPair() {
  if (!pair) return;
  const both = pair.flatMap((s) => s.trials);
  drawChart($('first-chart'), pair[0].trials, MODES[pair[0].mode], both);
  drawChart($('second-chart'), pair[1].trials, MODES[pair[1].mode], both);
}

// Deleting takes a second press on the same button instead of a pop-up.
// Pressing or focusing anything else resets it. Blur doesn't work: Safari moves
// focus off a button as soon as it is clicked.
function confirmThen(button, question, action) {
  if (button.dataset.armed) return action();
  const original = button.textContent;
  const label = button.getAttribute('aria-label');
  button.dataset.armed = 'yes';
  button.textContent = question;
  button.removeAttribute('aria-label');

  const reset = (event) => {
    if (button.contains(event.target)) return;
    document.removeEventListener('pointerdown', reset);
    document.removeEventListener('focusin', reset);
    delete button.dataset.armed;
    button.textContent = original;
    if (label) button.setAttribute('aria-label', label);
  };
  document.addEventListener('pointerdown', reset);
  document.addEventListener('focusin', reset);
}

// The history section is hidden once its last session is deleted.
function focusHistory() {
  $($('history').hidden ? 'result-title' : 'history-title').focus();
}

function goTo(id) {
  const heading = $(`${id}-title`);
  heading.focus({ preventScroll: true });
  $(id).scrollIntoView({ block: 'start' });
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = make('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function start(button) {
  $('notice').textContent = '';
  const { session, reason } = await runTest(button.dataset.start);
  if (!session) {
    $('notice').textContent = reason;
    button.focus();
    return;
  }
  if (!session.trials.some(isValid)) {
    $('notice').textContent = 'The test finished without a valid response, so there is nothing to score. Nothing was saved.';
    button.focus();
    return;
  }
  history.add(session);
  showSession(session);
  showHistory();
  goTo('result');
}

for (const button of document.querySelectorAll('[data-start]')) {
  button.addEventListener('click', () => start(button));
}
$('show-example').addEventListener('click', () => { showSession(example); goTo('result'); });
$('download-session').addEventListener('click', () => {
  const stamp = current === example ? 'example' : current.startedAt.slice(0, 16).replace(':', '');
  download(`alertness-${current.mode}-${stamp}.csv`, sessionCsv(current));
});
$('download-history').addEventListener('click', () => download('alertness-history.csv', historyCsv(history.sessions)));
$('clear-history').addEventListener('click', (event) => confirmThen(event.currentTarget, 'Confirm delete all', () => {
  history.clear();
  if (current !== example) showSession(example);
  showHistory();
  focusHistory();
}));

$('first-session').addEventListener('change', (event) => showCompare(event.target.value, $('second-session').value));
$('second-session').addEventListener('change', (event) => showCompare($('first-session').value, event.target.value));

function redrawOnResize(holder, draw) {
  let known = 0;
  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (!width || width === known) return;
    known = width;
    draw();
  }).observe(holder);
}
redrawOnResize($('chart'), () => drawChart($('chart'), current.trials, MODES[current.mode]));
redrawOnResize($('first-chart'), drawPair);

$('result').hidden = false;
const [latest] = byDate(history.sessions);
showSession(latest ?? example);
showHistory();
