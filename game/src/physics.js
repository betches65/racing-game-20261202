// EMBER CIRCUIT — car physics: one update shared by the player and the AI.
// Arcade, not simulation: speed builds with the throttle, steering bites
// harder the slower you go, the handbrake breaks the rear loose, and the
// grass and the walls punish you. Returns the events the race cares about
// (drift smoke, wall scrape, off-road) so the renderer and audio can react.

import { PHYSICS } from './config.js';
import { nearestOnTrack, sampleAt } from './track.js';

/** A fresh car state, placed on the grid behind the start line. */
export function makeCar(spec, index, track) {
  const start = sampleAt(track, -46 - index * 52);
  const row = index % 2 === 0 ? -34 : 34;
  const nx = -Math.sin(start.heading);
  const ny = Math.cos(start.heading);
  return {
    spec,
    index,
    x: start.x + nx * row,
    y: start.y + ny * row,
    heading: start.heading,
    speed: 0,
    lateralVel: 0,
    progress: -46 - index * 52,
    lap: 1,
    finished: false,
    finishTime: null,
    lapTimes: [],
    lapStart: 0,
    lastLapAt: 0,
    offRoad: false,
    drifting: false,
    scraping: false,
    smoke: 0,
    steerVis: 0,
  };
}

/**
 * Advance one car one step.
 * `drive` is { throttle: -1..1, steer: -1..1, brake: bool, handbrake: bool }.
 * `events` collects { smoke, scrape } flags for this step.
 */
export function stepCar(car, drive, dt, track, events) {
  const spec = car.spec;
  const onRoadNow = nearestOnTrack(track, car.x, car.y);
  car.offRoad = onRoadNow.gap > track.width / 2 + 6;

  // Longitudinal: throttle, brake, reverse, drag, grass drag.
  let accel = 0;
  if (drive.throttle > 0) accel = spec.accel * drive.throttle;
  if (drive.brake) {
    accel = car.speed > 30 ? -PHYSICS.brake : -spec.accel * 0.7;
  }
  if (drive.throttle < 0 && car.speed <= 30) accel = -spec.accel * 0.55 * -drive.throttle;
  car.speed += accel * dt;
  const drag = car.offRoad ? PHYSICS.offTrackDrag : 0.12;
  car.speed -= car.speed * drag * dt;
  if (car.offRoad) car.speed -= car.speed * 0.55 * dt;
  const top = car.topBoost ?? spec.top;
  if (car.speed > top) car.speed = top;
  if (car.speed < -PHYSICS.reverseTop) car.speed = -PHYSICS.reverseTop;

  // Steering: bites with speed but washes out at the very top, and the
  // handbrake loosens the rear so the car rotates instead of gripping.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 320);
  const steerAuthority = PHYSICS.steerRate * (0.35 + 0.65 * (1 - speedFactor * 0.55));
  const handbrake = drive.handbrake && Math.abs(car.speed) > 120;
  const grip = handbrake ? PHYSICS.driftGrip : spec.grip;
  car.heading += drive.steer * steerAuthority * grip * dt * Math.sign(car.speed || 1);
  car.steerVis += (drive.steer - car.steerVis) * Math.min(1, dt * 10);

  // Lateral slide: a handbrake turn keeps sliding after the wheel
  // straightens, which is what leaves the skid marks and the smoke.
  const slideTarget = handbrake ? drive.steer * Math.abs(car.speed) * 0.45 : 0;
  car.lateralVel += (slideTarget - car.lateralVel) * Math.min(1, dt * (handbrake ? 6 : 9));
  car.drifting = handbrake || Math.abs(car.lateralVel) > 90;
  if (car.drifting && Math.abs(car.speed) > PHYSICS.smokeSpeed * 0.6) {
    events.smoke += 1;
    car.smoke = Math.min(1, car.smoke + dt * 4);
  } else {
    car.smoke = Math.max(0, car.smoke - dt * 2);
  }

  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const px = -fy;
  const py = fx;
  car.x += (fx * car.speed + px * car.lateralVel) * dt;
  car.y += (fy * car.speed + py * car.lateralVel) * dt;

  // Walls: the track edge is a soft wall — scrape along it, lose speed,
  // throw sparks. No hard stop, so a brush never ends the race.
  const after = nearestOnTrack(track, car.x, car.y);
  const limit = track.width / 2 - 4;
  if (after.gap > limit) {
    const push = after.gap - limit;
    const dx = car.x - sampleAt(track, after.dist).x;
    const dy = car.y - sampleAt(track, after.dist).y;
    const len = Math.hypot(dx, dy) || 1;
    car.x -= (dx / len) * push;
    car.y -= (dy / len) * push;
    if (Math.abs(car.speed) > 140) {
      car.speed *= 1 - PHYSICS.wallScrapeLoss * dt * 8;
      car.scraping = true;
      events.scrape += 1;
    }
  } else {
    car.scraping = false;
  }

  // Progress along the lap, kept continuous across the start line.
  let delta = after.dist - ((car.progress % track.length) + track.length) % track.length;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.progress += delta;
  return after;
}

/** Simple circle push between two cars so the field can lean on each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = (a.spec.length + b.spec.length) / 2 - 6;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const ux = dx / d;
    const uy = dy / d;
    a.x -= ux * push;
    a.y -= uy * push;
    b.x += ux * push;
    b.y += uy * push;
    a.speed *= 0.985;
    b.speed *= 0.985;
  }
}
