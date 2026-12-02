// EMBER CIRCUIT — track layout, car roster and tuning constants.
// One job: the numbers that define how the race plays. No logic lives here.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// World is bigger than the screen; the camera follows the player car.
export const TRACK_WIDTH = 132;
export const LAP_COUNT = 3;
export const CAR_COUNT = 6;

// Centreline control points (world units). The shape is the memory hook:
// the start/finish sits on the long, fast top straight, then a kink, a
// tight eastern hairpin, a dipping S-section, and the north-west sweeper
// back onto the straight. Corners reward braking early: the hairpin and
// the S-curves punish anyone who arrives too hot.
export const TRACK_POINTS = [
  [1330, 380], // start/finish — fast top straight
  [1830, 430], // kink
  [2280, 620], // hairpin approach
  [2560, 980], // hairpin outer (tightest corner on the lap)
  [2470, 1380], // hairpin exit
  [2050, 1520], // S-curve, first flick
  [1630, 1720], // S-curve, second flick
  [1150, 1760], // southern dip
  [700, 1700], // run back toward the straight
  [340, 1560], // west end
  [340, 980], // west straight
  [430, 620], // north-west sweeper
  [820, 420], // run onto the start/finish straight
];

// Six cars, told apart by silhouette and by how they drive. The player car
// is the crimson wedge; every rival has its own body shape, top speed,
// acceleration and cornering grip so no two feel alike.
export const CARS = [
  { name: 'Ember GT', color: '#e8352c', dark: '#8f130c', accent: '#ffb03a', top: 780, accel: 430, grip: 1.0, length: 46, width: 22, spoiler: true, shape: 'wedge' },
  { name: 'Comet', color: '#19b8c4', dark: '#0a5d66', accent: '#e8fbff', top: 825, accel: 380, grip: 0.94, length: 52, width: 20, spoiler: true, shape: 'longnose' },
  { name: 'Boulder', color: '#f2a007', dark: '#7a5200', accent: '#2b2b2b', top: 715, accel: 460, grip: 1.12, length: 44, width: 26, spoiler: false, shape: 'hatch' },
  { name: 'Wasp', color: '#a3e635', dark: '#4d7c0f', accent: '#1a1a1a', top: 755, accel: 510, grip: 0.9, length: 40, width: 20, spoiler: true, shape: 'dart' },
  { name: 'Ghost', color: '#8b7cf6', dark: '#453a8f', accent: '#ffffff', top: 795, accel: 410, grip: 1.02, length: 48, width: 22, spoiler: true, shape: 'coupe' },
  { name: 'Ox', color: '#f97316', dark: '#7c2d12', accent: '#ffe9d6', top: 700, accel: 440, grip: 1.06, length: 50, width: 26, spoiler: false, shape: 'box' },
];

// Arcade physics tuning. Speeds are world units per second; the HUD shows
// km/h at 0.32 km/h per unit so the fastest cars read ~250 km/h.
export const PHYSICS = {
  kmhPerUnit: 0.32,
  brake: 760,
  reverseTop: 220,
  steerRate: 2.55,
  offTrackDrag: 0.62,
  wallScrapeLoss: 0.55,
  driftGrip: 0.42,
  smokeSpeed: 420,
  aiRubberBand: 0.06,
};

export const STEP = 1 / 120;
