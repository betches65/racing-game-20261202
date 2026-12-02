import { createTrack } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/track.js';
import { createWorld } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/world.js';
import { createRandom } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/random.js';
import { stageShot } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/shots.js';
const track = createTrack();
const world = createWorld(track, createRandom(7));
for (const name of ['cover', 'race', 'drift', 'finish']) {
  const t0 = Date.now();
  const scene = stageShot(name, world, track);
  const s = world.state;
  console.log(name, '->', scene.screen, scene.camera, '| time:', s.time.toFixed(1), 'lap:', s.lap, 'finished:', s.finished, 'pos:', world.playerPosition(), 'player:', Math.round(s.cars[0].x), Math.round(s.cars[0].y), 'speed:', Math.round(s.cars[0].speed), '|', Date.now() - t0, 'ms');
}
