// The race itself: four cars on the loop, laps counted by checkpoints, the clock,
// the positions and the particles. The world does not know about keys or pixels —
// it steps in fixed 1/60 s slices and the renderer paints whatever it holds.

import { CAR, LAPS, RIVALS, STEP } from './config.js';
import { createCar, stepCar } from './physics.js';
import { createRival, rivalDrive } from './ai.js';
import { range } from './random.js';

export const EVENT_CHECKPOINT = 1;
export const EVENT_LAP = 2;
export const EVENT_FINISH = 4;
export const EVENT_BOOST = 8;

/** Where each car starts: staggered on the grid behind the line. */
function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const index = (track.count - 14 - row * 12 + track.count) % track.count;
  const p = track.points[index];
  const nx = -p.ty * side * 26;
  const ny = p.tx * side * 26;
  return { x: p.x + nx, y: p.y + ny, angle: Math.atan2(p.ty, p.tx) };
}

export function createWorld(track, random) {
  const state = {
    time: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    bestLap: 0,
    lapStart: 0,
    cars: [],
    drivers: [],
    /** Progress in pixels along the loop, per car (race distance from the line). */
    progress: [0, 0, 0, 0],
    /** Distance actually travelled, per car (unwrapped, so the line never resets it). */
    travelled: [0, 0, 0, 0],
    lastSample: [0, 0, 0, 0],
    /** Distance from each car's grid slot to the start line, in pixels. */
    startGap: [0, 0, 0, 0],
    nextCheckpoint: [1, 1, 1, 1],
    lapsDone: [0, 0, 0, 0],
    particles: [],
    boostFlash: 0,
  };

  function reset() {
    state.time = 0;
    state.lap = 1;
    state.finished = false;
    state.finishTime = 0;
    state.bestLap = 0;
    state.lapStart = 0;
    state.particles = [];
    state.boostFlash = 0;
    state.cars = [];
    state.drivers = [];
    // The player starts at the back of the grid; rivals ahead.
    const slots = [3, 0, 1, 2];
    const names = ['YOU', ...RIVALS.map((r) => r.name)];
    const colors = ['#fb923c', ...RIVALS.map((r) => r.color)];
    for (let i = 0; i < 4; i += 1) {
      const slot = gridSlot(track, slots[i]);
      state.cars.push(createCar(slot.x, slot.y, slot.angle));
      state.cars[i].sample = (track.count - 14 - Math.floor(slots[i] / 2) * 12 + track.count) % track.count;
    }
    for (let i = 0; i < RIVALS.length; i += 1) {
      state.drivers.push(createRival(RIVALS[i], random, [-18, 0, 18][i]));
    }
    state.progress = [0, 0, 0, 0];
    state.travelled = [0, 0, 0, 0];
    state.lastSample = state.cars.map((car) => car.sample);
    state.startGap = state.cars.map((car) => track.length - track.progressOf(car.sample));
    state.progress = state.cars.map((car) => -(track.length - track.progressOf(car.sample)));
    state.nextCheckpoint = [1, 1, 1, 1];
    state.lapsDone = [0, 0, 0, 0];
    return state;
  }

  function emitParticles(car, drifting) {
    // Exhaust embers, always; smoke when drifting; a burst on boost.
    const r = random;
    const backX = car.x - Math.cos(car.angle) * 20;
    const backY = car.y - Math.sin(car.angle) * 20;
    if (Math.abs(car.speed) > 60 && state.particles.length < 420) {
      state.particles.push({
        x: backX + range(r, -3, 3),
        y: backY + range(r, -3, 3),
        vx: -Math.cos(car.angle) * 60 + range(r, -25, 25),
        vy: -Math.sin(car.angle) * 60 + range(r, -25, 25),
        life: range(r, 0.25, 0.5),
        max: 0.5,
        size: range(r, 1.5, 3),
        kind: 'ember',
      });
    }
    if (drifting && state.particles.length < 420) {
      for (let i = 0; i < 2; i += 1) {
        state.particles.push({
          x: car.x - Math.cos(car.angle) * 12 + range(r, -8, 8),
          y: car.y - Math.sin(car.angle) * 12 + range(r, -8, 8),
          vx: range(r, -30, 30),
          vy: range(r, -30, 30),
          life: range(r, 0.5, 0.9),
          max: 0.9,
          size: range(r, 6, 12),
          kind: 'smoke',
        });
      }
    }
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') p.size += 14 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    if (state.boostFlash > 0) state.boostFlash -= dt;
  }

  /**
   * One fixed step. `drive` is the player's input; rivals drive themselves.
   * Returns a bitmask of events (checkpoint, lap, finish, boost) for sounds.
   */
  function step(drive, dt = STEP) {
    if (state.finished) {
      stepParticles(dt);
      return 0;
    }
    state.time += dt;
    let events = 0;

    // Player.
    const player = state.cars[0];
    const hadBoost = player.boost > 0;
    stepCar(player, drive, track, dt);
    if (player.boost > 0 && !hadBoost) {
      events |= EVENT_BOOST;
      state.boostFlash = 0.25;
    }
    emitParticles(player, player.drifting);

    // Rivals.
    for (let i = 0; i < state.drivers.length; i += 1) {
      const car = state.cars[i + 1];
      const d = rivalDrive(state.drivers[i], car, track, state.progress[i + 1], Math.max(...state.progress), state.time);
      stepCar(car, d, track, dt);
      emitParticles(car, car.drifting);
    }

    // Checkpoints and laps, for every car.
    for (let c = 0; c < 4; c += 1) {
      const car = state.cars[c];
      const cp = track.checkpoints[state.nextCheckpoint[c]];
      const diff = Math.abs(car.sample - cp);
      const wrapped = Math.min(diff, track.count - diff);
      if (wrapped <= 6) {
        state.nextCheckpoint[c] = (state.nextCheckpoint[c] + 1) % track.checkpoints.length;
        if (c === 0) events |= EVENT_CHECKPOINT;
        if (state.nextCheckpoint[c] === 1) {
          // Back at the first gate: a lap is done.
          state.lapsDone[c] += 1;
          if (c === 0) {
            const lapTime = state.time - state.lapStart;
            if (state.bestLap === 0 || lapTime < state.bestLap) state.bestLap = lapTime;
            state.lapStart = state.time;
            state.lap = state.lapsDone[0] + 1;
            events |= EVENT_LAP;
            if (state.lapsDone[0] >= LAPS) {
              state.finished = true;
              state.finishTime = state.time;
              events |= EVENT_FINISH;
            }
          }
        }
      }
      // Race distance: distance travelled since the grid, minus the slot's gap
      // to the line — so the stagger counts, and crossing the line never drops
      // a car to the back of the order.
      let delta = car.sample - state.lastSample[c];
      if (delta > track.count / 2) delta -= track.count;
      if (delta < -track.count / 2) delta += track.count;
      state.travelled[c] += delta * (track.length / track.count);
      state.lastSample[c] = car.sample;
      state.progress[c] = state.travelled[c] - state.startGap[c];
    }

    stepParticles(dt);
    return events;
  }

  /** 1st–4th by progress; returns the player's position. */
  function playerPosition() {
    const order = [0, 1, 2, 3].sort((a, b) => state.progress[b] - state.progress[a]);
    return order.indexOf(0) + 1;
  }

  function names() {
    return ['YOU', ...RIVALS.map((r) => r.name)];
  }

  reset();
  return { state, reset, step, playerPosition, names };
}
