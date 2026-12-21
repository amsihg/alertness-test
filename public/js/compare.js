import { MODES } from './protocol.js';
import { score, firstAndLastThird } from './score.js';

// Only sessions of the same length can be compared, so a session needs at
// least one other of its kind.
export const comparable = (sessions) =>
  sessions.filter((a) => sessions.some((b) => b !== a && b.mode === a.mode));

const count = (x) => x.toLocaleString('en-US');

// The change is taken from the rounded values on screen, so the columns add up.
function row(name, [a, b], { digits = 0, unit = '', words }) {
  const [first, second] = [a, b].map((x) => (x === null ? null : Number(x.toFixed(digits))));
  const text = (x) => (x === null ? 'None' : `${digits ? x.toFixed(digits) : count(x)}${unit}`);
  let change = '';
  if (first !== null && second !== null) {
    const gap = Number((second - first).toFixed(digits));
    change = gap === 0 ? 'No change' : `${text(Math.abs(gap))} ${gap > 0 ? words[0] : words[1]}`;
  }
  return { name, first: text(first), second: text(second), change };
}

export function compareRows(a, b) {
  const mode = MODES[a.mode];
  const [s, t] = [a, b].map((x) => score(x.trials, mode));
  const slowing = [a, b].map((x) => {
    const { first, last } = firstAndLastThird(x.trials, mode);
    return first === null || last === null ? null : Math.round(last) - Math.round(first);
  });
  const time = { unit: ' ms', words: ['slower', 'faster'] };
  const tally = { words: ['more', 'fewer'] };
  return [
    row('Median reaction time', [s.median, t.median], time),
    row('Response speed', [s.speed, t.speed], { digits: 2, unit: '/s', words: ['faster', 'slower'] }),
    row('Lapses', [s.lapses, t.lapses], tally),
    row('False starts', [s.falseStarts, t.falseStarts], tally),
    row('Fastest 10%', [s.fastest, t.fastest], time),
    row('Slowest 10%', [s.slowest, t.slowest], time),
    row('Slowing, first to last third', slowing, { unit: ' ms', words: ['more', 'less'] }),
  ];
}
