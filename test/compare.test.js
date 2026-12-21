import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparable, compareRows } from '../public/js/compare.js';

const session = (id, mode, rts, extra = []) => ({
  id, mode, trials: [...rts.map((rt, i) => ({ type: 'response', rt, shownAt: i * 60000 })), ...extra],
});
const early = { type: 'false-start', rt: null, shownAt: null };

test('only sessions with another of the same length can be compared', () => {
  const [a, b, c] = [session('a', 'brief', [200]), session('b', 'standard', [200]), session('c', 'brief', [200])];
  assert.deepEqual(comparable([a, b, c]), [a, c]);
  assert.deepEqual(comparable([a, b]), []);
  assert.deepEqual(comparable([a]), []);
});

test('two sessions worked out by hand', () => {
  // First: 200, 250, 400. Speeds 5, 4, 2.5, mean 3.8333. One lapse at 355 ms.
  // Second: 250, 250, 250. Speed 4. No lapses, one false start.
  const rows = compareRows(session('a', 'brief', [200, 250, 400]), session('b', 'brief', [250, 250, 250], [early]));
  assert.deepEqual(rows.map((r) => [r.name, r.first, r.second, r.change]), [
    ['Median reaction time', '250 ms', '250 ms', 'No change'],
    ['Response speed', '3.83/s', '4.00/s', '0.17/s faster'],
    ['Lapses', '1', '0', '1 fewer'],
    ['False starts', '0', '1', '1 more'],
    ['Fastest 10%', '200 ms', '250 ms', '50 ms slower'],
    ['Slowest 10%', '400 ms', '250 ms', '150 ms faster'],
    ['Slowing, first to last third', '200 ms', '0 ms', '200 ms less'],
  ]);
});

test('a session with no responses in one third has no slowing value', () => {
  const rows = compareRows(session('a', 'brief', [300]), session('b', 'brief', [300, 300, 300]));
  assert.deepEqual([rows.at(-1).first, rows.at(-1).second, rows.at(-1).change], ['None', '0 ms', '']);
});
