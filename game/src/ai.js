// The rivals: each one chases a point ahead on the centreline, steering toward it
// and easing off for sharp corners. A faster rival when behind and a slower one
// when ahead (rubber-banding) keeps the pack together, and a little wobble each
// driver keeps them from driving the same perfect line.

/** A fresh rival driver: its own pace, its own wobble, its own line offset. */
export function createRival(def, random, offset) {
  return {
    name: def.name,
    color: def.color,
    speedFactor: def.speed,
    wobble: def.wobble,
    /** Metres (samples) the driver aims ahead; faster on straights, shorter in corners. */
    lookAhead: 26,
    /** Sideways offset from the centreline, so rivals take different lines. */
    lineOffset: offset,
    phase: random() * Math.PI * 2,
  };
}

/**
 * What a rival does this step: { throttle, steer, drift }. `car` is its car,
 * `track` the circuit, `progress` its race progress in pixels, `leaderProgress`
 * the leader's, `time` the race clock for the wobble.
 */
export function rivalDrive(rival, car, track, progress, leaderProgress, time) {
  // Rubber-band: up to 6% faster when a lap behind, 4% slower when ahead.
  const gap = leaderProgress - progress;
  const band = Math.max(-0.04, Math.min(0.06, gap / 4000));
  const pace = rival.speedFactor + band;

  // Aim at a point ahead, pulled sideways by the driver's own line and wobble.
  const ahead = Math.round(14 + Math.min(1, Math.abs(car.speed) / 400) * 26);
  const target = track.ahead(car.sample, ahead);
  const wobble = Math.sin(time * 1.7 + rival.phase) * rival.wobble * 34;
  const tx = target.x + -target.ty * (rival.lineOffset + wobble);
  const ty = target.y + target.tx * (rival.lineOffset + wobble);
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake for a sharp turn ahead: compare the heading now with the heading soon.
  const soon = track.ahead(car.sample, ahead + 22);
  const turnAhead = Math.abs(((Math.atan2(soon.ty, soon.tx) - Math.atan2(target.ty, target.tx) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const corner = turnAhead > 0.5 && Math.abs(car.speed) > 300;
  const throttle = corner ? 0.25 : pace;
  return { throttle, steer, drift: false };
}
