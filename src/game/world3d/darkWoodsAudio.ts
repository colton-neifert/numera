/**
 * Run 214: procedural woods bed — owl hoots, wind, crickets, frogs.
 * Original synthesized sound only, played on the existing SFX bus, iPad-safe (few overlapping voices).
 */
import { getSfxBus } from "../music";

let windGain: GainNode | null = null;
let windSrc: AudioBufferSourceNode | null = null;
let lastHoot = 0;
let lastChirp = 0;
let lastFrog = 0;
let noise: AudioBuffer | null = null;

function buf(a: BaseAudioContext): AudioBuffer {
  if (noise && noise.sampleRate === a.sampleRate) return noise;
  const b = a.createBuffer(1, Math.floor(a.sampleRate * 1.2), a.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = v * 0.97 + (Math.random() * 2 - 1) * 0.03;
    d[i] = v;
  }
  noise = b;
  return b;
}

function ensureWind(a: AudioContext, out: AudioNode) {
  if (windGain) return;
  const src = a.createBufferSource();
  src.buffer = buf(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 280;
  f.Q.value = 0.7;
  const g = a.createGain();
  g.gain.value = 0.0001;
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start();
  windSrc = src;
  windGain = g;
}

function beep(a: AudioContext, out: AudioNode, t: number, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hoot(a: AudioContext, out: AudioNode) {
  const t = a.currentTime + 0.01;
  const f = 220 + Math.random() * 40;
  beep(a, out, t, f, f * 0.85, 0.22, 0.07, "sine");
  beep(a, out, t + 0.2, f * 0.92, f * 0.78, 0.28, 0.06, "sine");
}

function cricket(a: AudioContext, out: AudioNode) {
  const t = a.currentTime + 0.01;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) beep(a, out, t + i * 0.06, 6800, 5200, 0.04, 0.012, "square");
}

function frog(a: AudioContext, out: AudioNode) {
  const t = a.currentTime + 0.01;
  beep(a, out, t, 180, 90, 0.16, 0.05, "triangle");
  beep(a, out, t + 0.12, 140, 80, 0.2, 0.04, "sine");
}

/** Call from a woods useFrame with proximity 0..1. Safe no-op if audio is locked. */
export function stepWoodsAudio(near: number, dt: number, now: number) {
  const bus = getSfxBus();
  if (!bus) return;
  const a = bus.context as AudioContext;
  ensureWind(a, bus);
  if (windGain) {
    const target = 0.0001 + near * 0.035;
    const g = windGain.gain.value;
    windGain.gain.value = g + (target - g) * Math.min(1, dt * 2.2);
  }
  if (near < 0.08) return;
  if (now > lastHoot) {
    hoot(a, bus);
    lastHoot = now + 4.5 + Math.random() * 5.5;
  }
  if (now > lastChirp) {
    cricket(a, bus);
    lastChirp = now + 1.2 + Math.random() * 2.2;
  }
  if (now > lastFrog) {
    frog(a, bus);
    lastFrog = now + 3.5 + Math.random() * 5;
  }
}
