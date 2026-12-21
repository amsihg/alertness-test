import { MODES } from './protocol.js';
import { Engine } from './engine.js';

// Simulated data, labelled as simulated wherever it is shown. A fixed seed
// gives every visitor the same example, and the real engine produces it.

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function exampleSession(seed = 1) {
  const mode = MODES.standard;
  const frameMs = 1000 / 60;
  const random = seeded(seed);
  const engine = new Engine(mode, { random });

  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  // Reaction times have a long right tail that grows with time on task.
  const reaction = (progress) => {
    const tail = -Math.log(1 - random()) * (35 + 55 * progress);
    const slip = random() < 0.01 + 0.07 * progress ? 180 + 260 * random() : 0;
    return Math.max(170, 235 + 30 * progress + 22 * normal() + tail + slip);
  };

  let t = 0;
  let respondAt = null;
  let earlyAt = null;
  engine.start(t);
  while (engine.phase !== 'done') {
    t += frameMs;
    const before = engine.phase;
    engine.frame(t);
    if (engine.phase === 'on' && before === 'drawn') {
      respondAt = t + reaction(Math.min(1, t / mode.durationMs));
      earlyAt = null;
    }
    const pressAt = engine.phase === 'on' ? respondAt : earlyAt;
    if (pressAt !== null && t >= pressAt) {
      engine.press(pressAt, 'keyboard');
      engine.release(pressAt + 60);
      respondAt = null;
      earlyAt = random() < 0.03 && engine.interval > 4 ? t + 3000 : null;
    }
  }
  return { id: 'example', mode: mode.id, startedAt: null, input: 'keyboard', frameMs: 16.7, trials: engine.trials };
}
