// Cars: arcade physics and the AI drivers. A car is a point with a heading
// and a speed; steering, grip, drift and off-track drag make corners reward
// braking early, and the AI field stays close with a gentle rubber band.

import { PHYSICS } from './config.js';
import { nearestOnTrack, pointAhead, sharpnessAhead } from './track.js';

/** Car body footprint, in pixels: length and width. */
const BODY_SIZE = { coupe: [46, 24], formula: [50, 22], buggy: [44, 26] };

/** Create a car from a spec (a PLAYER_CARS or RIVALS entry). */
export function makeCar(spec, isPlayer) {
  const [length, width] = BODY_SIZE[spec.body] || BODY_SIZE.coupe;
  return {
    spec,
    isPlayer: !!isPlayer,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    trackIndex: 0,
    along: 0,
    offCentre: 0,
    offTrack: false,
    drifting: false,
    lap: 1,
    started: false,
    progress: 0,
    finished: false,
    finishTime: 0,
    lastLapTime: 0,
    bestLapTime: 0,
    lapStartTime: 0,
    length,
    width,
    smoke: 0,
  };
}

/** Wrap an angle into [-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * One physics step. `drive` is { throttle 0..1, brake 0..1, steer -1..1 }.
 * Returns nothing; the car is mutated in place.
 */
export function stepCar(car, drive, track, dt) {
  const top = car.spec.topSpeed;
  const grip = car.spec.grip;
  if (drive.throttle > 0) {
    car.speed += car.spec.accel * drive.throttle * dt * (1 - Math.max(0, car.speed) / (top * 1.15));
  }
  if (drive.brake > 0) {
    car.speed -= PHYSICS.brake * drive.brake * dt;
    if (car.speed < -PHYSICS.reverseTop) car.speed = -PHYSICS.reverseTop;
  }
  car.speed -= car.speed * PHYSICS.drag * dt;
  if (car.offTrack) car.speed -= car.speed * PHYSICS.offTrackDrag * dt;

  const steerAuthority = 1 - (PHYSICS.steerFade * Math.min(1, Math.abs(car.speed) / top));
  const targetSteer = drive.steer * PHYSICS.steerRate * grip * steerAuthority;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 8);
  car.angle += car.steer * dt * Math.sign(car.speed || 1) * Math.min(1, Math.abs(car.speed) / 120);

  car.drifting = Math.abs(car.steer) > 1.5 && Math.abs(car.speed) > PHYSICS.driftSpeed;
  if (car.drifting) {
    car.speed -= car.speed * 0.12 * dt;
    car.smoke = 1;
  } else {
    car.smoke = Math.max(0, car.smoke - dt * 3);
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.along = near.along;
  car.offCentre = near.offCentre;
  car.offTrack = near.offCentre > track.width / 2 + 6;
}

/**
 * Drive the racing line: steer toward a point ahead on the centreline, brake
 * when the road ahead is sharp and the car is too fast for it. `skill` scales
 * the AI's cornering speed; the player autopilot (screenshots) uses 1.0.
 */
export function autopilotDrive(car, track, skill) {
  const look = 90 + Math.abs(car.speed) * 0.45;
  const target = pointAhead(track, car.trackIndex, look);
  const want = Math.atan2(target[1] - car.y, target[0] - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(want, car.angle) * 2.2));
  const sharp = sharpnessAhead(track, car.trackIndex, 320);
  const cornerSpeed = car.spec.topSpeed * (1 - 0.62 * sharp) * skill;
  const brake = car.speed > cornerSpeed ? 1 : 0;
  return { throttle: brake ? 0 : 1, brake, steer };
}

/**
 * The AI field's rubber band: a rival far behind the player gains a little
 * top speed, one far ahead loses a little, so the field stays close for a
 * whole race without ever feeling glued on.
 */
export function rubberBand(car, playerProgress, trackLength) {
  const gap = playerProgress - car.progress;
  if (gap > trackLength * 0.5) return 1.06;
  if (gap < -trackLength * 0.5) return 0.95;
  return 1;
}
