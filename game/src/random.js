// Seeded random numbers, so a staged screenshot always looks the same.
// mulberry32: small, fast, deterministic for a given seed.

/** Returns a function that yields a deterministic stream in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `items` using `rand`. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}
