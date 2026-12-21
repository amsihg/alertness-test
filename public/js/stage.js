import { MODES } from './protocol.js';
import { Engine } from './engine.js';
import { median } from './score.js';

const $ = (id) => document.getElementById(id);
const COUNTDOWN_MS = 3000;

// The event's own timestamp marks when the input reached the browser, so work
// on the page cannot lengthen a reaction time. Fall back if it looks wrong.
export function inputTime(event) {
  const now = performance.now();
  const stamp = event.timeStamp;
  return stamp > 0 && stamp <= now && now - stamp < 5000 ? stamp : now;
}

class Tone {
  constructor() {
    this.on = false;
    try {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.context.destination);
      this.oscillator = this.context.createOscillator();
      this.oscillator.frequency.value = 660;
      this.oscillator.connect(this.gain);
      this.oscillator.start();
      this.context.resume();
    } catch {
      this.context = null;
    }
  }
  set(on) {
    if (on === this.on) return;
    this.on = on;
    if (this.context) this.gain.gain.setTargetAtTime(on ? 0.12 : 0, this.context.currentTime, 0.01);
  }
  close() {
    this.context?.close().catch(() => {});
  }
}

// Runs one test in the full-screen dialog. Resolves with a session, or with
// a reason when the test did not finish.
export function runTest(modeId) {
  const mode = MODES[modeId];
  const stage = $('stage');
  const run = $('run');
  const ready = $('ready');
  const counter = $('counter');
  const hint = $('hint');

  return new Promise((resolve) => {
    const listeners = new AbortController();
    const listen = (target, type, handler, options = {}) =>
      target.addEventListener(type, handler, { ...options, signal: listeners.signal });

    let engine = null;
    let running = false;
    let raf = 0;
    let lastFrame = null;
    let startAt = null;
    let tone = null;
    let wakeLock = null;
    let shown = null;
    let downBy = null;
    let startedAt = null;
    const frameGaps = [];

    const finish = (result) => {
      running = false;
      cancelAnimationFrame(raf);
      listeners.abort();
      tone?.close();
      wakeLock?.release().catch(() => {});
      stage.close();
      resolve(result);
    };

    const show = (text, style, note = '') => {
      const key = `${text}|${style}|${note}`;
      if (key === shown) return;
      shown = key;
      counter.textContent = text;
      counter.className = style;
      hint.textContent = note;
    };

    const paint = (view) => {
      switch (view.kind) {
        case 'counter': return show(view.ms, '');
        case 'response': return show(view.ms, 'feedback');
        case 'false-start': return show('False start', 'words', 'Wait for the counter before you press.');
        case 'timeout': return show('No response', 'words', 'The counter stopped at 30 seconds.');
        case 'held': return show('Let go', 'words', 'Release the key or lift your finger to continue.');
        default: return show('', '');
      }
    };

    const frame = (t) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (lastFrame !== null && frameGaps.length < 120) frameGaps.push(t - lastFrame);
      lastFrame = t;

      if (!engine) {
        startAt ??= t + COUNTDOWN_MS;
        if (t < startAt) return show(Math.ceil((startAt - t) / 1000), 'feedback', 'Get ready');
        engine = new Engine(mode);
        startedAt = new Date().toISOString();
        engine.start(t);
      }

      engine.frame(t);
      const view = engine.view(t);
      if (view.kind === 'done') return finish({ session: toSession() });
      paint(view);
      tone.set(view.kind === 'held' || view.kind === 'timeout');
    };

    const toSession = () => {
      const inputs = new Set(engine.trials.map((trial) => trial.input).filter(Boolean));
      return {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        mode: mode.id,
        startedAt,
        input: inputs.size > 1 ? 'mixed' : [...inputs][0] ?? null,
        frameMs: Math.round(median(frameGaps) * 10) / 10,
        trials: engine.trials,
      };
    };

    const begin = () => {
      ready.hidden = true;
      run.hidden = false;
      running = true;
      tone = new Tone();
      navigator.wakeLock?.request('screen').then((lock) => {
        if (running) wakeLock = lock;
        else lock.release();
      }).catch(() => {});
      stage.focus();
      raf = requestAnimationFrame(frame);
    };

    const press = (event, source, input) => {
      if (!engine || downBy !== null) return;
      downBy = source;
      engine.press(inputTime(event), input);
    };
    const release = (event, source) => {
      if (downBy !== source) return;
      downBy = null;
      engine.release(inputTime(event));
    };

    listen(stage, 'keydown', (event) => {
      if (!running || event.code !== 'Space') return;
      event.preventDefault();
      if (!event.repeat) press(event, 'key', 'keyboard');
    });
    listen(stage, 'keyup', (event) => {
      if (!running || event.code !== 'Space') return;
      event.preventDefault();
      release(event, 'key');
    });
    listen(run, 'pointerdown', (event) => {
      if (event.target === $('stop') || event.button !== 0) return;
      event.preventDefault();
      try { run.setPointerCapture(event.pointerId); } catch { /* the pointer already left */ }
      press(event, event.pointerId, event.pointerType === 'mouse' ? 'mouse' : 'touch');
    });
    listen(run, 'pointerup', (event) => release(event, event.pointerId));
    listen(run, 'pointercancel', (event) => release(event, event.pointerId));
    listen(run, 'contextmenu', (event) => event.preventDefault());

    const interrupt = () => {
      if (running) finish({ reason: 'The test stopped because this page was no longer in view. Nothing was saved.' });
    };
    listen(document, 'visibilitychange', () => { if (document.hidden) interrupt(); });
    listen(window, 'blur', interrupt);

    const quit = () => finish({ reason: running ? 'You stopped the test early. Nothing was saved.' : '' });
    listen(stage, 'cancel', (event) => { event.preventDefault(); quit(); });
    // Android's back gesture can close a dialog without sending cancel first.
    listen(stage, 'close', quit);
    listen($('stop'), 'click', quit);
    listen($('cancel'), 'click', quit);
    listen($('begin'), 'click', begin);

    $('stage-title').textContent = mode.name;
    ready.hidden = false;
    run.hidden = true;
    show('', '');
    stage.showModal();
    $('begin').focus();
  });
}
