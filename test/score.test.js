import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES } from '../public/js/protocol.js';
import { score, median, medianByStep, firstAndLastThird, lateCounters } from '../public/js/score.js';

const near = (actual, expected, tol = 1e-9) => assert.ok(Math.abs(actual - expected) < tol, `${actual} != ${expected}`);
const hit = (rt, shownAt = 0) => ({ type: 'response', rt, shownAt, drawGap: 16.7 });

test('median of odd, even and empty lists', () => {
  assert.equal(median([300, 100, 200]), 200);
  assert.equal(median([400, 100, 300, 200]), 250);
  assert.equal(median([9, 80, 700]), 80);
  assert.equal(median([]), null);
});

test('worked example: 200, 250, 400, 500', () => {
  // 1000/RT = 5, 4, 2.5, 2. Mean = 13.5 / 4 = 3.375.
  // The shortcut 1000 / mean RT would give 1000 / 337.5 = 2.963.
  const s = score([200, 250, 400, 500].map((rt) => hit(rt)), MODES.standard);
  near(s.speed, 3.375);
  assert.equal(s.median, 325);
  assert.equal(s.lapses, 1);
  assert.equal(s.fastest, 200);
  assert.equal(s.slowest, 500);
  near(s.slowestSpeed, 2);
});

test('fastest and slowest 10% with twenty responses', () => {
  // 210, 220, ... 400. A tenth of twenty is two.
  const rts = Array.from({ length: 20 }, (_, i) => 210 + 10 * i);
  const s = score(rts.map((rt) => hit(rt)).reverse(), MODES.standard);
  assert.equal(s.tenth, 2);
  assert.equal(s.fastest, 215);
  assert.equal(s.slowest, 395);
  near(s.slowestSpeed, (1000 / 390 + 1000 / 400) / 2);
  assert.equal(s.median, 305);
});

test('size of the 10% group rounds to nearest, with a minimum of one', () => {
  const tenth = (n) => score(Array.from({ length: n }, () => hit(300)), MODES.brief).tenth;
  assert.deepEqual([1, 4, 14, 15, 62, 65, 95].map(tenth), [1, 1, 1, 2, 6, 7, 10]);
});

test('lapse thresholds include the exact value', () => {
  const trials = [354, 355, 499, 500].map((rt) => hit(rt));
  assert.equal(score(trials, MODES.brief).lapses, 3);
  assert.equal(score(trials, MODES.standard).lapses, 1);
});

test('time-outs count as 30 second lapses, false starts and held presses do not count', () => {
  const s = score([
    hit(250),
    { type: 'timeout', rt: 30000, shownAt: 1, drawGap: 16 },
    { type: 'false-start', rt: null, shownAt: null, drawGap: null },
    { type: 'false-start', rt: 60, shownAt: 2, drawGap: 16 },
    { type: 'held', rt: 260, shownAt: 3, drawGap: 16 },
  ], MODES.standard);
  assert.deepEqual([s.valid, s.lapses, s.falseStarts, s.timeouts, s.held], [2, 1, 2, 1, 1]);
  near(s.speed, (4 + 1000 / 30000) / 2);
  assert.equal(s.median, 15125);
});

test('a session with no valid response has no averages', () => {
  const s = score([{ type: 'false-start', rt: null, shownAt: null, drawGap: null }], MODES.brief);
  assert.deepEqual([s.valid, s.median, s.speed, s.fastest, s.slowest, s.falseStarts], [0, null, null, null, null, 1]);
});

test('chart steps and thirds use the time the counter appeared', () => {
  const trials = [hit(200, 1000), hit(300, 29999), hit(400, 30000), hit(900, 185000)];
  const steps = medianByStep(trials, MODES.brief);
  assert.deepEqual(steps.map((s) => [s.from, s.median, s.n]), [[0, 250, 2], [30000, 400, 1], [150000, 900, 1]]);
  assert.deepEqual(firstAndLastThird(trials, MODES.brief), { first: 300, last: 900 });
});

test('late counters are those that took more than one refresh', () => {
  const gaps = [16.7, 17, 33.4, null].map((drawGap) => ({ drawGap }));
  assert.equal(lateCounters(gaps, 16.7), 1);
  assert.equal(lateCounters(gaps, null), null);
});
