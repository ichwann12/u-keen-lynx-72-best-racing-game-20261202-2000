// Sunset Coast Grand Prix — bootstrap and game loop. Owns the game object,
// the frame loop, menu input, restart, and the smoke/skid effects. The
// rules live in race.js, the driving in cars.js, the drawing in render.js.

import { PLAYER_CARS, RIVALS, VIEW } from './config.js';
import { buildTrack } from './track.js';
import { createRace, stepRace, countdownLight, SCREEN_MENU, SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_FINISHED } from './race.js';
import { attachInput, readDrive, drainClicks, drainPressed, inside } from './input.js';
import { makeScenery, makeCamera, updateCamera, drawFrame } from './render.js';
import { ensureAudio, updateEngine, beep, fanfare, toggleMute } from './audio.js';
import { stageShot, stepWorld } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

/** The whole game in one object, so shots.js can stage it. */
const game = {
  track: buildTrack(),
  scenery: null,
  race: null,
  camera: makeCamera(),
  skids: [],
  particles: [],
  selected: 0,
  cars: PLAYER_CARS,
  startRect: { x: VIEW.width / 2 - 160, y: VIEW.height - 130, w: 320, h: 64 },
  screen: SCREEN_MENU,
  drive: { throttle: 0, brake: 0, steer: 0 },
  shotDrive: false,
  shotNow: 0,
  lastLight: -1,
  status: document.getElementById('status'),
  onRaceEvent: null,
  updateEffects,
};
game.scenery = makeScenery(game.track);

/** Start a race with the selected car. */
function startRace() {
  game.race = createRace(PLAYER_CARS[game.selected], RIVALS, game.track);
  game.race.countdownStart = performance.now();
  game.screen = SCREEN_COUNTDOWN;
  game.skids = [];
  game.particles = [];
  game.lastLight = -1;
  game.camera.x = game.race.player.x;
  game.camera.y = game.race.player.y;
  game.camera.zoom = 0.62;
}

/** Smoke puffs, dust and skid marks from the cars, one step. */
function updateEffects(dt) {
  for (const car of game.race.cars) {
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * car.length * 0.4;
      const by = car.y - Math.sin(car.angle) * car.length * 0.4;
      game.particles.push({ x: bx, y: by, r: 8, life: 0.7, max: 0.7, kind: 'smoke' });
      const px = car.x - Math.cos(car.angle) * car.length * 0.3;
      const py = car.y - Math.sin(car.angle) * car.length * 0.3;
      game.skids.push({ x1: px, y1: py, x2: px + Math.cos(car.angle) * 4, y2: py + Math.sin(car.angle) * 4, life: 1 });
    } else if (car.offTrack && Math.abs(car.speed) > 120) {
      game.particles.push({ x: car.x, y: car.y, r: 7, life: 0.5, max: 0.5, kind: 'dust' });
    }
  }
  for (const p of game.particles) p.life -= dt;
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.particles.length > 220) game.particles.splice(0, game.particles.length - 220);
  for (const s of game.skids) s.life -= dt * 0.05;
  game.skids = game.skids.filter((s) => s.life > 0);
  if (game.skids.length > 500) game.skids.splice(0, game.skids.length - 500);
}

game.onRaceEvent = (event, now) => {
  if (!event) return;
  if (event === 'go') beep(true);
  if (event === 'player-finish') fanfare();
};

/** Menu clicks and keys: pick a car, start the race. */
function handleMenu(clicks, pressed) {
  for (const c of clicks) {
    if (inside(c, game.startRect)) {
      ensureAudio();
      startRace();
      return;
    }
    game.cars.forEach((car, i) => {
      const rect = { x: 580, y: 250 + i * 118, w: 630, h: 104 };
      if (inside(c, rect)) game.selected = i;
    });
  }
  for (const code of pressed) {
    if (code === 'Digit1') game.selected = 0;
    if (code === 'Digit2') game.selected = 1;
    if (code === 'Digit3') game.selected = 2;
    if (code === 'Enter' || code === 'Space') {
      ensureAudio();
      startRace();
    }
  }
}

let last = performance.now();

/** One frame: input, rules, effects, sound, draw. */
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const clicks = drainClicks();
  const pressed = drainPressed();
  if (pressed.includes('KeyM')) toggleMute();
  if (game.screen === SCREEN_MENU) {
    handleMenu(clicks, pressed);
  } else if (game.race) {
    if (pressed.includes('KeyR')) startRace();
    if (game.race.screen === SCREEN_COUNTDOWN) {
      const light = countdownLight(now - game.race.countdownStart);
      if (light !== game.lastLight && light < 3) {
        beep(false);
        game.lastLight = light;
      }
    }
    game.drive = readDrive();
    const event = stepRace(game.race, game.track, game.drive, dt, now);
    game.onRaceEvent(event, now);
    updateCamera(game.camera, game.race.player, dt);
    updateEffects(dt);
    const racing = game.race.screen === SCREEN_RACING;
    updateEngine(Math.abs(game.race.player.speed) / game.race.player.spec.topSpeed, game.race.player.drifting, racing);
    game.status.textContent = racing
      ? `Lap ${game.race.player.lap} of 3, ${Math.round(Math.abs(game.race.player.speed) * 0.55)} kilometres per hour`
      : '';
  }
  drawFrame(ctx, game, now);
  requestAnimationFrame(frame);
}

attachInput(canvas);

/** Screenshot mode: stage one deterministic scene, draw it once, stop. */
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.shotDrive = true;
  const screen = stageShot(shot, game);
  game.screen = screen;
  drawFrame(ctx, game, game.shotNow || 0);
  document.title = `Sunset Coast Grand Prix — ${shot}`;
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
