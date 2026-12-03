// Sound, synthesised live with WebAudio: no audio files, nothing fetched.
// Engine hum follows speed, tyres hiss on a drift, lights beep, the finish
// plays a little fanfare. Everything is guarded: no gesture, no sound.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidSrc = null;
let skidGain = null;
let muted = false;

/** Create the context on the first user gesture; safe to call any time. */
export function ensureAudio() {
  try {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = noise;
    skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
  } catch {
    ctx = null;
  }
}

/** Engine pitch and volume follow the player's speed; skid hisses on drift. */
export function updateEngine(speed01, drifting, racing) {
  if (!ctx || muted) return;
  try {
    const target = racing ? 0.05 + speed01 * 0.06 : 0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, ctx.currentTime, 0.08);
    skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, ctx.currentTime, 0.05);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

/** A short beep: countdown lights (low) and GO (high). */
export function beep(high) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = high ? 880 : 440;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    // Ignore.
  }
}

/** Three rising notes for the finish. */
export function fanfare() {
  if (!ctx || muted) return;
  try {
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.13;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  } catch {
    // Ignore.
  }
}

/** Toggle mute; returns the new state. */
export function toggleMute() {
  muted = !muted;
  if (muted && engineGain) {
    try {
      engineGain.gain.value = 0;
      skidGain.gain.value = 0;
    } catch {
      // Ignore.
    }
  }
  return muted;
}

/** Is sound muted? */
export function isMuted() {
  return muted;
}
