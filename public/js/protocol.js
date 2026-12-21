// Every number here is explained and cited in PROTOCOL.md.

export const FALSE_START_MS = 100;
export const TIMEOUT_MS = 30000;
export const FEEDBACK_MS = 1000;
export const HELD_MS = 3000;

export const MODES = {
  brief: {
    id: 'brief',
    name: '3-minute test',
    durationMs: 3 * 60 * 1000,
    intervals: [1, 2, 3, 4],
    copiesPerBlock: 2,
    lapseMs: 355,
    chartStepMs: 30 * 1000,
  },
  standard: {
    id: 'standard',
    name: '10-minute test',
    durationMs: 10 * 60 * 1000,
    intervals: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    copiesPerBlock: 1,
    lapseMs: 500,
    chartStepMs: 60 * 1000,
  },
};

// Shuffled blocks keep the number of counters similar between sessions.
export function* intervalStream(mode, random = Math.random) {
  for (;;) {
    const block = [];
    for (let i = 0; i < mode.copiesPerBlock; i++) block.push(...mode.intervals);
    for (let i = block.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [block[i], block[j]] = [block[j], block[i]];
    }
    yield* block;
  }
}
