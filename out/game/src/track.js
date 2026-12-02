// EMBER CIRCUIT — the track itself: centreline spline, sampled racing line,
// and the distance / curvature queries the cars, the lap logic and the
// minimap all share. One job: know where the road is.

import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

/** Catmull-Rom through one segment of four control points. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLES_PER_SEGMENT = 24;

/**
 * Build the sampled centreline: dense points around the loop with a
 * cumulative distance, a heading and a curvature at every sample.
 */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  let length = 0;
  const framed = [];
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    const heading = Math.atan2(dy, dx);
    framed.push({ x: a[0], y: a[1], dist: length, heading, seg });
    length += seg;
  }
  const samples = framed;
  // Curvature from the heading change over a look-ahead window: what the
  // AI and the brake hints read to know a corner is coming.
  for (let i = 0; i < samples.length; i += 1) {
    const ahead = samples[(i + 10) % samples.length];
    const behind = samples[(i - 10 + samples.length) % samples.length];
    let dh = ahead.heading - behind.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const span = (ahead.dist - behind.dist + length) % length;
    samples[i].curve = span > 0 ? dh / span : 0;
  }
  return { samples, length, width: TRACK_WIDTH };
}

/** Sample on the centreline at a distance along the lap (wraps). */
export function sampleAt(track, dist) {
  const d = ((dist % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].dist <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = track.samples[lo];
  const b = track.samples[(lo + 1) % track.samples.length];
  const span = b.dist > a.dist ? b.dist - a.dist : track.length - a.dist + b.dist;
  const t = span > 0 ? (d - a.dist) / span : 0;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: a.heading,
    curve: a.curve,
    dist: d,
  };
}

/**
 * Nearest centreline distance for a point, with the signed lateral offset
 * (positive = left of the driving direction). Brute force over the samples
 * is fine: the grid is coarse and this runs once per car per step.
 */
export function nearestOnTrack(track, x, y) {
  let best = null;
  let bestD2 = Infinity;
  for (let i = 0; i < track.samples.length; i += 1) {
    const s = track.samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = s;
    }
  }
  const nx = -Math.sin(best.heading);
  const ny = Math.cos(best.heading);
  const lateral = (x - best.x) * nx + (y - best.y) * ny;
  return { dist: best.dist, lateral, gap: Math.sqrt(bestD2) };
}

/** True when a point is on the asphalt (inside half the track width). */
export function onRoad(track, x, y) {
  return nearestOnTrack(track, x, y).gap <= track.width / 2;
}

/** World bounds of the track, for the camera clamp and the minimap. */
export function trackBounds(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  return { minX, minY, maxX, maxY };
}
