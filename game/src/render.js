// Rendering: everything the player sees, drawn on one canvas. The track and
// the cars are vector-drawn (no image assets), the HUD sits off the road,
// and the menu, countdown and results screens are drawn here too.

import { LAPS, PHYSICS, VIEW } from './config.js';
import { formatTime, positionOf, rankCars, countdownLight, SCREEN_MENU, SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_FINISHED } from './race.js';
import { mulberry32 } from './random.js';
import { isMuted } from './audio.js';

/** Scenery placed once, off the asphalt, from a fixed seed. */
export function makeScenery(track) {
  const rand = mulberry32(20261202);
  const palms = [];
  const bushes = [];
  for (let i = 0; i < 260; i += 1) {
    const x = rand() * 3600;
    const y = rand() * 2400;
    // Keep clear of the track: find the nearest centreline sample cheaply.
    let near = Infinity;
    for (let s = 0; s < track.count; s += 24) {
      const dx = track.points[s][0] - x;
      const dy = track.points[s][1] - y;
      const d = dx * dx + dy * dy;
      if (d < near) near = d;
    }
    if (near < (track.width / 2 + 90) ** 2) continue;
    if (rand() < 0.45) palms.push({ x, y, s: 0.8 + rand() * 0.5, lean: rand() * 0.6 - 0.3 });
    else bushes.push({ x, y, r: 10 + rand() * 18 });
  }
  return { palms, bushes };
}

/** Camera that follows the player and pulls back as speed rises. */
export function makeCamera() {
  return { x: 0, y: 0, zoom: 0.62 };
}

export function updateCamera(camera, player, dt) {
  const targetZoom = Math.max(0.4, 0.62 - Math.abs(player.speed) * 0.00012);
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2);
  camera.x += (player.x - camera.x) * Math.min(1, dt * 4);
  camera.y += (player.y - camera.y) * Math.min(1, dt * 4);
}

/** Draw the world (grass, beach, sea) behind the track. */
function drawGround(ctx, view) {
  ctx.fillStyle = '#3f8f4f';
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  // Beach band along the bottom of the world, then the sea.
  ctx.fillStyle = '#e8d29a';
  ctx.fillRect(view.x0, 2080, view.w, 200);
  ctx.fillStyle = '#2b7fb8';
  ctx.fillRect(view.x0, 2280, view.w, 140);
  ctx.fillStyle = '#5fb2e0';
  for (let i = 0; i < 24; i += 1) {
    const x = view.x0 + ((i * 317) % Math.max(1, view.w)) ;
    ctx.fillRect(x, 2300 + (i % 3) * 22, 90, 3);
  }
}

/** The asphalt, its edge lines and the dashed centre line. */
function drawTrack(ctx, track) {
  const pts = track.points;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = track.width + 16;
  ctx.stroke();
  ctx.strokeStyle = '#33373f';
  ctx.lineWidth = track.width;
  ctx.stroke();
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerb stripes on the outer edge where the road turns hardest.
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 8;
  for (let i = 0; i < track.count; i += 1) {
    const a = track.heading[i];
    const b = track.heading[(i + 24) % track.count];
    let turn = Math.abs(b - a);
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (turn > 0.55 && i % 2 === 0) {
      const [x, y] = pts[i];
      const nx = Math.cos(a + Math.PI / 2);
      const ny = Math.sin(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(x + nx * (track.width / 2 + 4), y + ny * (track.width / 2 + 4));
      ctx.lineTo(x + nx * (track.width / 2 + 4) + Math.cos(a) * 14, y + ny * (track.width / 2 + 4) + Math.sin(a) * 14);
      ctx.stroke();
    }
  }
}

/** The checkered start/finish band across the road at sample 0. */
function drawStartLine(ctx, track) {
  const [x, y] = track.points[0];
  const h = track.heading[0];
  const nx = Math.cos(h + Math.PI / 2);
  const ny = Math.sin(h + Math.PI / 2);
  const half = track.width / 2;
  const cell = 13;
  for (let r = -half; r < half; r += cell) {
    for (let c = 0; c < 2; c += 1) {
      const on = (Math.floor(r / cell) + c) % 2 === 0;
      ctx.fillStyle = on ? '#111111' : '#f8f8f8';
      const px = x + nx * r + Math.cos(h) * c * cell;
      const py = y + ny * r + Math.sin(h) * c * cell;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(h);
      ctx.fillRect(0, 0, cell, cell);
      ctx.restore();
    }
  }
}

/** Palms, bushes and the grandstand beside the start straight. */
function drawScenery(ctx, scenery, track, view) {
  ctx.fillStyle = '#2f7a3d';
  for (const b of scenery.bushes) {
    if (b.x < view.x0 - 40 || b.x > view.x0 + view.w + 40 || b.y < view.y0 - 40 || b.y > view.y0 + view.h + 40) continue;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of scenery.palms) {
    if (p.x < view.x0 - 60 || p.x > view.x0 + view.w + 60 || p.y < view.y0 - 60 || p.y > view.y0 + view.h + 60) continue;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5 * p.s;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.lean * 30, p.y - 34 * p.s);
    ctx.stroke();
    ctx.fillStyle = '#2e9e4f';
    for (let f = 0; f < 5; f += 1) {
      const a = (f / 5) * Math.PI * 2 + p.lean;
      ctx.beginPath();
      ctx.ellipse(p.x + p.lean * 30 + Math.cos(a) * 16 * p.s, p.y - 34 * p.s + Math.sin(a) * 10 * p.s, 16 * p.s, 5 * p.s, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grandstand: striped roof and seats beside the start straight.
  const [sx, sy] = track.points[0];
  const h = track.heading[0];
  const gx = sx + Math.cos(h + Math.PI / 2) * -190;
  const gy = sy + Math.sin(h + Math.PI / 2) * -190;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(h);
  ctx.fillStyle = '#8d99ae';
  ctx.fillRect(-130, -26, 260, 52);
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 ? '#ef476f' : '#f8f8f8';
    ctx.fillRect(-130 + i * 26, -26, 26, 14);
  }
  ctx.fillStyle = '#2b2d42';
  for (let r = 0; r < 3; r += 1) ctx.fillRect(-120, -8 + r * 12, 240, 8);
  ctx.restore();
}

/** One car, drawn top-down: shadow, body by silhouette, details, driver. */
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(3, 5, car.length / 2, car.width / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = car.spec.body;
  ctx.fillStyle = car.spec.color;
  ctx.strokeStyle = car.spec.dark;
  ctx.lineWidth = 2;
  if (body === 'formula') {
    ctx.fillRect(-car.length / 2, -7, car.length, 14);
    ctx.fillRect(-car.length / 2 - 4, -11, 8, 22);
    ctx.fillRect(car.length / 2 - 6, -12, 8, 24);
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.ellipse(2, 0, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(-14, -13, 8, 5);
    ctx.fillRect(-14, 8, 8, 5);
    ctx.fillRect(14, -13, 8, 5);
    ctx.fillRect(14, 8, 8, 5);
  } else if (body === 'buggy') {
    ctx.beginPath();
    ctx.roundRect(-car.length / 2, -car.width / 2, car.length, car.width, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.fillRect(-car.length / 2 + 4, -car.width / 2 - 3, 10, 5);
    ctx.fillRect(-car.length / 2 + 4, car.width / 2 - 2, 10, 5);
    ctx.fillRect(car.length / 2 - 14, -car.width / 2 - 3, 10, 5);
    ctx.fillRect(car.length / 2 - 14, car.width / 2 - 2, 10, 5);
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(2, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-car.length / 2, -car.width / 2, car.length, car.width, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.roundRect(-6, -8, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#f8f8f8';
    ctx.fillRect(car.length / 2 - 8, -car.width / 2 + 3, 3, 4);
    ctx.fillRect(car.length / 2 - 8, car.width / 2 - 7, 3, 4);
    ctx.fillStyle = car.spec.dark;
    ctx.fillRect(-car.length / 2 + 2, -car.width / 2 + 2, 6, 3);
    ctx.fillRect(-car.length / 2 + 2, car.width / 2 - 5, 6, 3);
  }
  ctx.restore();
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - car.width / 2 - 16);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Skid marks left by drifting cars, fading over time. */
export function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(20,20,20,0.35)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Smoke and dust puffs. */
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.kind === 'dust' ? `rgba(214,196,150,${0.5 * a})` : `rgba(230,230,230,${0.55 * a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Speed streaks at the screen edges when the player is flat out. */
function drawSpeedLines(ctx, speed01, w, h) {
  if (speed01 < 0.75) return;
  const rand = mulberry32((Date.now() / 90) | 0);
  ctx.strokeStyle = `rgba(255,255,255,${0.25 * (speed01 - 0.7) * 3})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const edge = rand();
    const y = rand() * h;
    const x = edge < 0.5 ? rand() * 90 : w - rand() * 90;
    const len = 40 + rand() * 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (edge < 0.5 ? -len : len), y);
    ctx.stroke();
  }
}

/** A dark rounded panel for HUD text. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

/** Lap, position, times and the minimap, all off the road. */
function drawHud(ctx, race, track, now) {
  const player = race.player;
  const pos = positionOf(race, track, player);
  ctx.textBaseline = 'alphabetic';
  panel(ctx, 16, 14, 272, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 48);
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd166' : '#ffffff';
  ctx.fillText(`P${pos} / ${race.cars.length}`, 30, 82);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(player.spec.name, 176, 48);
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(player.spec.tag.split('·')[0], 176, 72);

  panel(ctx, 16, 112, 210, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`TIME  ${formatTime(race.raceTime)}`, 30, 140);
  ctx.fillStyle = '#9fb8d8';
  ctx.fillText(`BEST  ${formatTime(player.bestLapTime)}`, 30, 162);
  ctx.fillText(`LAST  ${formatTime(player.lastLapTime)}`, 30, 180);

  // Minimap, top right.
  const mw = 220;
  const mh = 150;
  const mx = VIEW.width - mw - 16;
  const my = 14;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / 3800;
  const sy = mh / 2600;
  const ox = mx + 10;
  const oy = my + 10;
  ctx.strokeStyle = '#8d99ae';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach(([x, y], i) => {
    const px = ox + x * sx;
    const py = oy + y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.spec.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * sx, oy + car.y * sy, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Speed readout, bottom right.
  const kmh = Math.round(Math.abs(player.speed) * PHYSICS.kmh);
  panel(ctx, VIEW.width - 236, VIEW.height - 96, 220, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW.width - 76, VIEW.height - 38);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fb8d8';
  ctx.fillText('km/h', VIEW.width - 30, VIEW.height - 38);
  ctx.textAlign = 'left';
  const barW = 190;
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(VIEW.width - 220, VIEW.height - 28, barW, 8);
  ctx.fillStyle = kmh > 200 ? '#ef476f' : '#06d6a0';
  ctx.fillRect(VIEW.width - 220, VIEW.height - 28, barW * Math.min(1, Math.abs(player.speed) / player.spec.topSpeed), 8);

  // Bottom-left hint + mute state.
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('W/↑ throttle · S/↓ brake · A D steer · R restart · M sound ' + (isMuted() ? '(off)' : '(on)'), 16, VIEW.height - 20);

  // Centre message (FINAL LAP, etc).
  if (race.message && now < race.messageUntil) {
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText(race.message, VIEW.width / 2, 150);
    ctx.fillText(race.message, VIEW.width / 2, 150);
    ctx.textAlign = 'left';
  }
}

/** The three countdown lights and GO. */
function drawCountdown(ctx, race, now) {
  const light = countdownLight(now - race.countdownStart);
  const cx = VIEW.width / 2;
  const cy = 190;
  panel(ctx, cx - 130, cy - 46, 260, 92);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = light > i ? '#ef233c' : '#3a3f4a';
    if (light === 3) ctx.fillStyle = '#06d6a0';
    ctx.beginPath();
    ctx.arc(cx - 80 + i * 80, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (light >= 3) {
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#06d6a0';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeText('GO!', cx, cy + 130);
    ctx.fillText('GO!', cx, cy + 130);
    ctx.textAlign = 'left';
  }
}

/** Title screen: name, track preview, car picker, start button. */
export function drawMenu(ctx, track, cars, selected, startRect) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1d3557');
  g.addColorStop(0.55, '#e36414');
  g.addColorStop(1, '#f48c06');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 10;
  ctx.strokeText('SUNSET COAST', VIEW.width / 2, 96);
  ctx.fillText('SUNSET COAST', VIEW.width / 2, 96);
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.strokeText('GRAND PRIX', VIEW.width / 2, 164);
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 164);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe8c2';
  ctx.fillText('3 laps · 6 cars · one coastal circuit — brake late, drift the S-curves, own the beach straight', VIEW.width / 2, 200);
  ctx.textAlign = 'left';

  // Track preview, centre-left.
  const pw = 460;
  const ph = 300;
  const px = 70;
  const py = 250;
  panel(ctx, px - 14, py - 14, pw + 28, ph + 28);
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach(([x, y], i) => {
    const qx = px + (x / 3600) * pw;
    const qy = py + (y / 2400) * ph;
    if (i === 0) ctx.moveTo(qx, qy);
    else ctx.lineTo(qx, qy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('THE COAST LOOP — 3.4 km', px, py + ph + 34);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Hairpin east · S-curves north · chicane west', px, py + ph + 58);

  // Car cards, right side.
  cars.forEach((car, i) => {
    const x = 580;
    const y = 250 + i * 118;
    const w = 630;
    const h = 104;
    const on = i === selected;
    ctx.fillStyle = on ? 'rgba(255,255,255,0.95)' : 'rgba(10,14,24,0.6)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    if (on) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = on ? '#111' : '#fff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${car.name}`, x + 18, y + 34);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = on ? '#444' : '#cfe3ff';
    ctx.fillText(car.tag, x + 18, y + 58);
    const stats = [
      ['TOP SPEED', car.topSpeed / 470],
      ['ACCEL', car.accel / 340],
      ['GRIP', car.grip / 1.14],
    ];
    stats.forEach(([label, v], s) => {
      const bx = x + 330 + s * 100;
      ctx.fillStyle = on ? '#666' : '#9fb8d8';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(label, bx, y + 30);
      ctx.fillStyle = on ? '#ddd' : '#2b2d42';
      ctx.fillRect(bx, y + 38, 84, 8);
      ctx.fillStyle = car.color;
      ctx.fillRect(bx, y + 38, 84 * Math.min(1, v), 8);
    });
    // Little car silhouette on the card.
    ctx.save();
    ctx.translate(x + 60, y + 84);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-26, -9, 52, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.roundRect(-4, -6, 14, 12, 3);
    ctx.fill();
    ctx.restore();
  });

  // Start button.
  ctx.fillStyle = '#06d6a0';
  ctx.beginPath();
  ctx.roundRect(startRect.x, startRect.y, startRect.w, startRect.h, 14);
  ctx.fill();
  ctx.fillStyle = '#06281d';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE  ▶', startRect.x + startRect.w / 2, startRect.y + 40);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a car or press 1 / 2 / 3, then ENTER or START — arrows or WASD to drive', VIEW.width / 2, VIEW.height - 24);
  ctx.textAlign = 'left';
}

/** Results table after the player finishes. */
export function drawResults(ctx, race, track) {
  ctx.fillStyle = 'rgba(8,10,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const order = rankCars(race, track);
  const pos = order.indexOf(race.player) + 1;
  ctx.textAlign = 'center';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd166' : '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 8;
  const title = pos === 1 ? '🏆 YOU WIN!' : `FINISH — P${pos}`;
  ctx.strokeText(title, VIEW.width / 2, 120);
  ctx.fillText(title, VIEW.width / 2, 120);
  ctx.textAlign = 'left';
  const x = VIEW.width / 2 - 300;
  let y = 190;
  panel(ctx, x - 20, y - 44, 640, 66 + order.length * 40);
  ctx.font = '800 20px system-ui, sans-serif';
  order.forEach((car, i) => {
    const rowY = y + i * 40;
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#ffffff';
    ctx.fillText(`P${i + 1}`, x, rowY);
    ctx.fillStyle = car.spec.color;
    ctx.fillRect(x + 52, rowY - 14, 22, 14);
    ctx.fillStyle = car.isPlayer ? '#ffd166' : '#dfe8ff';
    ctx.fillText(car.isPlayer ? `${car.spec.name} (YOU)` : car.spec.name, x + 88, rowY);
    ctx.fillStyle = '#9fb8d8';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `LAP ${car.lap}/${LAPS}`, x + 380, rowY);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Best lap ${formatTime(race.player.bestLapTime)}  ·  Press R to race again`, VIEW.width / 2, y + order.length * 40 + 40);
  ctx.textAlign = 'left';
}

/** The whole frame: world, cars, effects, HUD, overlays. */
export function drawFrame(ctx, game, now) {
  const { track, race, camera, scenery, skids, particles } = game;
  const w = VIEW.width;
  const h = VIEW.height;
  if (game.screen === SCREEN_MENU || !race) {
    drawMenu(ctx, track, game.cars, game.selected, game.startRect);
    return;
  }
  ctx.save();
  const zoom = camera.zoom;
  ctx.scale(zoom, zoom);
  ctx.translate(w / 2 / zoom - camera.x, h / 2 / zoom - camera.y);
  const view = {
    x0: camera.x - w / 2 / zoom - 80,
    y0: camera.y - h / 2 / zoom - 80,
    w: w / zoom + 160,
    h: h / zoom + 160,
  };
  drawGround(ctx, view);
  drawScenery(ctx, scenery, track, view);
  drawTrack(ctx, track);
  drawStartLine(ctx, track);
  drawSkids(ctx, skids);
  for (const car of race.cars) drawCar(ctx, car);
  drawParticles(ctx, particles);
  ctx.restore();
  if (race.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, race, now);
  if (race.screen === SCREEN_RACING || race.screen === SCREEN_COUNTDOWN) {
    drawHud(ctx, race, track, now);
    drawSpeedLines(ctx, Math.abs(race.player.speed) / race.player.spec.topSpeed, w, h);
  }
  if (race.screen === SCREEN_FINISHED) {
    drawHud(ctx, race, track, now);
    drawResults(ctx, race, track);
  }
}
