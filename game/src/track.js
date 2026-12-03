// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled into
// a dense polyline, with helpers to find where a car is on it, how far along
// it has travelled, and how sharp the road ahead is.

import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

/** Samples per spline segment: the polyline is this dense. */
const SAMPLES_PER_SEGMENT = 48;

/** Catmull-Rom interpolation of four points at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the sampled track: points around the loop, the heading of the road at
 * each point, the distance along the loop to each point, and the total length.
 */
export function buildTrack() {
  const pts = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = pts.length;
  const dist = new Float64Array(count + 1);
  for (let i = 1; i <= count; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % count];
    dist[i] = dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = dist[count];
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = pts[(i - 1 + count) % count];
    const b = pts[(i + 1) % count];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  return { points: pts, count, dist, length, heading, width: TRACK_WIDTH };
}

/**
 * Nearest sample to (x, y), searching a window around `hint` so a car that
 * moved one step cannot jump to the far side of the loop. Returns the sample
 * index, the distance off the centreline, and the distance along the loop.
 */
export function nearestOnTrack(track, x, y, hint) {
  const { points, count, dist } = track;
  let best = hint;
  let bestD2 = Infinity;
  const window = 60;
  for (let k = -window; k <= window; k += 1) {
    const i = (hint + k + count) % count;
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // If the hint was stale (a teleport, a reset), fall back to a full scan.
  if (bestD2 > (TRACK_WIDTH * 2) ** 2) {
    for (let i = 0; i < count; i += 1) {
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  return { index: best, offCentre: Math.sqrt(bestD2), along: dist[best] };
}

/** Point on the centreline `ahead` pixels past sample `index`. */
export function pointAhead(track, index, ahead) {
  const { points, count, dist, length } = track;
  let target = dist[index] + ahead;
  if (target >= length) target -= length;
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return points[lo % count];
}

/**
 * How much the road turns over the next `ahead` pixels, as a 0..1 sharpness:
 * 0 is straight, 1 is a hairpin. Braking zones read this.
 */
export function sharpnessAhead(track, index, ahead) {
  const h0 = track.heading[index];
  const h1 = track.heading[(index + Math.round(ahead / (track.length / track.count))) % track.count];
  let turn = Math.abs(h1 - h0);
  if (turn > Math.PI) turn = 2 * Math.PI - turn;
  return Math.min(1, turn / 1.1);
}

/** The start/finish line sits at sample 0: the first control point. */
export function startPose(track, slot, slotGap) {
  const i = (track.count - slot * 6) % track.count;
  const p = track.points[i];
  const h = track.heading[i];
  const nx = Math.cos(h + Math.PI / 2);
  const ny = Math.sin(h + Math.PI / 2);
  const side = slot % 2 === 0 ? 1 : -1;
  const row = Math.floor(slot / 2);
  return {
    x: p[0] + nx * side * 52 - Math.cos(h) * row * slotGap,
    y: p[1] + ny * side * 52 - Math.sin(h) * row * slotGap,
    angle: h,
  };
}
