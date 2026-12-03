// Sunset Coast Grand Prix — configuration: the track, the cars, the race.
// One job: every number the rest of the game tunes against lives here.

/** World size in pixels. The track loop lives inside this. */
export const WORLD = { width: 3600, height: 2400 };

/** How wide the asphalt is, in pixels. */
export const TRACK_WIDTH = 210;

/**
 * The circuit's control points, in world pixels, clockwise from the start
 * straight. The shape is the game's signature: a long beach straight, a
 * hairpin at the east end, S-curves up the coast, a sweeping top loop and a
 * tight chicane back down the west side.
 */
export const TRACK_POINTS = [
  [600, 1900], [1400, 1960], [2300, 1900], [2950, 1780],
  [3250, 1520], [3120, 1150], [2920, 860], [3120, 560],
  [2720, 340], [2100, 300], [1500, 360], [1020, 470],
  [660, 720], [520, 1120], [720, 1460], [560, 1720],
];

/** Laps in a race. */
export const LAPS = 3;

/** Cars the player can pick on the menu. Each plays differently. */
export const PLAYER_CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    tag: 'Balanced coupe',
    color: '#e63946',
    dark: '#8f1d27',
    topSpeed: 420,
    accel: 300,
    grip: 1.0,
    body: 'coupe',
  },
  {
    id: 'dart',
    name: 'Dart F1',
    tag: 'Open-wheeler · fastest, twitchiest',
    color: '#ffb703',
    dark: '#9a6d00',
    topSpeed: 470,
    accel: 250,
    grip: 0.9,
    body: 'formula',
  },
  {
    id: 'dune',
    name: 'Dune Buggy',
    tag: 'Grippy off-roader · slow on the straight',
    color: '#2a9d8f',
    dark: '#14524b',
    topSpeed: 370,
    accel: 340,
    grip: 1.14,
    body: 'buggy',
  },
];

/** The AI field: name, colour, body shape, skill (1.0 = quickest). */
export const RIVALS = [
  { name: 'Mira', color: '#7b2cbf', dark: '#47126b', topSpeed: 432, accel: 295, grip: 1.0, skill: 0.99, body: 'coupe' },
  { name: 'Kiko', color: '#f3722c', dark: '#8a3c10', topSpeed: 426, accel: 300, grip: 1.0, skill: 0.97, body: 'coupe' },
  { name: 'Rosa', color: '#ef476f', dark: '#8a1e3d', topSpeed: 420, accel: 298, grip: 1.01, skill: 0.96, body: 'formula' },
  { name: 'Bram', color: '#4361ee', dark: '#1d2f7a', topSpeed: 412, accel: 305, grip: 1.02, skill: 0.94, body: 'buggy' },
  { name: 'Sari', color: '#90be6d', dark: '#476b2a', topSpeed: 406, accel: 308, grip: 1.02, skill: 0.93, body: 'coupe' },
];

/** Physics tuning, shared by every car. */
export const PHYSICS = {
  /** Steering rate (radians per second) at full lock, scaled by grip. */
  steerRate: 2.6,
  /** How much steering fades as speed rises. */
  steerFade: 0.45,
  /** Drag: speed lost per second, proportional to speed. */
  drag: 0.22,
  /** Extra drag on grass/sand. */
  offTrackDrag: 1.5,
  /** Brake strength (px/s^2). */
  brake: 900,
  /** Reverse top speed (px/s). */
  reverseTop: 180,
  /** Speed (px/s) above which hard steering starts a drift. */
  driftSpeed: 260,
  /** 1 px/s of game speed reads as this many km/h on the dial. */
  kmh: 0.55,
};

/** Countdown lights: milliseconds each light stays on. */
export const COUNTDOWN_MS = 700;

/** Camera: base zoom, and how much it pulls back with speed. */
export const CAMERA = { baseZoom: 0.62, zoomOut: 0.00012, minZoom: 0.4 };

/** Canvas size the screenshots are taken at. */
export const VIEW = { width: 1280, height: 800 };
