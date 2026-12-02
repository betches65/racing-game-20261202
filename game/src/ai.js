// EMBER CIRCUIT — the rival drivers. Each one chases a point ahead on the
// racing line, brakes for the corner it can see coming, and carries its own
// racing line offset and aggression so the field never drives in a train.
// A gentle rubber band keeps the pack close for a whole race: a rival far
// behind the player finds a little extra pace, one far ahead eases off.

import { PHYSICS } from './config.js';
import { sampleAt } from './track.js';

/** Per-rival personality, seeded once per race. */
export function makeDriver(car, rng, skill) {
  return {
    car,
    lineOffset: (rng() - 0.5) * 52,
    aggression: 0.86 + rng() * 0.22,
    skill,
    wobble: rng() * Math.PI * 2,
  };
}

/** Target speed for the corner ahead: slow early, carry speed through. */
export function cornerSpeed(track, dist, top) {
  let worst = 0;
  for (let d = 90; d <= 420; d += 60) {
    const s = sampleAt(track, dist + d);
    worst = Math.max(worst, Math.abs(s.curve));
  }
  if (worst < 0.00045) return top;
  if (worst < 0.0011) return top * 0.74;
  if (worst < 0.0021) return top * 0.55;
  return top * 0.38;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive one rival one step. `playerProgress` is the player's lap distance,
 * used only for the rubber band.
 */
export function driveAi(driver, dt, track, playerProgress, raceTime, pace = 1) {
  const car = driver.car;
  const look = 150 + Math.abs(car.speed) * 0.42;
  const wobble = Math.sin(raceTime * 0.7 + driver.wobble) * 10;
  const target = sampleAt(track, car.progress + look);
  const nx = -Math.sin(target.heading);
  const ny = Math.cos(target.heading);
  const tx = target.x + nx * (driver.lineOffset + wobble);
  const ty = target.y + ny * (driver.lineOffset + wobble);
  const wantHeading = Math.atan2(ty - car.y, tx - car.x);
  let steer = angleDiff(wantHeading, car.heading) * 2.4;
  steer = Math.max(-1, Math.min(1, steer));

  // Rubber band: close the gap when far behind, lift when far ahead.
  const gap = playerProgress - car.progress;
  let band = 1;
  if (gap > 500) band = 1 + PHYSICS.aiRubberBand;
  else if (gap < -600) band = 1 - PHYSICS.aiRubberBand * 0.7;

  const want = cornerSpeed(track, car.progress, car.spec.top * driver.aggression * band * pace);
  const throttle = car.speed < want ? 1 : 0;
  const brake = car.speed > want + 60;
  return { throttle, steer, brake, handbrake: false };
}
