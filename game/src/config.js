// EMBER CIRCUIT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is this many laps. */
export const LAPS = 4;

/** The road's half width, in pixels. */
export const ROAD_HALF = 58;

/** Start line sits this far along the centreline (in samples) from sample 0. */
export const START_SAMPLE = 0;

export const CAR = {
  length: 34,
  width: 18,
  /** Forward acceleration, px/s^2. */
  accel: 400,
  /** Braking, px/s^2. */
  brake: 640,
  /** Reverse top speed, px/s. */
  reverseMax: 170,
  /** Top speed on road, px/s. */
  topSpeed: 470,
  /** Top speed off the road, px/s. */
  offRoadTop: 200,
  /** Steering rate at full lock, radians per second, scaled by speed. */
  steerRate: 2.9,
  /** Grip: how fast velocity aligns to heading (per second). 1 is full grip. */
  gripRoad: 7.5,
  gripOffRoad: 3.2,
  gripDrift: 2.1,
  /** Drift adds this much extra turn. */
  driftTurn: 1.35,
  /** Seconds of boost from a boost pad. */
  boostTime: 1.1,
  boostAccel: 620,
};

/** Boost pads sit at these centreline fractions (0..1), each a short strip. */
export const BOOST_PADS = [0.22, 0.58, 0.86];

/** Opponents: name, colour, top-speed factor, skill (steering noise). */
export const RIVALS = [
  { name: 'VEX', color: '#38bdf8', speed: 0.985, wobble: 0.05 },
  { name: 'NOVA', color: '#a78bfa', speed: 0.965, wobble: 0.09 },
  { name: 'ASH', color: '#facc15', speed: 0.945, wobble: 0.13 },
];

export const PLAYER_COLOR = '#fb923c';
export const PLAYER_NAME = 'YOU';

export const COLORS = {
  grass: '#141a12',
  grassDark: '#10150e',
  road: '#26262b',
  roadEdge: '#f97316',
  roadLine: '#e8e4d8',
  kerbA: '#ef4444',
  kerbB: '#f8fafc',
  startLine: '#f8fafc',
  ember: '#fb923c',
  spark: '#fde68a',
  smoke: '#9ca3af',
  hudBg: 'rgba(10, 10, 14, 0.72)',
  hudText: '#f8fafc',
  hudDim: '#a1a1aa',
  hudAccent: '#fb923c',
  title: '#fff7ed',
};

export const BEST_KEY = 'ember-circuit-best-ms';
