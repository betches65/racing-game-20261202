// EMBER CIRCUIT — the race itself: state machine, fixed-step loop, lap and
// position tracking, camera, skid marks and particles. One job: run the
// race and hand the renderer a state to draw.

import { VIEW_W, VIEW_H, LAP_COUNT, CARS, STEP, PHYSICS } from './config.js';
import { buildTrack, sampleAt, trackBounds } from './track.js';
import { makeCar, stepCar, separateCars } from './physics.js';
import { makeDriver, driveAi } from './ai.js';
import { makeAudio } from './audio.js';
import { makeInput, readDrive } from './input.js';
import { drawWorld, drawCars, drawHud, drawTitle, drawResults } from './render.js';
import { stageShot } from './shots.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_RESULTS = 'results';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resize() {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
}
resize();

const input = makeInput(canvas);
const audio = makeAudio();
input.onFirstGesture = () => audio.ensure();
input.attach();

/** Build a fresh race: new track, new cars on the grid, new drivers. */
function makeRace(seed) {
  const track = buildTrack();
  const rng = makeRng(seed);
  const cars = CARS.map((spec, i) => makeCar(spec, i, track));
  const drivers = cars.map((car, i) => makeDriver(car, rng, 0.9 + rng() * 0.15));
  const race = {
    track,
    cars,
    drivers,
    player: cars[0],
    phase: 'title',
    raceTime: 0,
    countdownLeft: 0,
    lastBeep: 4,
    message: '',
    messageTimer: 0,
    bestLap: null,
    position: 1,
    over: false,
    overAt: 0,
    frozen: false,
    blink: true,
    cam: { x: cars[0].x - VIEW_W / 2, y: cars[0].y - VIEW_H / 2 },
    skidMarks: [],
    particles: [],
    seed,
    reset() {
      const fresh = makeRace(seed);
      Object.keys(fresh).forEach((k) => {
        if (typeof fresh[k] !== 'function') race[k] = fresh[k];
      });
    },
    beginCountdown() {
      race.phase = 'countdown';
      race.countdownLeft = 3.2;
      race.lastBeep = 4;
    },
  };
  return race;
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');
const race = makeRace(seed);

/** The simulation: one fixed step of the race. */
const sim = {
  step(dt, playerDrive, auto) {
    if (race.phase === 'countdown') {
      race.countdownLeft -= dt;
      const n = Math.ceil(race.countdownLeft);
      if (n < race.lastBeep && n > 0) {
        race.lastBeep = n;
        audio.countdown(3 - n + 1);
      }
      if (race.countdownLeft <= 0) {
        race.phase = 'race';
        race.message = 'GO!';
        race.messageTimer = 0.9;
        audio.countdown(0);
      }
      return;
    }
    if (race.phase !== 'race') return;
    race.raceTime += dt;
    const events = { smoke: 0, scrape: 0 };
    // Player.
    stepCar(race.player, playerDrive, dt, race.track, events);
    // Rivals.
    for (let i = 1; i < race.cars.length; i += 1) {
      const driver = race.drivers[i];
      stepCar(race.cars[i], driveAi(driver, dt, race.track, race.player.progress, race.raceTime), dt, race.track, events);
    }
    // The field can lean on each other.
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) {
        separateCars(race.cars[i], race.cars[j]);
      }
    }
    updateLapsAndPositions();
    updateEffects(dt, events);
    updateAudio(playerDrive);
    if (race.messageTimer > 0) {
      race.messageTimer -= dt;
      if (race.messageTimer <= 0) race.message = '';
    }
    // Finish: the player crossing the line ends the race shortly after.
    if (race.player.finished && !race.over) {
      race.over = true;
      race.overAt = race.raceTime;
      race.message = 'FINISH!';
      race.messageTimer = 1.4;
      audio.fanfare();
    }
    if (race.over && race.raceTime - race.overAt > 1.6) {
      // Let the rest of the field cross the line so the results table is
      // full; fall back to the table 8s after the player finishes.
      const allDone = race.cars.every((c) => c.finished);
      if (allDone || race.raceTime - race.overAt > 8) race.phase = 'results';
    }
  },
};
race.sim = sim;

/** Lap counting, lap times, best lap and live positions. */
function updateLapsAndPositions() {
  const { track } = race;
  for (const car of race.cars) {
    const lap = Math.floor(car.progress / track.length) + 1;
    if (lap > car.lap && !car.finished) {
      const lapTime = race.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.index === 0) {
        if (race.bestLap == null || lapTime < race.bestLap) race.bestLap = lapTime;
        race.message = lap === LAP_COUNT ? 'FINAL LAP' : `LAP ${lap}`;
        race.messageTimer = 1.6;
      }
      car.lap = lap;
      car.lapStart = race.raceTime;
      if (lap > LAP_COUNT) {
        car.finished = true;
        car.finishTime = race.raceTime;
      }
    }
  }
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  race.position = ranked.indexOf(race.player) + 1;
}

/** Skid marks, tyre smoke and wall sparks from this step's events. */
function updateEffects(dt, events) {
  for (const car of race.cars) {
    if (car.drifting && Math.abs(car.speed) > 200) {
      const bx = car.x - Math.cos(car.heading) * car.spec.length * 0.4;
      const by = car.y - Math.sin(car.heading) * car.spec.length * 0.4;
      const px = -Math.sin(car.heading);
      const py = Math.cos(car.heading);
      for (const side of [-1, 1]) {
        race.skidMarks.push({
          x1: bx + px * side * car.spec.width * 0.4,
          y1: by + py * side * car.spec.width * 0.4,
          x2: bx + px * side * car.spec.width * 0.4 - Math.cos(car.heading) * car.speed * dt,
          y2: by + py * side * car.spec.width * 0.4 - Math.sin(car.heading) * car.speed * dt,
          a: 0.55,
        });
      }
      if (race.skidMarks.length > 900) race.skidMarks.splice(0, race.skidMarks.length - 900);
    }
    if (car.smoke > 0.3 && Math.abs(car.speed) > PHYSICS.smokeSpeed * 0.6) {
      race.particles.push({
        kind: 'smoke',
        x: car.x - Math.cos(car.heading) * car.spec.length * 0.5 + (Math.random() - 0.5) * 14,
        y: car.y - Math.sin(car.heading) * car.spec.length * 0.5 + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        r: 7 + Math.random() * 8,
        a: 0.8,
        life: 0.9,
      });
    }
    if (car.scraping) {
      for (let i = 0; i < 3; i += 1) {
        race.particles.push({
          kind: 'spark',
          x: car.x + (Math.random() - 0.5) * car.spec.length,
          y: car.y + (Math.random() - 0.5) * car.spec.width,
          vx: (Math.random() - 0.5) * 320,
          vy: (Math.random() - 0.5) * 320,
          r: 2,
          a: 1,
          life: 0.35,
        });
      }
    }
  }
  for (const m of race.skidMarks) m.a -= dt * 0.09;
  race.skidMarks = race.skidMarks.filter((m) => m.a > 0.04);
  for (const p of race.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.a = Math.max(0, p.life / 0.9);
    if (p.kind === 'smoke') p.r += dt * 26;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

function updateAudio(playerDrive) {
  const speed01 = Math.min(1, Math.abs(race.player.speed) / race.player.spec.top);
  audio.engine(speed01, playerDrive.throttle > 0 ? 1 : 0);
  audio.skid(race.player.drifting ? Math.min(1, Math.abs(race.player.speed) / 700) : 0);
}

/** Camera follows the player with a look-ahead down the road. */
function updateCamera(factor = 0.12) {
  const p = race.player;
  const look = 230;
  const tx = p.x + Math.cos(p.heading) * look - VIEW_W / 2;
  const ty = p.y + Math.sin(p.heading) * look - VIEW_H / 2;
  race.cam.x += (tx - race.cam.x) * factor;
  race.cam.y += (ty - race.cam.y) * factor;
  const b = trackBounds(race.track);
  race.cam.x = Math.max(b.minX - 320, Math.min(b.maxX + 320 - VIEW_W, race.cam.x));
  race.cam.y = Math.max(b.minY - 320, Math.min(b.maxY + 320 - VIEW_H, race.cam.y));
}

function render(screen) {
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  updateCamera();
  ctx.translate(-Math.round(race.cam.x), -Math.round(race.cam.y));
  drawWorld(ctx, race.track, race.cam, race.skidMarks, race.particles);
  drawCars(ctx, race.cars);
  ctx.restore();
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, race);
  } else if (screen === SCREEN_RESULTS) {
    drawResults(ctx, race);
  } else {
    const countdown = race.phase === 'countdown' ? Math.ceil(race.countdownLeft) : null;
    drawHud(ctx, {
      player: race.player,
      cars: race.cars,
      track: race.track,
      position: race.position,
      raceTime: race.raceTime,
      bestLap: race.bestLap,
      // The pause overlay shows its own PAUSED label; keep the HUD clear.
      message: race.phase === 'paused' ? '' : race.message,
      countdown,
    });
    if (race.phase === 'paused') {
      ctx.fillStyle = 'rgba(6,8,12,0.45)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 + 18);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#c8ccd2';
      ctx.fillText('Press P to resume — R restarts the race', VIEW_W / 2, VIEW_H / 2 + 56);
    } else if (race.phase === 'race') {
      // Quiet controls hint along the bottom edge, clear of the road.
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText('Space handbrake  ·  P pause  ·  R restart  ·  M mute', VIEW_W / 2, VIEW_H - 12);
    }
  }
  if (statusEl) {
    const extra = shotName
      ? ` | player ${Math.round(race.player.x)},${Math.round(race.player.y)} cam ${Math.round(race.cam.x)},${Math.round(race.cam.y)}`
      : '';
    statusEl.textContent = `Ember Circuit — lap ${Math.min(race.player.lap, LAP_COUNT)} of ${LAP_COUNT}, ${race.position} of ${race.cars.length}, ${Math.round(Math.abs(race.player.speed) * 0.32)} km/h${extra}`;
  }
}

let screen = SCREEN_TITLE;
let shotFrozen = false;
if (shotName) {
  const staged = stageShot(shotName, race);
  screen = staged.screen;
  shotFrozen = true;
  race.frozen = true;
  // A staged frame has only a few frames to settle, so snap the camera
  // straight onto the player instead of easing in from the grid.
  updateCamera(1);
}

let last = performance.now();
let acc = 0;
let blinkTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  blinkTimer += dt;
  if (blinkTimer > 0.6) {
    blinkTimer = 0;
    race.blink = !race.blink;
  }
  if (!shotFrozen) {
    handleMenus();
    if (race.phase === 'countdown' || race.phase === 'race') {
      acc += dt;
      while (acc >= STEP) {
        sim.step(STEP, readDrive(input), false);
        acc -= STEP;
      }
    }
    if (race.phase === 'title') screen = SCREEN_TITLE;
    else if (race.phase === 'results') screen = SCREEN_RESULTS;
    else screen = SCREEN_PLAY;
  }
  render(screen);
}

/** Title / results menus: Enter, click, R to restart, P to pause, M to mute. */
function handleMenus() {
  const click = input.takeClick();
  if (input.pressedOnce('Enter', 'enter') || click) {
    if (race.phase === 'title') {
      race.beginCountdown();
      screen = SCREEN_PLAY;
    } else if (race.phase === 'results') {
      race.reset();
      race.beginCountdown();
      screen = SCREEN_PLAY;
    }
  }
  if (input.pressedOnce('r', 'R')) {
    race.reset();
    race.beginCountdown();
    screen = SCREEN_PLAY;
  }
  if (input.pressedOnce('m', 'M')) audio.toggleMute();
  if (input.pressedOnce('p', 'P')) {
    if (race.phase === 'race') {
      race.phase = 'paused';
      race.message = 'PAUSED';
    } else if (race.phase === 'paused') {
      race.phase = 'race';
      race.message = '';
    }
  }
}

requestAnimationFrame(frame);
