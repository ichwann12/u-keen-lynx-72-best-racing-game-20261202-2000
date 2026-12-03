// Input: keyboard driving and mouse clicks. One job: turn keys and clicks
// into a drive command ({ throttle, brake, steer }) and menu actions.

/** Keys held down right now, by code. */
const held = new Set();

/** Clicks since the last read: { x, y } in canvas pixels. */
const clicks = [];

/** One-shot key presses since the last read, by code. */
const pressed = new Set();

/** Attach listeners to the window and canvas. */
export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.push({ x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) });
  });
}

/** The player's drive command from the keys held now. */
export function readDrive() {
  const up = held.has('ArrowUp') || held.has('KeyW');
  const down = held.has('ArrowDown') || held.has('KeyS');
  const left = held.has('ArrowLeft') || held.has('KeyA');
  const right = held.has('ArrowRight') || held.has('KeyD');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

/** Was `code` pressed since the last call to drainPressed? */
export function wasPressed(code) {
  return pressed.has(code);
}

/** Take and clear this frame's clicks. */
export function drainClicks() {
  return clicks.splice(0, clicks.length);
}

/** Take and clear this frame's one-shot presses. */
export function drainPressed() {
  const out = [...pressed];
  pressed.clear();
  return out;
}

/** Point-in-rectangle test for menu buttons. */
export function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
