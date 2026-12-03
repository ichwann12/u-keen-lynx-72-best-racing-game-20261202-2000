// The race: screens, countdown, laps, positions and times. One job: know
// what phase the game is in and who is where in the race.

import { COUNTDOWN_MS, LAPS } from './config.js';
import { makeCar, stepCar, autopilotDrive, rubberBand } from './cars.js';
import { startPose } from './track.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACING = 'racing';
export const SCREEN_FINISHED = 'finished';

/** A fresh race: the player plus five rivals on the grid, last on the grid. */
export function createRace(playerSpec, rivalSpecs, track) {
  const cars = [];
  const all = [{ spec: playerSpec, player: true }, ...rivalSpecs.map((spec) => ({ spec, player: false }))];
  // Player starts at the back of the grid: the fight through the field is the race.
  const order = [...all.slice(1), all[0]];
  order.forEach((entry, slot) => {
    const car = makeCar(entry.spec, entry.player);
    const pose = startPose(track, slot, 70);
    car.x = pose.x;
    car.y = pose.y;
    car.angle = pose.angle;
    car.trackIndex = 0;
    car.lapStartTime = 0;
    cars.push(car);
  });
  return {
    cars,
    player: cars.find((c) => c.isPlayer),
    screen: SCREEN_COUNTDOWN,
    countdownStart: 0,
    raceStartTime: 0,
    raceTime: 0,
    results: [],
    message: '',
    messageUntil: 0,
  };
}

/** Which countdown light is lit (0..2), or 3 for GO, from elapsed ms. */
export function countdownLight(elapsedMs) {
  if (elapsedMs < COUNTDOWN_MS) return 0;
  if (elapsedMs < COUNTDOWN_MS * 2) return 1;
  if (elapsedMs < COUNTDOWN_MS * 3) return 2;
  return 3;
}

/** Rank the cars by race progress: laps done, then distance along the lap. */
export function rankCars(race, track) {
  const scored = race.cars.map((car) => ({
    car,
    score: (car.finished ? 100 : car.lap - 1) * track.length + car.along,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.car);
}

/** Position of `car` in the field, 1-based. */
export function positionOf(race, track, car) {
  return rankCars(race, track).indexOf(car) + 1;
}

/** Note a lap crossing for one car; returns 'lap' | 'finish' | null. */
function crossLine(car, race, now) {
  if (car.finished) return null;
  if (car.lap >= LAPS) {
    car.finished = true;
    car.finishTime = now - race.raceStartTime;
    race.results.push(car);
    return 'finish';
  }
  const lapTime = now - car.lapStartTime;
  car.lastLapTime = lapTime;
  if (!car.bestLapTime || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
  car.lap += 1;
  car.lapStartTime = now;
  return 'lap';
}

/**
 * Advance the race one step. `drive` is the player's input; rivals drive
 * themselves. `now` is milliseconds on the race clock. Returns an event
 * string the renderer or audio can react to, or null.
 */
export function stepRace(race, track, drive, dt, now) {
  if (race.screen === SCREEN_COUNTDOWN) {
    const light = countdownLight(now - race.countdownStart);
    if (light >= 3) {
      race.screen = SCREEN_RACING;
      race.raceStartTime = now;
      for (const car of race.cars) car.lapStartTime = now;
      return 'go';
    }
    return null;
  }
  if (race.screen !== SCREEN_RACING) return null;
  race.raceTime = now - race.raceStartTime;
  let event = null;
  const playerProgress = (race.player.lap - 1) * track.length + race.player.along;
  for (const car of race.cars) {
    const before = car.along;
    const beforeLap = car.lap;
    if (car.isPlayer) {
      stepCar(car, drive, track, dt);
    } else {
      const boost = rubberBand(car, playerProgress, track.length);
      const d = autopilotDrive(car, track, car.spec.skill * boost);
      // AI top speed is tempered by its rubber band through the drive.
      const savedTop = car.spec.topSpeed;
      car.spec.topSpeed = savedTop * boost;
      stepCar(car, d, track, dt);
      car.spec.topSpeed = savedTop;
    }
    // Crossing the line: along wrapped from near the end back to the start.
    // The first crossing after the start only starts lap 1's clock: the cars
    // sit just behind the line on the grid, so it is not a lap completed.
    if (before > track.length * 0.85 && car.along < track.length * 0.15 && car.lap === beforeLap) {
      if (!car.started) {
        car.started = true;
        car.lapStartTime = now;
      } else {
        const ev = crossLine(car, race, now);
        if (car.isPlayer) {
          event = ev;
          if (ev === 'lap') {
            race.message = car.lap > LAPS ? '' : car.lap === LAPS ? 'FINAL LAP' : `LAP ${car.lap}`;
            race.messageUntil = now + 1800;
          }
        }
      }
    }
  }
  if (race.player.finished && race.screen === SCREEN_RACING) {
    race.screen = SCREEN_FINISHED;
    event = 'player-finish';
  }
  return event;
}

/** Format milliseconds as M:SS.mmm. */
export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}
