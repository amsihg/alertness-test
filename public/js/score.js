const mean = (xs) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
const speed = (rt) => 1000 / rt;

export function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export const isValid = (trial) => trial.type === 'response' || trial.type === 'timeout';

export function score(trials, mode) {
  const rts = trials.filter(isValid).map((t) => t.rt).sort((a, b) => a - b);
  const count = (type) => trials.filter((t) => t.type === type).length;
  const counts = {
    valid: rts.length,
    falseStarts: count('false-start'),
    timeouts: count('timeout'),
    held: count('held'),
    lapses: rts.filter((rt) => rt >= mode.lapseMs).length,
  };
  if (!rts.length) {
    return { ...counts, median: null, speed: null, fastest: null, slowest: null, slowestSpeed: null, tenth: 0 };
  }

  const tenth = Math.max(1, Math.round(rts.length / 10));
  const slow = rts.slice(-tenth);
  return {
    ...counts,
    tenth,
    median: median(rts),
    speed: mean(rts.map(speed)),
    fastest: mean(rts.slice(0, tenth)),
    slowest: mean(slow),
    slowestSpeed: mean(slow.map(speed)),
  };
}

// Median reaction time in equal slices of the session, for the chart line.
export function medianByStep(trials, mode) {
  const steps = [];
  for (let from = 0; from < mode.durationMs; from += mode.chartStepMs) {
    const last = from + mode.chartStepMs >= mode.durationMs;
    const rts = trials
      .filter((t) => isValid(t) && t.shownAt >= from && (last || t.shownAt < from + mode.chartStepMs))
      .map((t) => t.rt);
    if (rts.length) steps.push({ at: from + mode.chartStepMs / 2, from, median: median(rts), n: rts.length });
  }
  return steps;
}

export function firstAndLastThird(trials, mode) {
  const third = mode.durationMs / 3;
  const valid = trials.filter(isValid);
  return {
    first: median(valid.filter((t) => t.shownAt < third).map((t) => t.rt)),
    last: median(valid.filter((t) => t.shownAt >= 2 * third).map((t) => t.rt)),
  };
}

// A counter normally reaches the screen one refresh after it is drawn.
export function lateCounters(trials, frameMs) {
  if (!frameMs) return null;
  return trials.filter((t) => t.drawGap !== null && t.drawGap > frameMs * 1.5).length;
}
