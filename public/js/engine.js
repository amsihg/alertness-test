import { FALSE_START_MS, TIMEOUT_MS, FEEDBACK_MS, HELD_MS, intervalStream } from './protocol.js';

// Takes frame and input timestamps instead of reading a clock, so the tests can
// replay a whole session with exact times.
export class Engine {
  constructor(mode, { random = Math.random } = {}) {
    this.mode = mode;
    this.intervals = intervalStream(mode, random);
    this.phase = 'idle';
    this.trials = [];
    this.message = null;
    this.downAt = null;
    this.pressTrial = null;
  }

  start(t) {
    this.startedAt = t;
    this.beginInterval(t);
  }

  beginInterval(t) {
    this.phase = 'wait';
    this.interval = this.intervals.next().value;
    this.dueAt = t + this.interval * 1000;
    this.drawnAt = null;
    this.onsetAt = null;
  }

  frame(t) {
    if (this.phase === 'idle' || this.phase === 'done') return;

    if (this.phase !== 'held' && this.downAt !== null && t - this.downAt >= HELD_MS) {
      if (this.pressTrial) this.pressTrial.type = 'held';
      this.phase = 'held';
      return;
    }

    if (this.phase === 'wait' && t >= this.dueAt && this.downAt === null) {
      this.phase = 'drawn';
      this.drawnAt = t;
    } else if (this.phase === 'drawn') {
      // Pixels drawn in one frame cannot be seen before the next one starts.
      this.phase = 'on';
      this.onsetAt = t;
    } else if (this.phase === 'on' && t - this.onsetAt >= TIMEOUT_MS) {
      this.record(t, { type: 'timeout', rt: TIMEOUT_MS });
    }
  }

  press(t, input) {
    if (this.phase === 'idle' || this.phase === 'done' || this.downAt !== null) return;
    this.downAt = t;

    // An input can carry a timestamp from just before the counter appeared.
    const rt = this.phase === 'on' && t >= this.onsetAt ? Math.round(t - this.onsetAt) : null;
    const type = rt === null || rt < FALSE_START_MS ? 'false-start' : 'response';
    this.pressTrial = this.record(t, { type, rt, input });
  }

  release(t) {
    if (this.downAt === null) return;
    this.downAt = null;
    this.pressTrial = null;
    if (this.phase === 'held' || (this.phase === 'wait' && t >= this.dueAt)) {
      this.message = null;
      this.beginInterval(t);
    }
  }

  record(t, { type, rt, input = null }) {
    const sinceStart = (x) => (x === null ? null : Math.round(x - this.startedAt));
    const trial = {
      type,
      rt,
      input,
      interval: this.interval,
      shownAt: sinceStart(this.onsetAt),
      endedAt: sinceStart(t),
      drawGap: this.onsetAt === null ? null : Math.round((this.onsetAt - this.drawnAt) * 10) / 10,
    };
    this.trials.push(trial);
    this.message = { type, rt, until: t + FEEDBACK_MS };

    // The first response after the time limit is the last one.
    if (t - this.startedAt >= this.mode.durationMs) this.phase = 'done';
    else this.beginInterval(t);
    return trial;
  }

  view(t) {
    if (this.phase === 'held') return { kind: 'held' };
    if (this.phase === 'drawn') return { kind: 'counter', ms: 0 };
    if (this.phase === 'on') return { kind: 'counter', ms: Math.max(0, Math.round(t - this.onsetAt)) };
    if (this.message && t < this.message.until) {
      return { kind: this.message.type, ms: this.message.rt };
    }
    return { kind: this.phase === 'done' ? 'done' : 'blank' };
  }
}
