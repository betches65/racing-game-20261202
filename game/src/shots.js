// EMBER CIRCUIT — screenshot scenes. Each one plays the real race forward
// from a fresh world for a fixed number of steps, steered by the same AI
// that drives the rivals, so the frame is what a real race looks like and
// the same seed always gives the same frame. The cover stops on lap 2 on
// the main straight, finish line in view, speed high, pack close.

import { STEP } from './config.js';
import { sampleAt } from './track.js';
import { driveAi } from './ai.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_RESULTS } from './main.js';

/**
 * Run the race forward until `stop` says the frame is right, then freeze.
 * Returns the screen to draw and a camera focus car.
 */
export function stageShot(name, race) {
  const sim = race.sim;
  if (name === 'start') {
    // Grid formed, countdown lights on red: the start that feels like a start.
    race.reset();
    race.beginCountdown();
    race.countdownLeft = 2.4;
    return { screen: SCREEN_PLAY, frozen: true };
  }
  if (name === 'drift') {
    // Hairpin entry, handbrake held: smoke, skid marks, the car sideways.
    // The hairpin is the eastern loop, nearest the (2560, 980) control point.
    race.reset();
    let hairpin = race.track.samples[0];
    let hairpinD2 = Infinity;
    for (const s of race.track.samples) {
      const d2 = (s.x - 2560) * (s.x - 2560) + (s.y - 980) * (s.y - 980);
      if (d2 < hairpinD2) {
        hairpinD2 = d2;
        hairpin = s;
      }
    }
    const car = race.cars[0];
    const entry = sampleAt(race.track, hairpin.dist - 260);
    car.x = entry.x;
    car.y = entry.y;
    car.heading = entry.heading;
    car.progress = hairpin.dist - 260;
    car.speed = 640;
    race.phase = 'race';
    for (let i = 0; i < 1.35 / STEP; i += 1) {
      sim.step(STEP, { throttle: 1, steer: 0.9, brake: false, handbrake: true }, true);
    }
    return { screen: SCREEN_PLAY, frozen: true };
  }
  if (name === 'finish') {
    // A whole race, autopilot at the wheel, frozen on the results table.
    // The player's autopilot runs at 90% pace so the field finishes close.
    race.reset();
    race.beginCountdown();
    race.countdownLeft = 0;
    race.phase = 'race';
    let guard = 0;
    while (!race.cars.every((c) => c.finished) && guard < 600000) {
      sim.step(STEP, autopilotDrive(race), true);
      guard += 1;
    }
    return { screen: SCREEN_RESULTS, frozen: true };
  }
  // Default: 'race' — the cover. Lap 2, main straight, finish line ahead.
  race.reset();
  race.beginCountdown();
  race.countdownLeft = 0;
  race.phase = 'race';
  let guard = 0;
  const lapLen = race.track.length;
  while (guard < 400000) {
    sim.step(STEP, autopilotDrive(race), true);
    const p = race.cars[0];
    const rel = ((p.progress % lapLen) + lapLen) % lapLen;
    if (p.lap === 2 && rel > 40 && rel < 160) break;
    guard += 1;
  }
  return { screen: SCREEN_PLAY, frozen: true };
}

/** The player's autopilot: same racing-line brain as the rivals, at 90% pace. */
export function autopilotDrive(race) {
  const driver = race.drivers[0];
  return driveAi(driver, STEP, race.track, race.cars[0].progress, race.raceTime, 0.9);
}
