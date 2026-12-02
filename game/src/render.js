// The painter: everything the eye sees. The track is drawn from the centreline
// (asphalt, glowing ember edges, dashed centre, checkered start line, boost pads),
// then the cars, the particles, and the HUD on top in screen space. Two cameras:
// an overview that fits the whole loop, and a follow camera that rides with the
// player. Screens: title, countdown, racing, paused, finished.

import { CAR, COLORS, FIELD, LAPS, ROAD_HALF } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNT = 'count';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const secs = seconds - minutes * 60;
  return `${minutes}:${secs.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;
  canvas.width = W;
  canvas.height = H;

  // Fixed decoration: ember speckles on the grass, placed once so they never move.
  const speckles = [];
  let speckSeed = 1234567;
  const speckRandom = () => {
    speckSeed = (speckSeed * 1103515245 + 12345) % 2147483648;
    return speckSeed / 2147483648;
  };
  for (let i = 0; i < 260; i += 1) {
    speckles.push({
      x: speckRandom() * W,
      y: speckRandom() * H,
      r: 0.8 + speckRandom() * 2.2,
      a: 0.05 + speckRandom() * 0.16,
    });
  }

  function drawTrack(track) {
    const pts = track.points;
    // Grass.
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLORS.grassDark;
    for (const s of speckles) {
      ctx.globalAlpha = s.a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const path = (offset) => {
      ctx.beginPath();
      for (let i = 0; i <= pts.length; i += 1) {
        const p = pts[i % pts.length];
        const nx = -p.ty * offset;
        const ny = p.tx * offset;
        if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
        else ctx.lineTo(p.x + nx, p.y + ny);
      }
      ctx.closePath();
    };

    // Asphalt.
    path(0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.road;
    ctx.lineWidth = ROAD_HALF * 2;
    ctx.stroke();

    // Ember edges, both sides.
    ctx.strokeStyle = COLORS.roadEdge;
    ctx.lineWidth = 4;
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 14;
    path(ROAD_HALF - 2);
    ctx.stroke();
    path(-ROAD_HALF + 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Dashed centre line.
    path(0);
    ctx.strokeStyle = COLORS.roadLine;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 26]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Start line: a checkered strip across the road at sample 0.
    const s0 = pts[0];
    const nx = -s0.ty;
    const ny = s0.tx;
    const squares = 8;
    for (let i = 0; i < squares; i += 1) {
      const t0 = -ROAD_HALF + (i * ROAD_HALF * 2) / squares;
      const t1 = -ROAD_HALF + ((i + 1) * ROAD_HALF * 2) / squares;
      const cx = s0.x + nx * ((t0 + t1) / 2);
      const cy = s0.y + ny * ((t0 + t1) / 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(s0.ty, s0.tx));
      ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(-5, t0 - ((t0 + t1) / 2), 10, t1 - t0);
      ctx.restore();
    }

    // Boost pads: glowing strips across the road.
    for (const pad of track.boostPads) {
      const p = pts[pad];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 16;
      ctx.fillRect(-8, -ROAD_HALF + 6, 16, ROAD_HALF * 2 - 12);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(-2, -ROAD_HALF + 6, 4, ROAD_HALF * 2 - 12);
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawCar(car, color, name, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 6);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#0f172a';
    const wheelY = [-CAR.width / 2 - 2, CAR.width / 2 - 4];
    for (const wy of wheelY) {
      ctx.fillRect(-CAR.length / 2 + 2, wy, 9, 6);
      ctx.fillRect(CAR.length / 2 - 11, wy, 9, 6);
    }
    // Body.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    ctx.fill();
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(CAR.length / 2 - 8, -3, 6, 6);
    // Cockpit.
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-6, -6, 12, 12, 4);
    ctx.fill();
    // Helmet.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, CAR.length + 4, CAR.width + 4, 8);
      ctx.stroke();
    }
    ctx.restore();
    // Name tag.
    ctx.fillStyle = 'rgba(248,250,252,0.9)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, car.x, car.y - CAR.width / 2 - 8);
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const t = p.life / p.max;
      if (p.kind === 'ember') {
        ctx.globalAlpha = t;
        ctx.fillStyle = t > 0.5 ? '#fde68a' : '#f97316';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * t + 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = t * 0.35;
        ctx.fillStyle = COLORS.smoke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(track, cars, names, colors) {
    const mw = 210;
    const mh = 118;
    const mx = 18;
    const my = H - mh - 18;
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 8);
    ctx.fill();
    const scale = Math.min((mw - 24) / 1080, (mh - 24) / 560);
    const ox = mx + mw / 2 - 640 * scale;
    const oy = my + mh / 2 - 330 * scale;
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const x = ox + p.x * scale;
      const y = oy + p.y * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    cars.forEach((car, i) => {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, i === 0 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (i === 0) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TRACK', mx + 8, my + 14);
  }

  function drawHud(world, view) {
    const s = world.state;
    const speedKmh = Math.round(Math.abs(s.cars[0].speed) * 0.36);
    // Top-left panel: lap, time, best.
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(18, 16, 250, 92, 10);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(s.lap, LAPS)}/${LAPS}`, 34, 48);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`TIME ${fmtTime(s.finished ? s.finishTime : s.time)}`, 34, 76);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`BEST ${fmtTime(s.bestLap)}`, 34, 98);

    // Top-right panel: position and speed.
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(W - 268, 16, 250, 92, 10);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(ordinal(view.position), W - 34, 52);
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${speedKmh}`, W - 90, 96);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('km/h', W - 34, 96);

    drawMinimap(view.track, s.cars, view.names, view.colors);

    // Boost flash: a hot edge when the player is boosted.
    if (s.boostFlash > 0) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${s.boostFlash * 2})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
    }
    // Off-road warning.
    if (!s.cars[0].onRoad && view.screen === SCREEN_PLAY) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW', W / 2, H - 24);
    }
  }

  function drawTitle(view) {
    ctx.fillStyle = 'rgba(8, 8, 12, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ember;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 34;
    ctx.fillText('EMBER CIRCUIT', W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.title;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('4 laps. 4 cars. One glowing loop.', W / 2, 300);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Arrow keys / WASD to drive  •  SPACE to drift  •  P pause  •  R restart  •  M mute', W / 2, 350);
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', W / 2, 410);
    if (view.best > 0) {
      ctx.fillStyle = COLORS.hudText;
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText(`Best race: ${fmtTime(view.best)}`, W / 2, 448);
    }
  }

  function drawCount(count) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7ed';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 40;
    ctx.fillText(count > 0 ? String(count) : 'GO!', W / 2, H / 2 + 50);
    ctx.shadowBlur = 0;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 8, 12, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.title;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P to resume  •  R to restart', W / 2, H / 2 + 34);
  }

  function drawOver(world, view) {
    const s = world.state;
    ctx.fillStyle = 'rgba(8, 8, 12, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ember;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 30;
    ctx.fillText(view.position === 1 ? 'YOU WIN!' : 'RACE COMPLETE', W / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.title;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`Finished ${ordinal(view.position)}  •  ${fmtTime(s.finishTime)}`, W / 2, 280);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Best lap ${fmtTime(s.bestLap)}`, W / 2, 322);
    if (view.newBest) {
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('NEW BEST RACE!', W / 2, 356);
    }
    ctx.fillStyle = COLORS.hudAccent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R to race again  •  ENTER for the title screen', W / 2, 380);
  }

  function cameraFor(view, world) {
    if (view.camera === 'overview') {
      // Fit the whole loop: the track spans roughly x 120..1170, y 80..640.
      const scale = Math.min(W / 1120, H / 620);
      return { x: 645, y: 360, scale };
    }
    const p = world.state.cars[0];
    return { x: p.x, y: p.y, scale: 1.15 };
  }

  /** Paint one frame. `world` is the race, `view` is { screen, camera, count, best, position, track, names, colors }. */
  function draw(world, view) {
    const s = world.state;
    const cam = cameraFor(view, world);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(cam.scale, 0, 0, cam.scale, W / 2 - cam.x * cam.scale, H / 2 - cam.y * cam.scale);
    drawTrack(view.track);
    drawParticles(s.particles);
    s.cars.forEach((car, i) => {
      drawCar(car, view.colors[i], view.names[i], i === 0);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (view.screen === SCREEN_TITLE) {
      drawHud(world, { ...view, screen: SCREEN_PLAY });
      drawTitle(view);
    } else if (view.screen === SCREEN_COUNT) {
      drawHud(world, { ...view, screen: SCREEN_PLAY });
      drawCount(view.count);
    } else if (view.screen === SCREEN_PAUSED) {
      drawHud(world, view);
      drawPaused();
    } else if (view.screen === SCREEN_OVER) {
      drawHud(world, view);
      drawOver(world, view);
    } else {
      drawHud(world, view);
    }
  }

  return { draw };
}
