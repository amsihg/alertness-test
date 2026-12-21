import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES } from '../public/js/protocol.js';
import { History } from '../public/js/storage.js';
import { sessionCsv, historyCsv } from '../public/js/csv.js';
import { exampleSession } from '../public/js/example.js';
import { score, firstAndLastThird } from '../public/js/score.js';

const KEY = 'alertness-test.sessions';
const fakeStorage = (initial) => {
  const data = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const session = (id = 'a') => ({
  id, mode: 'brief', startedAt: '2026-01-02T03:04:05.000Z', input: 'keyboard', frameMs: 16.7,
  trials: [
    { type: 'response', rt: 250, input: 'keyboard', interval: 2, shownAt: 2017, endedAt: 2267, drawGap: 16.7 },
    { type: 'false-start', rt: null, input: 'keyboard', interval: 3, shownAt: null, endedAt: 3000, drawGap: null },
    { type: 'response', rt: 400, input: 'keyboard', interval: 1, shownAt: 4017, endedAt: 4417, drawGap: 16.7 },
  ],
});

test('sessions survive a reload', () => {
  const storage = fakeStorage();
  new History(() => storage).add(session());
  const reloaded = new History(() => storage);
  assert.deepEqual(reloaded.sessions, [session()]);
  reloaded.remove('a');
  assert.deepEqual(new History(() => storage).sessions, []);
});

test('a second tab does not overwrite the first', () => {
  const storage = fakeStorage();
  const one = new History(() => storage);
  const two = new History(() => storage);
  one.add(session('a'));
  two.add(session('b'));
  assert.deepEqual(new History(() => storage).sessions.map((s) => s.id), ['a', 'b']);
});

test('blocked storage keeps history until the page closes', () => {
  const history = new History(() => { throw new DOMException('blocked', 'SecurityError'); });
  assert.equal(history.persistent, false);
  assert.equal(history.add(session('a')), false);
  assert.equal(history.add(session('b')), false);
  assert.equal(history.sessions.length, 2);
});

test('full storage is reported and keeps the session in memory', () => {
  const storage = { getItem: () => null, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
  const history = new History(() => storage);
  assert.equal(history.persistent, true);
  assert.equal(history.add(session()), false);
  assert.equal(history.sessions.length, 1);
});

test('damaged entries are dropped and good ones kept', () => {
  for (const text of ['{', '"x"', 'null', '{"a":1}']) assert.deepEqual(new History(() => fakeStorage(text)).sessions, []);
  const mixed = [session('good'), null, { ...session('b'), mode: 'toString' }, { ...session('c'), trials: [{ type: 'response', rt: 'x' }] },
    { ...session('empty'), trials: [] }, { ...session('early'), trials: [{ type: 'false-start', rt: null }] }];
  assert.deepEqual(new History(() => fakeStorage(JSON.stringify(mixed))).sessions.map((s) => s.id), ['good']);
});

test('session CSV', () => {
  const lines = sessionCsv(session()).split('\r\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[1], '2026-01-02T03:04:05.000Z,brief,1,response,250,0,2,2017,2267,16.7,keyboard');
  assert.equal(lines[2], '2026-01-02T03:04:05.000Z,brief,2,false-start,,,3,,3000,,keyboard');
  assert.equal(lines[3], '2026-01-02T03:04:05.000Z,brief,3,response,400,1,1,4017,4417,16.7,keyboard');
});

test('history CSV', () => {
  const [head, row] = historyCsv([session()]).split('\r\n').map((line) => line.split(','));
  const get = (name) => row[head.indexOf(name)];
  assert.equal(head.length, row.length);
  assert.equal(get('median_rt_ms'), '325.0');
  assert.equal(get('mean_reciprocal_rt_per_s'), '3.2500');
  assert.equal(get('lapses'), '1');
  assert.equal(get('false_starts'), '1');
});

test('the example is the same every time and shows slowing', () => {
  const a = exampleSession();
  assert.deepEqual(a, exampleSession());
  const s = score(a.trials, MODES.standard);
  assert.ok(s.valid > 85 && s.lapses > 0 && s.falseStarts > 0);
  const { first, last } = firstAndLastThird(a.trials, MODES.standard);
  assert.ok(last > first);
});
