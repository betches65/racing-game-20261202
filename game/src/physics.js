// Car physics: arcade handling with a real drift. A car has a heading and a
// velocity; grip pulls the velocity toward the heading every step, so a car that
// turns hard keeps sliding sideways for a moment — hold drift and the slide lasts,
// with smoke and sparks to show it. Off the road the grip drops and the top speed
// falls, so cutting a corner costs more than it saves.

import { CAR, ROAD_HALF } from './config.js';

/** A fresh car at the start line, facing along the track. */
export function createCar(x, y, angle) {
  return {
    x,
    y,
    angle,
    /** Forward speed along the heading, px/s. */
    speed: 0,
    /** Sideways velocity, px/s, for the drift slide. */
    slip: 0,
    /** Is the driver holding drift right now. */
    drifting: false,
    /** Seconds of boost left. */
    boost: 0,
    /** Nearest centreline sample, a hint for the next lookup. */
    sample: 0,
    /** Distance from the centreline. */
    roadDist: 0,
    /** On the road this step. */
    onRoad: true,
    /** Exhaust / drift particles this car emitted this step. */
    sparks: [],
  };
}

/**
 * Advance one car by `dt` seconds. `drive` is { throttle: -1..1, steer: -1..1,
 * drift: boolean }. `track` is the circuit. Returns nothing; the car is mutated.
 */
export function stepCar(car, drive, track, dt) {
  const near = track.nearest(car.x, car.y, car.sample);
  car.sample = near.index;
  car.roadDist = near.dist;
  car.onRoad = near.dist <= ROAD_HALF;

  const top = car.onRoad ? CAR.topSpeed : CAR.offRoadTop;
  const boost = car.boost > 0;
  if (car.boost > 0) car.boost -= dt;

  // Throttle: forward, brake, or reverse when already slow and pulling back.
  if (drive.throttle > 0) {
    const accel = boost ? CAR.boostAccel : CAR.accel;
    car.speed += accel * drive.throttle * dt;
  } else if (drive.throttle < 0) {
    if (car.speed > 30) car.speed += CAR.brake * drive.throttle * dt;
    else car.speed += CAR.accel * 0.6 * drive.throttle * dt;
  }
  // Drag and rolling resistance, stronger off the road.
  const drag = car.onRoad ? 0.35 : 1.1;
  car.speed -= car.speed * drag * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 900 * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (Math.abs(car.speed) < 4 && drive.throttle === 0) car.speed = 0;

  // Steering: less bite standing still, most bite at mid speed, steadier at full speed.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const highSpeedCalm = 1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(car.speed) - 380) / 200));
  car.drifting = drive.drift && Math.abs(car.speed) > 120;
  const turn = CAR.steerRate * speedFactor * highSpeedCalm * (car.drifting ? CAR.driftTurn : 1);
  car.angle += drive.steer * turn * dt * Math.sign(car.speed || 1);

  // Grip: velocity eases toward the heading; drift loosens it so the tail steps out.
  const grip = car.drifting ? CAR.gripDrift : car.onRoad ? CAR.gripRoad : CAR.gripOffRoad;
  const headingX = Math.cos(car.angle);
  const headingY = Math.sin(car.angle);
  const velX = headingX * car.speed + -headingY * car.slip;
  const velY = headingY * car.speed + headingX * car.slip;
  const align = 1 - Math.exp(-grip * dt);
  const forwardSpeed = velX * headingX + velY * headingY;
  const sideSpeed = -velX * headingY + velY * headingX;
  const newSide = sideSpeed * (1 - align);
  car.speed = forwardSpeed;
  car.slip = newSide;
  car.x += (headingX * car.speed + -headingY * car.slip) * dt;
  car.y += (headingY * car.speed + headingX * car.slip) * dt;

  // The edge is soft: past the kerb the road pushes the car back toward the line.
  const after = track.nearest(car.x, car.y, car.sample);
  if (after.dist > ROAD_HALF + 26) {
    const p = track.points[after.index];
    const push = (after.dist - ROAD_HALF - 26) * 0.12;
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    car.x -= (dx / len) * push;
    car.y -= (dy / len) * push;
    car.speed *= 0.995;
  }

  // Boost pads: crossing one lights the boost.
  for (const pad of track.boostPads) {
    const diff = Math.abs(after.index - pad);
    const wrapped = Math.min(diff, track.count - diff);
    if (wrapped <= 2 && car.onRoad && car.boost <= 0) {
      car.boost = CAR.boostTime;
      break;
    }
  }
}
