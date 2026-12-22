// track.js — the Ember Coast circuit: centreline geometry, grid, pickups, scenery.
// Everything here is pure data and geometry; drawing lives in render.js.

export const TRACK_WIDTH = 196;
export const SAMPLE_COUNT = 720;

// Control points of the closed loop, clockwise from the start straight.
// A fast bottom straight, a climbing right-hander, a tight northern hairpin,
// an S-bend across the top and a sweeping left back onto the straight.
const CONTROL_POINTS = [
  [-760, 430], [-360, 455], [60, 450], [470, 425], [760, 330],
  [905, 120], [880, -130], [680, -300], [430, -430], [170, -360],
  [-60, -500], [-340, -470], [-610, -350], [-830, -140], [-860, 140],
  [-830, 330],
];

// A dirt shortcut chord across the infield: it cuts the northern hairpin
// complex, is slower than asphalt, and pays off only with a boost in hand.
export const SHORTCUT_POINTS = [
  [655, -285], [420, -215], [150, -205], [-120, -250], [-330, -345], [-545, -360],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
      + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
      + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
      + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
      + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const n = CONTROL_POINTS.length;
  const perSegment = Math.floor(SAMPLE_COUNT / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      points.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  // Tangents, normals and cumulative length for every sample.
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const mag = Math.hypot(dx, dy) || 1;
    points[i].tx = dx / mag;
    points[i].ty = dy / mag;
    points[i].nx = -dy / mag;
    points[i].ny = dx / mag;
    const step = Math.hypot(points[i].x - prev.x, points[i].y - prev.y);
    length += step;
    points[i].distance = length;
  }
  return { points, length };
}

export const CENTRELINE = buildCentreline();
export const SAMPLES = CENTRELINE.points;
export const TRACK_LENGTH = CENTRELINE.length;

/** Sample at a fractional progress index, wrapped around the loop. */
export function sampleAt(progress) {
  const n = SAMPLES.length;
  const wrapped = ((Math.round(progress) % n) + n) % n;
  return SAMPLES[wrapped];
}

/** World position at a progress index with a lateral offset from centre. */
export function pointAt(progress, lateral = 0) {
  const s = sampleAt(progress);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, heading: Math.atan2(s.ty, s.tx) };
}

/**
 * Nearest centreline sample to a world point. A global scan of 720 samples
 * per kart is cheap and lets the dirt shortcut rejoin the loop ahead of
 * where it left, which a local window search would miss.
 */
export function nearestSample(x, y) {
  let best = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < SAMPLES.length; i++) {
    const dx = SAMPLES[i].x - x;
    const dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDistSq) {
      bestDistSq = d;
      best = i;
    }
  }
  const s = SAMPLES[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, distance: Math.sqrt(bestDistSq), lateral };
}

/** Shortest signed distance in samples from one progress index to another. */
export function progressDelta(fromIndex, toIndex) {
  const n = SAMPLES.length;
  let delta = (toIndex - fromIndex) % n;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  return delta;
}

/** Distance from a point to the dirt shortcut polyline. */
export function distanceToShortcut(x, y) {
  let best = Infinity;
  for (let i = 0; i < SHORTCUT_POINTS.length - 1; i++) {
    const [ax, ay] = SHORTCUT_POINTS[i];
    const [bx, by] = SHORTCUT_POINTS[i + 1];
    const abx = bx - ax;
    const aby = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / (abx * abx + aby * aby)));
    const dx = x - (ax + abx * t);
    const dy = y - (ay + aby * t);
    best = Math.min(best, Math.hypot(dx, dy));
  }
  return best;
}

/** Surface under a point: 'asphalt', 'dirt' (shortcut) or 'rough' (off track). */
export function surfaceAt(x, y) {
  const near = nearestSample(x, y);
  if (near.distance <= TRACK_WIDTH / 2) return 'asphalt';
  if (distanceToShortcut(x, y) <= 62) return 'dirt';
  return 'rough';
}

// Start/finish sits on the bottom straight, a little east of the last bend.
export const START_PROGRESS = 46;

/** Grid slots behind the start line: two columns, staggered rows. */
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const progress = START_PROGRESS - 14 - row * 17;
  const lateral = column === 0 ? -46 : 46;
  return pointAt(progress, lateral);
}

// Item crates: rows of three across the track at five places on the lap.
export const CRATE_ROWS = [120, 265, 405, 545, 665];
export function cratePositions() {
  const crates = [];
  for (const progress of CRATE_ROWS) {
    for (const lateral of [-58, 0, 58]) {
      const p = pointAt(progress, lateral);
      crates.push({ x: p.x, y: p.y, progress, active: true, respawnTimer: 0, bobSeed: crates.length * 1.37 });
    }
  }
  return crates;
}

// Boost pads on the racing line at the exit of three corners.
export const BOOST_PADS = [205, 470, 620].map((progress) => {
  const p = pointAt(progress, 0);
  return { x: p.x, y: p.y, heading: p.heading, progress };
});

// Deterministic scenery (pines, rocks, tents, flags) kept clear of the road.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function sceneryPositions() {
  const random = seededRandom(20261222);
  const items = [];
  let guard = 0;
  while (items.length < 150 && guard < 4000) {
    guard++;
    const x = -1150 + random() * 2300;
    const y = -760 + random() * 1500;
    if (nearestSample(x, y).distance < TRACK_WIDTH / 2 + 64) continue;
    if (distanceToShortcut(x, y) < 96) continue;
    const roll = random();
    const kind = roll < 0.58 ? 'pine' : roll < 0.78 ? 'rock' : roll < 0.9 ? 'tent' : 'flag';
    items.push({ x, y, kind, scale: 0.75 + random() * 0.8, tint: random() });
  }
  return items;
}
