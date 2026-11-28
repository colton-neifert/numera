/**
 * Footstep / hoof / landing / bow / menu voices as small Web Audio graphs that work on any (Offline)AudioContext.
 * Noise comes from a few shared, pre-made buffers (no per-sound allocation); every voice disconnects on `ended`.
 */
import { stepVoice, type StepVoice, type Surface } from "./sfxSched";

const bufs = new WeakMap<BaseAudioContext, AudioBuffer[]>();
/** Three 0.5 s white-noise buffers per context; voices pick one and a random offset into it. */
function noiseBufs(a: BaseAudioContext): AudioBuffer[] {
  let b = bufs.get(a);
  if (b) return b;
  b = [];
  for (let n = 0; n < 3; n++) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * 0.5), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    b.push(buf);
  }
  bufs.set(a, b);
  return b;
}
function done(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
  src.onended = () => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* gone */
      }
    }
  };
}
/** Filtered noise burst with a fast attack and exponential decay. */
export function burst(a: BaseAudioContext, out: AudioNode, t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 0.8, lp = 0) {
  const pool = noiseBufs(a);
  const src = a.createBufferSource();
  src.buffer = pool[Math.floor(Math.random() * pool.length)];
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  g.gain.value = 0;
  g.gain.value = 0; // silent until its envelope starts (default gain is 1)
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.setTargetAtTime(0.0001, t + 0.006, dur / 3.2);
  src.connect(f);
  let last: AudioNode = f;
  const nodes: AudioNode[] = [src, f, g];
  if (lp > 0) {
    const l = a.createBiquadFilter();
    l.type = "lowpass";
    l.frequency.value = lp;
    f.connect(l);
    last = l;
    nodes.push(l);
  }
  last.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.3);
  src.stop(t + dur + 0.08);
  done(src, nodes);
}
export function thump(a: BaseAudioContext, out: AudioNode, t: number, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = a.createOscillator();
  const g = a.createGain();
  g.gain.value = 0;
  g.gain.value = 0; // silent until its envelope starts (default gain is 1)
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.setTargetAtTime(0.0001, t + 0.006, dur / 3);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.08);
  done(o, [o, g]);
}

export function footstep(a: BaseAudioContext, out: AudioNode, t: number, kind: Surface, intensity = 1, sv: StepVoice = stepVoice(kind, intensity)) {
  burst(a, out, t, sv.dur, sv.gain, "bandpass", sv.bp, sv.q, sv.lp);
  if (sv.grit > 0) burst(a, out, t + 0.012, sv.dur * 0.6, sv.gain * sv.grit, "highpass", sv.lp * 0.8, 0.5);
  if (sv.thump > 0) thump(a, out, t, 130 + Math.random() * 30, 60, 0.07, sv.thump);
  if (sv.scuff > 0) burst(a, out, t + sv.dur * 0.7, 0.05, sv.gain * sv.scuff, "bandpass", sv.bp * 1.8, 1.1);
  for (let i = 0; i < sv.crunch; i++) burst(a, out, t + 0.02 + i * (0.018 + Math.random() * 0.012), 0.025, sv.gain * 0.45, "bandpass", 2400 + Math.random() * 1400, 1.2);
  if (sv.splash) {
    burst(a, out, t + 0.01, 0.22, sv.gain * 0.8, "bandpass", 1300 + Math.random() * 500, 0.6);
    burst(a, out, t + 0.06, 0.16, sv.gain * 0.4, "highpass", 3000, 0.5);
  }
}
export function landing(a: BaseAudioContext, out: AudioNode, t: number, kind: Surface, intensity: number) {
  const sv = stepVoice(kind, intensity);
  footstep(a, out, t, kind, intensity, { ...sv, dur: sv.dur * 1.6, gain: Math.min(0.18, sv.gain * 1.4), scuff: 0 });
  thump(a, out, t, 110, 45, 0.12 + 0.06 * intensity, Math.min(0.06, 0.025 * intensity));
  if (intensity > 0.9) burst(a, out, t + 0.03, 0.18, 0.012 * intensity, "lowpass", 400, 0.5);
}
export function hoof(a: BaseAudioContext, out: AudioNode, t: number, kind: Surface, accent = 1) {
  const g = Math.min(1.3, accent);
  if (kind === "water") {
    burst(a, out, t, 0.2, 0.03 * g, "bandpass", 900 + Math.random() * 400, 0.6);
    return;
  }
  const hard = kind === "stone" || kind === "dungeon" || kind === "wood";
  thump(a, out, t, hard ? 190 : 120 + Math.random() * 20, hard ? 90 : 55, 0.06, 0.05 * g, "triangle");
  burst(a, out, t, hard ? 0.05 : 0.08, (hard ? 0.05 : 0.04) * g, "bandpass", hard ? 1900 + Math.random() * 500 : 420 + Math.random() * 120, hard ? 1.6 : 0.9);
  if (hard) burst(a, out, t + 0.008, 0.03, 0.02 * g, "highpass", 4200, 0.7);
  else if (kind === "snow") burst(a, out, t + 0.02, 0.06, 0.02 * g, "bandpass", 2600, 1);
  else burst(a, out, t + 0.01, 0.06, 0.012 * g, "highpass", 2400, 0.5);
}
export function swingWhoosh(a: BaseAudioContext, out: AudioNode, t: number, strength = 1) {
  const pool = noiseBufs(a);
  const src = a.createBufferSource();
  src.buffer = pool[0];
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(2600 * (0.9 + Math.random() * 0.2), t + 0.09);
  f.frequency.exponentialRampToValueAtTime(700, t + 0.2);
  const g = a.createGain();
  g.gain.value = 0;
  g.gain.value = 0; // silent until its envelope starts (default gain is 1)
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.045 * strength, t + 0.07);
  g.gain.setTargetAtTime(0.0001, t + 0.1, 0.05);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.2);
  src.stop(t + 0.32);
  done(src, [src, f, g]);
}
export function shieldClang(a: BaseAudioContext, out: AudioNode, t: number) {
  for (const [fr, gn] of [[620, 0.03], [1490, 0.018], [2310, 0.01]] as [number, number][]) {
    const o = a.createOscillator();
    const g = a.createGain();
    g.gain.value = 0;
    g.gain.value = 0; // silent until its envelope starts (default gain is 1)
    o.type = "sine";
    o.frequency.value = fr * (0.97 + Math.random() * 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gn, t + 0.003);
    g.gain.setTargetAtTime(0.0001, t + 0.005, 0.09);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.5);
    done(o, [o, g]);
  }
  burst(a, out, t, 0.05, 0.03, "highpass", 3000, 0.6);
}
export function bowDraw(a: BaseAudioContext, out: AudioNode, t: number) {
  // Wood creak: a few rising, rough, band-passed ticks.
  for (let i = 0; i < 6; i++) burst(a, out, t + i * 0.045, 0.04, 0.012 + i * 0.002, "bandpass", 380 + i * 60 + Math.random() * 40, 6);
  burst(a, out, t, 0.32, 0.006, "bandpass", 1800, 2);
}
/** Run 338 AIR_SLOWMO: time slows. A soft low whoosh falling away, with a muffled thump underneath. */
export function slowIn(a: BaseAudioContext, out: AudioNode, t: number) {
  const pool = noiseBufs(a);
  const src = a.createBufferSource();
  src.buffer = pool[0];
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(2200, t);
  f.frequency.exponentialRampToValueAtTime(260, t + 0.42);
  const g = a.createGain();
  g.gain.value = 0; // silent until its envelope starts (default gain is 1)
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.08);
  g.gain.setTargetAtTime(0.0001, t + 0.16, 0.12);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.2);
  src.stop(t + 0.7);
  done(src, [src, f, g]);
  thump(a, out, t, 150, 48, 0.36, 0.05, "sine");
}
/** Run 338 AIR_SLOWMO: time snaps back. The same whoosh, rising and a bit quicker. */
export function slowOut(a: BaseAudioContext, out: AudioNode, t: number) {
  const pool = noiseBufs(a);
  const src = a.createBufferSource();
  src.buffer = pool[0];
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(260, t);
  f.frequency.exponentialRampToValueAtTime(2400, t + 0.24);
  const g = a.createGain();
  g.gain.value = 0; // silent until its envelope starts (default gain is 1)
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.04, t + 0.1);
  g.gain.setTargetAtTime(0.0001, t + 0.14, 0.07);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.2);
  src.stop(t + 0.5);
  done(src, [src, f, g]);
  thump(a, out, t + 0.06, 70, 160, 0.16, 0.03, "sine");
}
export function arrowRelease(a: BaseAudioContext, out: AudioNode, t: number) {
  thump(a, out, t, 210, 120, 0.09, 0.03, "triangle");
  swingWhoosh(a, out, t + 0.01, 0.55);
}
export function menuMove(a: BaseAudioContext, out: AudioNode, t: number) {
  thump(a, out, t, 1500, 1300, 0.03, 0.014, "triangle");
}
export function menuSelect(a: BaseAudioContext, out: AudioNode, t: number) {
  thump(a, out, t, 880, 880, 0.08, 0.018, "triangle");
  thump(a, out, t + 0.06, 1320, 1320, 0.12, 0.014, "sine");
}

/** Climbing: a hand grip (cloth/leather rub) and a soft creak of the ladder/vine. */
export function climbGrip(a: BaseAudioContext, out: AudioNode, t: number, wood = true) {
  burst(a, out, t, 0.09, 0.05, "bandpass", 1100 + Math.random() * 500, 1.2);
  if (wood) for (let i = 0; i < 3; i++) burst(a, out, t + 0.03 + i * 0.03, 0.03, 0.02, "bandpass", 420 + i * 70 + Math.random() * 40, 6);
  else burst(a, out, t + 0.02, 0.12, 0.025, "highpass", 2600, 0.6);
}
/** Blade meets body/armour: a bright crack, a thick body thump and a short metallic tail. */
export function swordImpact(a: BaseAudioContext, out: AudioNode, t: number, heavy = false) {
  const k = heavy ? 1.3 : 1;
  burst(a, out, t, 0.04, 0.06 * k, "highpass", 2800, 0.7);
  thump(a, out, t, 180, 55, 0.14, 0.07 * k);
  burst(a, out, t + 0.005, 0.1, 0.05 * k, "bandpass", 700, 0.9);
  for (const f of [1870, 2930]) thump(a, out, t + 0.004, f * (0.97 + Math.random() * 0.06), f * 0.98, 0.18, 0.006 * k, "sine");
}
/** Pickup: a quick rising two-note pluck with sparkle. */
export function pickup(a: BaseAudioContext, out: AudioNode, t: number) {
  thump(a, out, t, 1046, 1046, 0.12, 0.03, "triangle");
  thump(a, out, t + 0.07, 1568, 1568, 0.2, 0.026, "triangle");
  burst(a, out, t + 0.07, 0.18, 0.008, "highpass", 6000, 0.5);
}
/** Chest lid: wooden creak up, a latch clack, then a low thunk as it settles open. */
export function chestLid(a: BaseAudioContext, out: AudioNode, t: number) {
  for (let i = 0; i < 8; i++) burst(a, out, t + i * 0.04, 0.045, 0.012 + i * 0.002, "bandpass", 300 + i * 45 + Math.random() * 30, 7);
  burst(a, out, t + 0.36, 0.03, 0.05, "bandpass", 2400, 2);
  thump(a, out, t + 0.4, 150, 70, 0.16, 0.05);
}

/**
 * Run 158 SWING_YELL (Payton's combat brief 5): a short, young "hya!" on sword swings, original and synthesized: a
 * breathy "h" (filtered noise) into a vowel made from a gliding sawtooth through two formant band-passes ("ah"),
 * with a little vibrato. Kept quiet (peak ~0.035 on the sfx bus) and only ~0.2 s, so it is iPad-light.
 * kind: 0..2 cut variants (pitch/length), 3 = the big spin/jump cry.
 */
export function kidYell(a: BaseAudioContext, out: AudioNode, t: number, kind = 0) {
  const big = kind === 3;
  const f0 = (big ? 360 : [330, 365, 300][kind] ?? 330) * (0.96 + Math.random() * 0.08);
  const len = big ? 0.42 : [0.17, 0.14, 0.21][kind] ?? 0.17;
  const peak = big ? 0.042 : 0.032;
  // the breathy onset
  const pool = noiseBufs(a);
  const n = a.createBufferSource();
  n.buffer = pool[0];
  const nf = a.createBiquadFilter();
  nf.type = "bandpass";
  nf.frequency.value = 1700;
  nf.Q.value = 0.8;
  const ng = a.createGain();
  ng.gain.value = 0;
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.linearRampToValueAtTime(peak * 0.55, t + 0.015);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  n.connect(nf);
  nf.connect(ng);
  ng.connect(out);
  n.start(t, Math.random() * 0.3);
  n.stop(t + 0.1);
  done(n, [n, nf, ng]);
  // the vowel
  const v0 = t + 0.035;
  const o = a.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(f0 * 0.92, v0);
  o.frequency.linearRampToValueAtTime(f0 * (big ? 1.18 : 1.1), v0 + len * 0.3);
  o.frequency.linearRampToValueAtTime(f0 * (big ? 0.9 : 0.82), v0 + len);
  const vib = a.createOscillator();
  vib.frequency.value = 7;
  const vg = a.createGain();
  vg.gain.value = f0 * 0.02;
  vib.connect(vg);
  vg.connect(o.frequency);
  const g = a.createGain();
  g.gain.value = 0;
  g.gain.setValueAtTime(0.0001, v0);
  g.gain.linearRampToValueAtTime(peak, v0 + 0.025);
  g.gain.setValueAtTime(peak * 0.85, v0 + len * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, v0 + len);
  const nodes: AudioNode[] = [o, vib, vg, g];
  for (const [fr, q, amt] of [[820, 5, 1], [1300, 6, 0.55], [2700, 7, 0.18]] as [number, number, number][]) {
    const f = a.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(fr * 0.85, v0);
    f.frequency.linearRampToValueAtTime(fr, v0 + 0.05);
    f.Q.value = q;
    const fg = a.createGain();
    fg.gain.value = amt * 2.2;
    o.connect(f);
    f.connect(fg);
    fg.connect(g);
    nodes.push(f, fg);
  }
  g.connect(out);
  o.start(v0);
  vib.start(v0);
  o.stop(v0 + len + 0.05);
  vib.stop(v0 + len + 0.05);
  done(o, nodes);
}
