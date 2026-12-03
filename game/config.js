// Ember Circuit — track and race constants.
// One closed circuit, sampled from a Catmull-Rom spline through 14 control
// points. The start/finish straight is the bottom straight, so the first
// thing a screenshot shows is the chequered line, the pack and the HUD.
export const VIEW = { width: 960, height: 600 };
export const ROAD_WIDTH = 104;
export const LAPS_TO_WIN = 3;
export const SECTORS = 8;

// Control points of the circuit, clockwise around the canvas.
const CONTROL = [
  [180, 500], [480, 520], [760, 500], [860, 420], [820, 300], [880, 180],
  [760, 90], [560, 110], [460, 195], [340, 120], [170, 110], [90, 220],
  [140, 360], [110, 460],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into evenly spaced centreline points.
function buildCentreline() {
  const raw = [];
  const n = CONTROL.length;
  const STEPS = 28;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < STEPS; s++) raw.push(catmullRom(p0, p1, p2, p3, s / STEPS));
  }
  // Resample to equal spacing so "distance along track" is honest.
  const pts = [raw[0]];
  let acc = 0;
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    acc += d;
    if (acc >= 8) {
      pts.push(b);
      acc = 0;
    }
  }
  return pts;
}

export const CENTRELINE = buildCentreline();
export const TRACK_LENGTH = (() => {
  let total = 0;
  for (let i = 0; i < CENTRELINE.length; i++) {
    const a = CENTRELINE[i];
    const b = CENTRELINE[(i + 1) % CENTRELINE.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
})();

// Start/finish sits on the bottom straight: the centreline sample closest
// to (330, 512). Cars are gridded just behind it, facing along the track.
export const START_INDEX = (() => {
  let best = 0;
  let bestD = Infinity;
  CENTRELINE.forEach((p, i) => {
    const d = Math.hypot(p[0] - 330, p[1] - 512);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
})();

export function pointAt(distance) {
  const d = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const step = TRACK_LENGTH / CENTRELINE.length;
  const i = Math.floor(d / step) % CENTRELINE.length;
  const a = CENTRELINE[i];
  const b = CENTRELINE[(i + 1) % CENTRELINE.length];
  const f = (d - i * step) / step;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle };
}

// Same as pointAt, but measured from the start/finish line — the frame
// the race logic (progress, AI lookahead) works in.
export function pointAtFromStart(distance) {
  const step = TRACK_LENGTH / CENTRELINE.length;
  return pointAt(distance + START_INDEX * step);
}

export function nearestOnTrack(x, y, hint = -1) {
  // Local search around the last known sample first; full scan as fallback.
  const scan = (from, to) => {
    let best = -1;
    let bestD = Infinity;
    for (let k = from; k <= to; k++) {
      const i = ((k % CENTRELINE.length) + CENTRELINE.length) % CENTRELINE.length;
      const p = CENTRELINE[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  };
  if (hint >= 0) {
    const local = scan(hint - 30, hint + 30);
    if (local.dist < ROAD_WIDTH) return local;
  }
  return scan(0, CENTRELINE.length - 1);
}

// Deterministic seeded random, so the same seed always stages the same race.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
