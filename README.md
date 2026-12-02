# Ember Circuit

A top-down arcade racing game for the make.fun `best-racing-game-20261202-2000`
bounty. Six cars, three laps around a loop with a fast top straight, a tight
eastern hairpin and a dipping S-section. Brake early for the hairpin — the
field stays close for the whole race.

## Play

Serve `game/` from any static server and open `game/index.html` in desktop
Chrome (or run `node serve.ts` and open http://localhost:8080):

- **Arrows / WASD** — drive (up accelerates, down brakes/reverses)
- **Space** — handbrake: break the rear loose, drift, leave skid marks
- **P** — pause, **R** — restart, **M** — mute

The HUD shows the lap counter, live position, speed in km/h, lap times and a
minimap. The checkered start/finish line sits on the top straight; crossing
it three times ends the race with a full results table.

## How it is built

Plain static files, no libraries, no network requests. All sound is
synthesized with WebAudio (engine hum, skid noise, countdown beeps, finish
fanfare). The source is split by job:

- `game/src/config.js` — track layout, car roster, tuning
- `game/src/track.js` — centreline spline and road queries
- `game/src/physics.js` — car physics: throttle, drift, walls, contact
- `game/src/ai.js` — rival drivers and the rubber band
- `game/src/audio.js` — synthesized sound
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — track, cars, particles, HUD, menus
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=race|start|drift|finish`)
- `game/src/main.js` — race state machine, loop, laps, camera

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library. Verify locally
with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
