import { MODES } from './protocol.js';
import { score, isValid } from './score.js';

const toCsv = (rows) => rows.map((row) => row.map((cell) => cell ?? '').join(',')).join('\r\n') + '\r\n';
const fixed = (x, digits) => (x === null ? null : x.toFixed(digits));

export function sessionCsv(session) {
  const mode = MODES[session.mode];
  const head = [
    'session_started', 'test', 'trial', 'result', 'reaction_time_ms', 'lapse',
    'planned_interval_s', 'counter_shown_ms', 'ended_ms', 'draw_gap_ms', 'input',
  ];
  const rows = session.trials.map((t, i) => [
    session.startedAt, session.mode, i + 1, t.type, t.rt,
    isValid(t) ? Number(t.rt >= mode.lapseMs) : null,
    t.interval, t.shownAt, t.endedAt, t.drawGap, t.input,
  ]);
  return toCsv([head, ...rows]);
}

export function historyCsv(sessions) {
  const head = [
    'session_started', 'test', 'valid_responses', 'median_rt_ms', 'mean_reciprocal_rt_per_s',
    'lapses', 'lapse_threshold_ms', 'false_starts', 'fastest_10pct_mean_rt_ms',
    'slowest_10pct_mean_rt_ms', 'slowest_10pct_mean_reciprocal_rt_per_s', 'timeouts',
    'held_presses', 'input', 'refresh_interval_ms',
  ];
  const rows = sessions.map((session) => {
    const mode = MODES[session.mode];
    const s = score(session.trials, mode);
    return [
      session.startedAt, session.mode, s.valid, fixed(s.median, 1), fixed(s.speed, 4),
      s.lapses, mode.lapseMs, s.falseStarts, fixed(s.fastest, 1),
      fixed(s.slowest, 1), fixed(s.slowestSpeed, 4), s.timeouts,
      s.held, session.input, session.frameMs,
    ];
  });
  return toCsv([head, ...rows]);
}
