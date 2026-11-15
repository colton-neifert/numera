/**
 * Run 216: procedural roar, fire whoosh, and funny little mumble sounds for Onyx.
 * Original synthesized sound only, on the existing SFX bus. No-op if audio is locked. iPad-safe (few voices).
 */
import { getSfxBus } from "../music";

function beep(
  a: AudioContext, out: AudioNode, t: number,
  f0: number, f1: number, dur: number, gain: number, type: OscillatorType = "sine",
) {
  const o = a.createOscillator();
  const g = a.createGain();
  const f = a.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  f.type = "lowpass";
  f.frequency.value = Math.max(f0, f1) * 2.2;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f);
  f.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBuf(a: BaseAudioContext): AudioBuffer {
  const b = a.createBuffer(1, Math.floor(a.sampleRate * 0.9), a.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = v * 0.94 + (Math.random() * 2 - 1) * 0.06;
    d[i] = v;
  }
  return b;
}

/** Deep rumbly roar — low, long, not a scream. */
export function playOnyxRoar() {
  const bus = getSfxBus();
  if (!bus) return;
  const a = bus.context as AudioContext;
  const t = a.currentTime + 0.01;
  beep(a, bus, t, 72, 38, 1.15, 0.28, "sawtooth");
  beep(a, bus, t + 0.08, 54, 28, 1.35, 0.22, "triangle");
  beep(a, bus, t + 0.35, 96, 44, 0.7, 0.12, "sine");
  const src = a.createBufferSource();
  src.buffer = noiseBuf(a);
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 90;
  f.Q.value = 0.8;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.2, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(t);
  src.stop(t + 1.55);
}

/** A short whoosh as dark fire goes into the sky. */
export function playOnyxFire() {
  const bus = getSfxBus();
  if (!bus) return;
  const a = bus.context as AudioContext;
  const t = a.currentTime + 0.01;
  const src = a.createBufferSource();
  src.buffer = noiseBuf(a);
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(400, t);
  f.frequency.exponentialRampToValueAtTime(140, t + 1.1);
  f.Q.value = 0.7;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.16, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(t);
  src.stop(t + 1.45);
  beep(a, bus, t + 0.05, 180, 70, 0.8, 0.05, "sine");
}

/** Funny little mumble — a few low soft notes, not real words. */
export function playOnyxMumble() {
  const bus = getSfxBus();
  if (!bus) return;
  const a = bus.context as AudioContext;
  const t = a.currentTime + 0.01;
  const notes = [160, 140, 180, 120, 150];
  notes.forEach((f, i) => {
    const wob = f * (0.92 + Math.random() * 0.16);
    beep(a, bus, t + i * 0.09, wob, wob * 0.8, 0.11, 0.035, i % 2 ? "triangle" : "sine");
  });
}
