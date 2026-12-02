// The screenshot scenes behind ?shot=cover|race|drift|finish. Each one plays the
// real rules forward from a fresh race for a fixed number of steps, steered by the
// same autopilot the rivals use, so the frame is what a real race looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { createRival, rivalDrive } from './ai.js';
import { SCREEN_COUNT, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steps the cover scene runs: five seconds in, mid lap 1, pack still together. */
const COVER_STEPS = 60 * 5;
/** Steps the race scene runs: twelve seconds in, into lap 2. */
const RACE_STEPS = 60 * 12;
/** Steps the finish scene may run: three full laps at most. */
const FINISH_LIMIT = 60 * 240;

/** Steer the player's car like a rival: chase the centreline ahead. */
function autopilot(world, track, time) {
  const car = world.state.cars[0];
  const driver = { name: 'YOU', color: '#fb923c', speedFactor: 1.0, wobble: 0.02, phase: 0, lineOffset: 0 };
  return rivalDrive(driver, car, track, world.state.progress[0], Math.max(...world.state.progress), time);
}

/** Run the world forward `steps` steps with the autopilot driving the player. */
function runSteps(world, track, steps) {
  for (let i = 0; i < steps; i += 1) {
    const drive = autopilot(world, track, world.state.time);
    world.step(drive, STEP);
    if (world.state.finished) break;
  }
}

/**
 * Set `world` to the named scene and return what to draw: the screen, the camera
 * and the best time to show. Any other name is the cover.
 */
export function stageShot(name, world, track) {
  world.reset();
  if (name === 'race') {
    runSteps(world, track, RACE_STEPS);
    return { screen: SCREEN_PLAY, camera: 'follow', best: 0 };
  }
  if (name === 'drift') {
    // Find a sharp corner: the sample whose heading changes most over the next stretch.
    let corner = 0;
    let most = 0;
    for (let i = 0; i < track.count; i += 1) {
      const a = track.points[i];
      const b = track.points[(i + 30) % track.count];
      const turn = Math.abs(((Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (turn > most) {
        most = turn;
        corner = i;
      }
    }
    // Drive to just before the corner, then drift through it — steering with the
    // autopilot so the slide stays on the road, smoke and all.
    const target = (corner * 1.0) / track.count;
    const stepsToCorner = Math.round((target * track.length) / 8);
    runSteps(world, track, Math.min(stepsToCorner, 60 * 40));
    for (let i = 0; i < 30; i += 1) {
      const drive = autopilot(world, track, world.state.time);
      world.step({ throttle: 1, steer: drive.steer, drift: true }, STEP);
    }
    return { screen: SCREEN_PLAY, camera: 'follow', best: 0 };
  }
  if (name === 'finish') {
    runSteps(world, track, FINISH_LIMIT);
    return { screen: SCREEN_OVER, camera: 'follow', best: world.state.bestLap };
  }
  // Cover: the title screen over a race already under way, whole loop in view.
  runSteps(world, track, COVER_STEPS);
  return { screen: SCREEN_TITLE, camera: 'overview', best: 0 };
}
