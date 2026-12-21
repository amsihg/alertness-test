import { isValid, medianByStep } from './score.js';

const NS = 'http://www.w3.org/2000/svg';
const HEIGHT = 340;
const MARGIN = { top: 26, right: 8, bottom: 44, left: 48 };
const FLOOR = 100;

function el(name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

const diamond = (x, y, r = 6) => `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

// A few very long lapses would flatten everything else, so the scale stops at
// 1,000 ms and slower responses are pinned to the top edge.
function scaleTop(rts, lapseMs) {
  const slowest = Math.max(...rts, lapseMs + 100);
  return Math.min(1000, Math.max(600, Math.ceil(slowest / 100) * 100));
}

export function drawChart(holder, trials, mode) {
  const points = trials.filter(isValid);
  holder.replaceChildren();
  if (!points.length) return;

  const width = Math.max(260, Math.round(holder.clientWidth));
  const top = scaleTop(points.map((p) => p.rt), mode.lapseMs);
  const end = Math.max(mode.durationMs, ...points.map((p) => p.shownAt));
  const x = (ms) => MARGIN.left + (ms / end) * (width - MARGIN.left - MARGIN.right);
  const y = (rt) => {
    const share = (Math.min(rt, top) - FLOOR) / (top - FLOOR);
    return HEIGHT - MARGIN.bottom - share * (HEIGHT - MARGIN.top - MARGIN.bottom);
  };

  const steps = medianByStep(trials, mode);
  const lapses = points.filter((p) => p.rt >= mode.lapseMs).length;
  const svg = el('svg', {
    viewBox: `0 0 ${width} ${HEIGHT}`, height: HEIGHT, role: 'img', tabindex: 0,
    'aria-label': `Reaction time for each of ${points.length} responses, ${lapses} of them lapses. ` +
      `Median by time: ${steps.map((s) => `${clock(s.from)}, ${Math.round(s.median)} ms`).join('; ')}. ` +
      'Use the left and right arrow keys to read single responses.',
  });

  const tickGap = top > 700 ? 200 : 100;
  for (let rt = tickGap === 200 ? 200 : 100; rt <= top; rt += tickGap) {
    svg.append(
      el('line', { class: 'grid', x1: MARGIN.left, x2: width - MARGIN.right, y1: y(rt), y2: y(rt) }),
      el('text', { x: MARGIN.left - 8, y: y(rt) + 4, 'text-anchor': 'end' }, rt.toLocaleString('en-US')),
    );
  }
  svg.append(el('text', { x: MARGIN.left - 8, y: 12, 'text-anchor': 'end' }, 'ms'));

  const minutes = mode.durationMs / 60000;
  const minuteGap = minutes > 5 && width < 480 ? 2 : 1;
  for (let m = 0; m <= minutes; m += minuteGap) {
    const anchor = m === 0 ? 'start' : m === minutes ? 'end' : 'middle';
    svg.append(el('text', { x: x(m * 60000), y: HEIGHT - MARGIN.bottom + 20, 'text-anchor': anchor }, m));
  }
  svg.append(el('text', { x: (MARGIN.left + width - MARGIN.right) / 2, y: HEIGHT - 6, 'text-anchor': 'middle' }, 'Minutes into the test'));

  const limitY = y(mode.lapseMs);
  svg.append(el('line', { class: 'limit', x1: MARGIN.left, x2: width - MARGIN.right, y1: limitY, y2: limitY }));

  for (const p of points) {
    svg.append(p.rt >= mode.lapseMs
      ? el('path', { class: 'lapse', d: diamond(x(p.shownAt), y(p.rt)) })
      : el('circle', { class: 'dot', cx: x(p.shownAt), cy: y(p.rt), r: 4 }));
  }
  svg.append(el('path', { class: 'trace', d: steps.map((s, i) => `${i ? 'L' : 'M'}${x(s.at)} ${y(s.median)}`).join('') }));

  // Drawn last with a background so dots never run through the words.
  const name = `Lapse line, ${mode.lapseMs} ms`;
  const label = el('text', { class: 'label', x: width - MARGIN.right - 4, y: limitY - 8, 'text-anchor': 'end' }, name);
  const plate = el('rect', { fill: '#0b0b0c' });
  svg.append(plate, label);
  holder.append(svg);
  const box = label.getBBox();
  for (const [key, value] of Object.entries({ x: box.x - 4, y: box.y, width: box.width + 8, height: box.height })) {
    plate.setAttribute(key, value);
  }

  addReadout(holder, svg, points, mode, x, y, width, top);
}

function addReadout(holder, svg, points, mode, x, y, width, top) {
  const ring = el('circle', { class: 'ring', r: 8, visibility: 'hidden' });
  svg.append(ring);
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  tip.setAttribute('aria-live', 'polite');
  const value = document.createElement('strong');
  const detail = document.createElement('span');
  tip.append(value, detail);
  holder.append(tip);
  let current = -1;

  const show = (i) => {
    current = i;
    const p = points[i];
    const px = x(p.shownAt);
    const py = y(p.rt);
    ring.setAttribute('cx', px);
    ring.setAttribute('cy', py);
    ring.setAttribute('visibility', 'visible');
    value.textContent = p.type === 'timeout' ? 'No response in 30 s' : `${p.rt.toLocaleString('en-US')} ms`;
    detail.textContent = `at ${clock(p.shownAt)}${p.rt >= mode.lapseMs ? ', lapse' : ''}${p.rt > top ? ', above the scale' : ''}`;
    tip.hidden = false;
    const left = Math.min(Math.max(0, px - tip.offsetWidth / 2), width - tip.offsetWidth);
    const above = py - tip.offsetHeight - 14;
    tip.style.transform = `translate(${left}px, ${above > 0 ? above : py + 14}px)`;
  };
  const hide = () => {
    tip.hidden = true;
    ring.setAttribute('visibility', 'hidden');
  };

  const nearest = (event) => {
    const frame = svg.getBoundingClientRect();
    const mx = event.clientX - frame.left;
    const my = event.clientY - frame.top;
    let best = 0;
    let bestGap = Infinity;
    points.forEach((p, i) => {
      const gap = Math.hypot(x(p.shownAt) - mx, y(p.rt) - my);
      if (gap < bestGap) [best, bestGap] = [i, gap];
    });
    show(best);
  };
  svg.addEventListener('pointermove', nearest);
  svg.addEventListener('pointerdown', nearest);
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') hide();
    if (!move) return;
    event.preventDefault();
    show(Math.min(points.length - 1, Math.max(0, current + move)));
  });
}

export function drawLegend(holder, mode) {
  const item = (shape, text) => {
    const span = document.createElement('span');
    const svg = el('svg', { width: 22, height: 14, viewBox: '0 0 22 14' });
    svg.append(shape);
    span.append(svg, text);
    return span;
  };
  const per = mode.chartStepMs === 60000 ? 'minute' : '30 seconds';
  holder.replaceChildren(
    item(el('circle', { class: 'dot', cx: 11, cy: 7, r: 4 }), 'Response'),
    item(el('path', { class: 'lapse', d: diamond(11, 7) }), 'Lapse'),
    item(el('path', { class: 'trace', d: 'M2 7H20' }), `Median of each ${per}`),
  );
}

export { clock };
