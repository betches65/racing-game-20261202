// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, countdown,
// racing, paused and race over.
//
// ?seed=N fixes the race. ?shot=cover|race|drift|finish (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, CAR, LAPS, RIVALS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createWorld, EVENT_BOOST, EVENT_CHECKPOINT, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds of countdown before the lights go out. */
const COUNT_SECONDS = 3;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const world = createWorld(track, createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput();
const audio = createAudio();

const NAMES = ['YOU', ...RIVALS.map((r) => r.name)];
const COLORS = ['#fb923c', ...RIVALS.map((r) => r.color)];

let screen = SCREEN_TITLE;
let countLeft = COUNT_SECONDS;
let countClock = 0;
let lastBeep = COUNT_SECONDS + 1;
/** True when the race just finished with a new best time. */
let newBest = false;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function view() {
  return {
    screen,
    camera: screen === SCREEN_TITLE ? 'overview' : 'follow',
    count: countLeft,
    best: readBest(),
    newBest,
    position: world.playerPosition(),
    track,
    names: NAMES,
    colors: COLORS,
  };
}

function announce(text) {
  status.textContent = text;
}

function startCountdown() {
  world.reset();
  newBest = false;
  screen = SCREEN_COUNT;
  countLeft = COUNT_SECONDS;
  countClock = 0;
  lastBeep = COUNT_SECONDS + 1;
  input.clear();
  announce('Get ready. Three, two, one, go.');
}

function runShot(name) {
  const scene = stageShot(name, world, track);
  screen = scene.screen;
  const shotView = {
    screen: scene.screen,
    camera: scene.camera,
    count: 0,
    best: scene.best,
    position: world.playerPosition(),
    track,
    names: NAMES,
    colors: COLORS,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world, shotView);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  let last = performance.now();
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.wasPressed(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      audio.unlock();
      if (input.wasPressed(ACTION_CONFIRM)) {
        audio.unlock();
        startCountdown();
      }
      renderer.draw(world, view());
    } else if (screen === SCREEN_COUNT) {
      // Enter jumps the lights: straight to GO.
      if (input.wasPressed(ACTION_CONFIRM)) {
        countClock = COUNT_SECONDS;
        lastBeep = 0;
      }
      countClock += elapsed;
      const left = COUNT_SECONDS - Math.floor(countClock);
      if (left !== lastBeep && left >= 0) {
        lastBeep = left;
        audio.countdown(left === 0);
      }
      countLeft = left;
      if (countClock >= COUNT_SECONDS) {
        screen = SCREEN_PLAY;
        audio.countdown(true);
        announce('Go!');
      }
      renderer.draw(world, view());
    } else if (screen === SCREEN_PLAY) {
      if (input.wasPressed(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (input.wasPressed(ACTION_RESTART)) {
        startCountdown();
      } else {
        const drive = input.drive();
        let remaining = elapsed;
        while (remaining > 0) {
          const dt = Math.min(STEP, remaining);
          const events = world.step(drive, dt);
          if (events & EVENT_CHECKPOINT) audio.checkpoint();
          if (events & EVENT_LAP) audio.checkpoint();
          if (events & EVENT_BOOST) announce('Boost!');
          if (events & EVENT_FINISH) {
            audio.finish();
            screen = SCREEN_OVER;
            const best = readBest();
            newBest = best === 0 || world.state.finishTime < best;
            if (newBest) saveBest(Math.round(world.state.finishTime * 1000));
            announce(`Race over. You finished ${world.playerPosition()}.`);
          }
          remaining -= dt;
          if (world.state.finished) break;
        }
        audio.update(world.state.cars[0].speed, world.state.cars[0].drifting, true);
        renderer.draw(world, view());
      }
      if (screen === SCREEN_PAUSED) renderer.draw(world, view());
    } else if (screen === SCREEN_PAUSED) {
      if (input.wasPressed(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        announce('Racing.');
      } else if (input.wasPressed(ACTION_RESTART)) {
        startCountdown();
      }
      renderer.draw(world, view());
    } else if (screen === SCREEN_OVER) {
      audio.update(0, false, false);
      if (input.wasPressed(ACTION_RESTART)) {
        startCountdown();
      } else if (input.wasPressed(ACTION_CONFIRM)) {
        world.reset();
        screen = SCREEN_TITLE;
        input.clear();
        announce('Ember Circuit. Press Enter to race.');
      }
      renderer.draw(world, view());
    }
    requestAnimationFrame(frame);
  }
  announce('Ember Circuit. Press Enter to race.');
  requestAnimationFrame(frame);
}
