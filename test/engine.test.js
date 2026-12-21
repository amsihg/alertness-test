import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, intervalStream } from '../public/js/protocol.js';
import { Engine } from '../public/js/engine.js';
import { score } from '../public/js/score.js';

const FRAME = 1000 / 60;

// Advances frame by frame from the last time until the condition holds.
function harness(mode = MODES.standard, random = seeded(1)) {
  const engine = new Engine(mode, { random });
  let t = 5000;
  engine.start(t);
  return {
    engine,
    get now() { return t; },
    until(condition) {
      while (!condition(engine)) {
        t += FRAME;
        engine.frame(t);
      }
      return t;
    },
    wait(ms) {
      const end = t + ms;
      while (t + FRAME <= end) {
        t += FRAME;
        engine.frame(t);
      }
      t = end;
    },
    tap(at, input = 'keyboard', hold = 50) {
      engine.press(at, input);
      engine.release(at + hold);
    },
  };
}

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

test('published settings', () => {
  const { brief, standard } = MODES;
  assert.deepEqual([brief.durationMs, brief.lapseMs, brief.intervals], [180000, 355, [1, 2, 3, 4]]);
  assert.deepEqual([standard.durationMs, standard.lapseMs, standard.intervals], [600000, 500, [2, 3, 4, 5, 6, 7, 8, 9, 10]]);
});

test('each block holds every interval equally often, in changing order', () => {
  for (const mode of Object.values(MODES)) {
    const stream = intervalStream(mode, seeded(7));
    const size = mode.intervals.length * mode.copiesPerBlock;
    const orders = new Set();
    for (let b = 0; b < 20; b++) {
      const block = Array.from({ length: size }, () => stream.next().value);
      orders.add(block.join());
      for (const s of mode.intervals) assert.equal(block.filter((x) => x === s).length, mode.copiesPerBlock);
    }
    assert.ok(orders.size > 15);
  }
});

test('reaction time runs from the frame after the counter is drawn', () => {
  const h = harness();
  const drawn = h.until((e) => e.phase === 'drawn');
  const onset = h.until((e) => e.phase === 'on');
  assert.ok(Math.abs(onset - drawn - FRAME) < 1e-6);
  h.tap(onset + 273.4);
  const [trial] = h.engine.trials;
  assert.equal(trial.rt, 273);
  assert.equal(trial.type, 'response');
  assert.equal(trial.drawGap, 16.7);
});

test('the counter waits for the interval, measured from the last response', () => {
  const h = harness();
  for (let i = 0; i < 12; i++) {
    const from = i === 0 ? 5000 : h.engine.startedAt + h.engine.trials.at(-1).endedAt;
    const planned = h.engine.interval * 1000;
    const onset = h.until((e) => e.phase === 'on');
    const actual = onset - from;
    assert.ok(actual >= planned && actual <= planned + 2 * FRAME + 1, `${actual} against ${planned}`);
    h.tap(onset + 250);
    h.wait(300);
  }
});

test('false starts: early press, press before the counter is visible, under 100 ms', () => {
  const h = harness();
  h.wait(500);
  h.tap(h.now);
  assert.deepEqual([h.engine.trials[0].type, h.engine.trials[0].rt], ['false-start', null]);
  assert.equal(h.engine.view(h.now + 999).kind, 'false-start');
  assert.equal(h.engine.view(h.now + 1000).kind, 'blank');

  h.until((e) => e.phase === 'drawn');
  h.tap(h.now + 5);
  assert.deepEqual([h.engine.trials[1].type, h.engine.trials[1].rt], ['false-start', null]);

  h.until((e) => e.phase === 'on');
  h.tap(h.now + 99.4);
  assert.deepEqual([h.engine.trials[2].type, h.engine.trials[2].rt], ['false-start', 99]);

  h.wait(200);
  h.until((e) => e.phase === 'on');
  h.tap(h.now + 100);
  assert.deepEqual([h.engine.trials[3].type, h.engine.trials[3].rt], ['response', 100]);
});

test('an input stamped before the counter appeared is a false start with no time', () => {
  const h = harness();
  const onset = h.until((e) => e.phase === 'on');
  h.tap(onset - 3);
  assert.deepEqual([h.engine.trials[0].type, h.engine.trials[0].rt], ['false-start', null]);
});

test('a false start begins a new interval', () => {
  const h = harness();
  h.wait(1500);
  h.tap(h.now);
  assert.equal(h.engine.dueAt, h.now + h.engine.interval * 1000);
});

test('feedback shows for one second inside the next interval', () => {
  const h = harness();
  const onset = h.until((e) => e.phase === 'on');
  h.tap(onset + 300);
  assert.deepEqual(h.engine.view(onset + 1299), { kind: 'response', ms: 300 });
  assert.equal(h.engine.view(onset + 1300).kind, 'blank');
  assert.equal(h.engine.dueAt, onset + 300 + h.engine.interval * 1000);
});

test('no response for 30 seconds is a 30,000 ms time-out', () => {
  const h = harness();
  const onset = h.until((e) => e.phase === 'on');
  const end = h.until((e) => e.trials.length === 1);
  assert.ok(end - onset >= 30000 && end - onset < 30000 + FRAME + 1e-6);
  assert.deepEqual([h.engine.trials[0].type, h.engine.trials[0].rt], ['timeout', 30000]);
});

test('holding for 3 seconds excludes the response and restarts on release', () => {
  const h = harness(MODES.brief);
  const onset = h.until((e) => e.phase === 'on');
  h.engine.press(onset + 280, 'touch');
  h.until((e) => e.phase === 'held');
  assert.ok(h.now - (onset + 280) >= 3000);
  assert.equal(h.engine.trials.length, 1);
  assert.equal(h.engine.trials[0].type, 'held');
  assert.equal(score(h.engine.trials, MODES.brief).valid, 0);
  h.wait(8000);
  assert.equal(h.engine.view(h.now).kind, 'held');
  h.engine.release(h.now);
  assert.equal(h.engine.phase, 'wait');
  assert.equal(h.engine.dueAt, h.now + h.engine.interval * 1000);
});

test('no counter appears while the button is still down', () => {
  const h = harness({ ...MODES.brief, intervals: [1] });
  const onset = h.until((e) => e.phase === 'on');
  h.engine.press(onset + 280, 'keyboard');
  h.wait(280 + 2000);
  assert.equal(h.engine.phase, 'wait');
  h.engine.release(h.now);
  assert.equal(h.engine.dueAt, h.now + 1000);
  assert.equal(h.engine.trials[0].type, 'response');
});

test('a second press without a release is ignored', () => {
  const h = harness();
  const onset = h.until((e) => e.phase === 'on');
  h.engine.press(onset + 250, 'keyboard');
  h.engine.press(onset + 260, 'touch');
  assert.equal(h.engine.trials.length, 1);
});

test('the first response after the time limit ends the test', () => {
  const h = harness(MODES.brief);
  while (h.engine.phase !== 'done') {
    const onset = h.until((e) => e.phase === 'on');
    h.tap(onset + 260);
    h.wait(300);
  }
  const ends = h.engine.trials.map((t) => t.endedAt);
  assert.ok(ends.at(-1) >= 180000 && ends.at(-1) < 180000 + 4000 + 300 + 3 * FRAME);
  assert.ok(ends.at(-2) < 180000);
  h.engine.press(h.now + 5000, 'keyboard');
  assert.equal(h.engine.trials.length, ends.length);
});

test('sessions produce about as many counters as the published averages', () => {
  // Published averages: 62.3 for the 3-minute test and 93.6 for the 10-minute test.
  for (const [mode, published] of [[MODES.brief, 62.3], [MODES.standard, 93.6]]) {
    const h = harness(mode, seeded(3));
    while (h.engine.phase !== 'done') {
      const onset = h.until((e) => e.phase === 'on');
      h.tap(onset + 280);
      h.wait(300);
    }
    assert.ok(Math.abs(h.engine.trials.length - published) < 5, `${h.engine.trials.length} against ${published}`);
  }
});
