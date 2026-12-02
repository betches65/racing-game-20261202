// EMBER CIRCUIT — everything the eye sees: grass and grandstands, the
// asphalt with its curbs and checkered finish line, six cars told apart by
// silhouette, skid marks, smoke and sparks, and a HUD that stays off the
// road. One job: draw the current state, nothing else.

import { VIEW_W, VIEW_H, LAP_COUNT } from './config.js';
import { sampleAt, trackBounds } from './track.js';
import { makeRng } from './random.js';

// Pre-rolled scenery so the world looks the same every run.
const sceneryRng = makeRng(20261202);
const TREES = [];
for (let i = 0; i < 90; i += 1) {
  TREES.push({ x: sceneryRng() * 2900 - 100, y: sceneryRng() * 2100 - 100, r: 14 + sceneryRng() * 16 });
}
const PATCHES = [];
for (let i = 0; i < 130; i += 1) {
  PATCHES.push({ x: sceneryRng() * 2900 - 100, y: sceneryRng() * 2100 - 100, r: 30 + sceneryRng() * 90, a: 0.05 + sceneryRng() * 0.07 });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCarShape(ctx, car) {
  const spec = car.spec;
  const L = spec.length;
  const W = spec.width;
  const hl = L / 2;
  const hw = W / 2;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = spec.dark;
  ctx.beginPath();
  ctx.ellipse(0, 0, hl + 2, hw + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  if (spec.shape === 'wedge') {
    ctx.moveTo(hl, 0);
    ctx.lineTo(hl * 0.25, -hw);
    ctx.lineTo(-hl * 0.85, -hw * 0.82);
    ctx.lineTo(-hl, 0);
    ctx.lineTo(-hl * 0.85, hw * 0.82);
    ctx.lineTo(hl * 0.25, hw);
  } else if (spec.shape === 'longnose') {
    ctx.moveTo(hl, 0);
    ctx.lineTo(hl * 0.55, -hw * 0.7);
    ctx.lineTo(-hl * 0.1, -hw);
    ctx.lineTo(-hl * 0.9, -hw * 0.85);
    ctx.lineTo(-hl, 0);
    ctx.lineTo(-hl * 0.9, hw * 0.85);
    ctx.lineTo(-hl * 0.1, hw);
    ctx.lineTo(hl * 0.55, hw * 0.7);
  } else if (spec.shape === 'hatch') {
    roundRect(ctx, -hl, -hw, L, W, 9);
  } else if (spec.shape === 'dart') {
    ctx.moveTo(hl, 0);
    ctx.lineTo(hl * 0.1, -hw);
    ctx.lineTo(-hl * 0.7, -hw * 0.6);
    ctx.lineTo(-hl, 0);
    ctx.lineTo(-hl * 0.7, hw * 0.6);
    ctx.lineTo(hl * 0.1, hw);
  } else if (spec.shape === 'box') {
    roundRect(ctx, -hl, -hw, L, W, 4);
  } else {
    // coupe
    ctx.moveTo(hl, 0);
    ctx.quadraticCurveTo(hl * 0.7, -hw, hl * 0.1, -hw);
    ctx.lineTo(-hl * 0.75, -hw * 0.9);
    ctx.lineTo(-hl, 0);
    ctx.lineTo(-hl * 0.75, hw * 0.9);
    ctx.lineTo(hl * 0.1, hw);
    ctx.quadraticCurveTo(hl * 0.7, hw, hl, 0);
  }
  ctx.fill();
  // Cabin glass, roof stripe and number roundel.
  ctx.fillStyle = 'rgba(12,18,28,0.85)';
  ctx.beginPath();
  ctx.ellipse(-L * 0.05, 0, L * 0.2, hw * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spec.accent;
  ctx.fillRect(-L * 0.32, -2, L * 0.16, 4);
  if (spec.spoiler) {
    ctx.fillStyle = spec.dark;
    ctx.fillRect(-hl - 2, -hw - 2, 5, W + 4);
    ctx.fillStyle = spec.accent;
    ctx.fillRect(-hl - 2, -hw - 2, 5, 3);
    ctx.fillRect(-hl - 2, hw - 1, 5, 3);
  }
  // Headlights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(hl - 3, -hw + 3, 3, 4);
  ctx.fillRect(hl - 3, hw - 7, 3, 4);
  ctx.restore();
  // Floating number tag above the car, readable at a glance.
  ctx.save();
  ctx.translate(car.x, car.y - spec.width - 14);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(`#${car.index + 1}`, 1, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`#${car.index + 1}`, 0, 0);
  ctx.restore();
}

/** The checkered band across the road at the start/finish line. */
function drawFinishLine(ctx, track) {
  const s = sampleAt(track, 0);
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  const half = track.width / 2;
  const cell = 11;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  for (let row = -2; row < 2; row += 1) {
    for (let i = 0; i < Math.ceil((half * 2) / cell); i += 1) {
      ctx.fillStyle = (row + i) % 2 === 0 ? '#f8f8f8' : '#111111';
      ctx.fillRect(row * cell, -half + i * cell, cell, cell);
    }
  }
  ctx.restore();
}

/** The world: grass, asphalt, curbs on the corners, scenery, finish line. */
export function drawWorld(ctx, track, cam, skidMarks, particles) {
  const bounds = trackBounds(track);
  ctx.fillStyle = '#2c5d2e';
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW_W + 80, VIEW_H + 80);
  for (const p of PATCHES) {
    if (p.x < cam.x - 120 || p.x > cam.x + VIEW_W + 120 || p.y < cam.y - 120 || p.y > cam.y + VIEW_H + 120) continue;
    ctx.fillStyle = `rgba(20,60,25,${p.a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Asphalt: one thick stroke along the sampled centreline.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#33373f';
  ctx.lineWidth = track.width;
  ctx.beginPath();
  track.samples.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#454b57';
  ctx.lineWidth = track.width - 16;
  ctx.stroke();
  // Edge lines and a faint centre dash.
  ctx.strokeStyle = 'rgba(240,240,240,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const px = s.x + nx * (track.width / 2 - 8);
    const py = s.y + ny * (track.width / 2 - 8);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const px = s.x - nx * (track.width / 2 - 8);
    const py = s.y - ny * (track.width / 2 - 8);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Red/white curbs where the road bends hard.
  for (let i = 0; i < track.samples.length; i += 4) {
    const s = track.samples[i];
    if (Math.abs(s.curve) < 0.0009) continue;
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const side = s.curve > 0 ? 1 : -1;
    ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? '#d23b2e' : '#f2f2f2';
    ctx.fillRect(s.x + nx * side * (track.width / 2 - 2) - 5, s.y + ny * side * (track.width / 2 - 2) - 5, 10, 10);
  }
  drawFinishLine(ctx, track);
  // Grandstand along the main straight, tyre stacks at the hairpin.
  ctx.fillStyle = '#5b6470';
  ctx.fillRect(180, 1330, 60, 300);
  ctx.fillStyle = '#7c8794';
  for (let r = 0; r < 5; r += 1) ctx.fillRect(188, 1345 + r * 58, 44, 34);
  for (const t of TREES) {
    if (t.x < cam.x - 60 || t.x > cam.x + VIEW_W + 60 || t.y < cam.y - 60 || t.y > cam.y + VIEW_H + 60) continue;
    ctx.fillStyle = '#1d4d22';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a35';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.2, t.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  // Skid marks, then smoke and sparks.
  ctx.lineCap = 'round';
  for (const m of skidMarks) {
    ctx.strokeStyle = `rgba(15,15,15,${m.a})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  for (const p of particles) {
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(220,220,220,${p.a * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255,200,60,${p.a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
      ctx.stroke();
    }
  }
  void bounds;
}

/** Every car, player first on top. */
export function drawCars(ctx, cars) {
  const sorted = [...cars].sort((a, b) => (a.index === 0 ? 1 : 0) - (b.index === 0 ? 1 : 0));
  for (const car of sorted) drawCarShape(ctx, car);
}

function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

/** HUD: lap, position, speed, times — drawn on the frame, off the road. */
export function drawHud(ctx, state) {
  const { player, position, raceTime, message, countdown } = state;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap counter + lap time.
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  roundRect(ctx, 16, 14, 208, 74, 10);
  ctx.fill();
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, LAP_COUNT)}/${LAP_COUNT}`, 30, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Lap ${fmtTime(raceTime - player.lapStart)}`, 30, 72);
  // Top-centre: position.
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  roundRect(ctx, VIEW_W / 2 - 90, 14, 180, 74, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${ordinal(position)} / ${state.cars.length}`, VIEW_W / 2, 52);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('POSITION', VIEW_W / 2, 74);
  // Top-right: speed readout.
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  roundRect(ctx, VIEW_W - 224, 14, 208, 74, 10);
  ctx.fill();
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, VIEW_W - 72, 56);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('km/h', VIEW_W - 30, 56);
  const frac = Math.min(1, Math.abs(player.speed) / player.spec.top);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 210, 70, 180, 6);
  ctx.fillStyle = frac > 0.92 ? '#e8352c' : '#a3e635';
  ctx.fillRect(VIEW_W - 210, 70, 180 * frac, 6);
  // Bottom-left: last and best lap.
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  roundRect(ctx, 16, VIEW_H - 78, 240, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAST  ${fmtTime(player.lapTimes[player.lapTimes.length - 1])}`, 30, VIEW_H - 50);
  ctx.fillText(`BEST  ${fmtTime(state.bestLap)}`, 30, VIEW_H - 28);
  drawMinimap(ctx, state);
  // Centre message: countdown lights, FINAL LAP, FINISH.
  if (countdown != null && countdown > 0) {
    const cx = VIEW_W / 2;
    const cy = 170;
    ctx.fillStyle = 'rgba(8,10,14,0.66)';
    roundRect(ctx, cx - 150, cy - 44, 300, 88, 12);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = countdown <= 3 - i ? '#e8352c' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(cx - 64 + i * 64, cy, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (message) {
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(message, VIEW_W / 2 + 3, 203);
    ctx.fillStyle = message === 'FINISH!' ? '#a3e635' : '#ffffff';
    ctx.fillText(message, VIEW_W / 2, 200);
  }
  ctx.restore();
}

/** Minimap: the whole loop, dots for every car, player ringed. */
function drawMinimap(ctx, state) {
  const { track } = state;
  const mw = 210;
  const mh = 132;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  const b = trackBounds(track);
  const sx = mw / (b.maxX - b.minX);
  const sy = mh / (b.maxY - b.minY);
  const s = Math.min(sx, sy) * 0.92;
  const ox = mx + (mw - (b.maxX - b.minX) * s) / 2;
  const oy = my + (mh - (b.maxY - b.minY) * s) / 2;
  ctx.fillStyle = 'rgba(8,10,14,0.72)';
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.fill();
  ctx.strokeStyle = '#8b93a1';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((pt, i) => {
    const x = ox + (pt.x - b.minX) * s;
    const y = oy + (pt.y - b.minY) * s;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    const x = ox + (car.x - b.minX) * s;
    const y = oy + (car.y - b.minY) * s;
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(x, y, car.index === 0 ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.index === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Title screen over a slow pan of the track. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,12,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb03a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER CIRCUIT', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('Six cars. Three laps. One hairpin that bites.', VIEW_W / 2, 300);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd2';
  ctx.fillText('Arrows / WASD — drive      Space — handbrake      P — pause      R — restart      M — mute', VIEW_W / 2, 380);
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(state.blink ? 'CLICK OR PRESS ENTER TO RACE' : '', VIEW_W / 2, 460);
  ctx.fillStyle = '#8b93a1';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Brake early for the hairpin. The field stays close — the win is yours to lose.', VIEW_W / 2, 520);
}

/** Results table after the finish. */
export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', VIEW_W / 2, 130);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`You finished ${ordinal(state.position)} — best lap ${fmtTime(state.bestLap)}`, VIEW_W / 2, 172);
  const rows = [...state.cars].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity));
  ctx.font = '20px system-ui, sans-serif';
  rows.forEach((car, i) => {
    const y = 230 + i * 46;
    ctx.fillStyle = car.index === 0 ? 'rgba(232,53,44,0.35)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, VIEW_W / 2 - 300, y - 28, 600, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.spec.name}`, VIEW_W / 2 - 284, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(car.finishTime), VIEW_W / 2 + 284, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(state.blink ? 'PRESS R OR CLICK TO RACE AGAIN' : '', VIEW_W / 2, 560);
}
