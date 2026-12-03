// Staged screenshots: ?shot=menu|start|race|finish plays the real rules
// forward from a fresh race for a fixed number of steps, steered by the same
// autopilot the AI uses, so each frame is what a real game looks like and
// the same seed always gives the same frame.

import { COUNTDOWN_MS, PLAYER_CARS, RIVALS } from './config.js';
import { createRace, stepRace, SCREEN_MENU, SCREEN_RACING, SCREEN_FINISHED } from './race.js';
import { autopilotDrive } from './cars.js';
import { updateCamera } from './render.js';

const STEP = 1 / 60;
/** Race seconds simulated before the mid-race shot is taken. */
const RACE_SHOT_SECONDS = 33;
/** Race seconds for the second action shot, in the S-curves. */
const RACE2_SHOT_SECONDS = 42;
/** Upper bound on simulated seconds before the finish shot gives up. */
const FINISH_LIMIT_SECONDS = 300;

/**
 * Advance the world one fixed step: race logic, camera, and the particle
 * and skid effects the game object owns.
 */
export function stepWorld(game, dt, now) {
  const drive = game.shotDrive
    ? autopilotDrive(game.race.player, game.track, 1.0)
    : game.drive;
  const event = stepRace(game.race, game.track, drive, dt, now);
  game.onRaceEvent?.(event, now);
  updateCamera(game.camera, game.race.player, dt);
  game.updateEffects(dt);
}

/**
 * Set `game` to the named scene and return the screen to draw. Any other
 * name is the menu.
 */
export function stageShot(name, game) {
  game.selected = 1;
  if (name !== 'start' && name !== 'race' && name !== 'race2' && name !== 'finish') {
    game.race = null;
    game.screen = SCREEN_MENU;
    return SCREEN_MENU;
  }
  const spec = PLAYER_CARS[1];
  game.race = createRace(spec, RIVALS, game.track);
  game.race.countdownStart = 0;
  game.shotDrive = true;
  let now = 0;
  if (name === 'start') {
    // Sit on the grid with the third light lit.
    now = COUNTDOWN_MS * 2 + COUNTDOWN_MS / 2;
    game.race.countdownStart = 0;
    updateCamera(game.camera, game.race.player, 1);
    game.camera.x = game.race.player.x;
    game.camera.y = game.race.player.y;
    game.screen = game.race.screen;
    game.shotNow = now;
    return game.race.screen;
  }
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : name === 'race2' ? RACE2_SHOT_SECONDS : RACE_SHOT_SECONDS;
  for (let t = 0; t < limit; t += STEP) {
    now = t * 1000;
    stepWorld(game, STEP, now);
    if (name === 'finish' && game.race.screen === SCREEN_FINISHED) break;
  }
  if (name === 'race' || name === 'race2') {
    // Freeze mid-race: the screen stays racing, the frame is live action.
    game.race.screen = SCREEN_RACING;
  }
  game.screen = game.race.screen;
  game.shotNow = now;
  return game.race.screen;
}
