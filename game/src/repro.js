import { createTrack } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/track.js';
import { createWorld } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/world.js';
import { createRandom } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/random.js';
import { rivalDrive } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/ai.js';
import { STEP } from '/home/hatch/workspace/makefun/racing-game/repo2/game/src/config.js';
const track = createTrack();
console.log('track count:', track.count, 'length:', Math.round(track.length));
console.log('sample 0:', JSON.stringify(track.points[0]));
const world = createWorld(track, createRandom(7));
console.log('cars:', world.state.cars.map(c => ({x: Math.round(c.x), y: Math.round(c.y), sample: c.sample})));
const driver = { name: 'YOU', color: '#fb923c', speedFactor: 1.0, wobble: 0.02, phase: 0 };
try {
  const d = rivalDrive(driver, world.state.cars[0], track, 0, 0, 0);
  console.log('rivalDrive OK:', d);
  const out = world.step(d, STEP);
  console.log('world.step OK, events:', out, 'player sample:', world.state.cars[0].sample);
} catch (e) {
  console.error('ERROR:', e.message);
  console.error(e.stack);
}
