// Tiny WebAudio sound effects — no audio assets to bundle or license.
import { getSettings } from './store';

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (!getSettings().sound) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(); const g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sounds = {
  move() { tone(220, 0.09, 'triangle', 0.18, 0, 140); },
  capture() { tone(160, 0.14, 'triangle', 0.22, 0, 80); tone(320, 0.08, 'sine', 0.1, 0.02, 180); },
  check() { tone(660, 0.1, 'sine', 0.14); tone(880, 0.14, 'sine', 0.14, 0.09); },
  castle() { tone(200, 0.08, 'triangle', 0.16); tone(240, 0.1, 'triangle', 0.16, 0.09, 160); },
  illegal() { tone(140, 0.16, 'square', 0.07, 0, 110); },
  start() { tone(440, 0.09, 'sine', 0.12); tone(660, 0.12, 'sine', 0.12, 0.08); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.14, i * 0.11)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, 'sine', 0.12, i * 0.12)); },
  success() { tone(880, 0.1, 'sine', 0.12); tone(1174, 0.16, 'sine', 0.12, 0.08); },
};
