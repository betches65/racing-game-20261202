// The circuit: a closed loop drawn through control points and smoothed with a
// Catmull-Rom spline into dense centreline samples. Everything about the road —
// where it is, which way it points, where the checkpoints and the start line sit —
// comes from these samples, so the physics, the AI and the renderer all agree.

import { ROAD_HALF, BOOST_PADS } from './config.js';

/** Control points of the loop, in field coordinates, clockwise from the top straight. */
const CONTROL = [
  { x: 430, y: 108 },
  { x: 700, y: 96 },
  { x: 980, y: 108 },
  { x: 1140, y: 210 },
  { x: 1148, y: 400 },
  { x: 1030, y: 540 },
  { x: 820, y: 612 },
  { x: 560, y: 622 },
  { x: 320, y: 580 },
  { x: 168, y: 460 },
  { x: 138, y: 280 },
  { x: 220, y: 150 },
];

/** Samples per spline segment: the loop ends up with this many centreline points. */
const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, and the tangent at every sample.
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    a.dist = total;
    a.tx = dx / len;
    a.ty = dy / len;
    total += len;
  }
  return { points, length: total };
}

/** Checkpoints: eight gates around the loop, each a centreline sample index. */
const CHECKPOINT_COUNT = 8;

export function createTrack() {
  const { points, length } = buildCentreline();
  const count = points.length;
  const checkpoints = [];
  for (let i = 0; i < CHECKPOINT_COUNT; i += 1) {
    checkpoints.push(Math.floor((i * count) / CHECKPOINT_COUNT));
  }
  const boostPads = BOOST_PADS.map((fraction) => Math.floor(fraction * count));
  return {
    points,
    count,
    length,
    checkpoints,
    boostPads,
    /** Index of the nearest centreline sample to (x, y), searching near a hint. */
    nearest(x, y, hint = 0) {
      let best = hint;
      let bestDist = Infinity;
      // Search a window around the hint first (cars move a little per step).
      const window = 60;
      for (let d = -window; d <= window; d += 1) {
        const i = (hint + d + count) % count;
        const p = points[i];
        const dist = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      // If nothing in the window is close, the car has gone far: scan the whole loop.
      if (bestDist > ROAD_HALF * ROAD_HALF * 9) {
        for (let i = 0; i < count; i += 1) {
          const p = points[i];
          const dist = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
          if (dist < bestDist) {
            bestDist = dist;
            best = i;
          }
        }
      }
      return { index: best, dist: Math.sqrt(bestDist) };
    },
    /** Is (x, y) on the road? Returns the distance from the centreline. */
    roadDistance(x, y, hint = 0) {
      return this.nearest(x, y, hint).dist;
    },
    /** The centreline sample `ahead` samples past `index`. */
    ahead(index, aheadBy) {
      return points[(index + aheadBy + count) % count];
    },
    /** Progress along the loop in pixels (0..length) for a sample index. */
    progressOf(index) {
      return points[index].dist;
    },
  };
}
