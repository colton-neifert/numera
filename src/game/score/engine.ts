/**
 * Score engine: small Web Audio instruments + a lookahead scheduler with equal-power crossfades.
 * Every voice disconnects its nodes when it ends, so the live node count stays flat over a long session.
 */
import { curve, fadeSeconds, midiHz, theme, type Ev, type ThemeId } from "./score";

type Ctx = BaseAudioContext;
let noise: AudioBuffer | null = null;
let noiseCtx: Ctx | null = null;
function noiseBuf(a: Ctx) {
  if (noise && noiseCtx === a) return noise;
  noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseCtx = a;
  return noise;
}

/** Release all nodes of a voice once its last source ends. */
function tidy(src: AudioScheduledSourceNode, nodes: AudioNode[], live?: Set<AudioScheduledSourceNode>, others: AudioScheduledSourceNode[] = []) {
  live?.add(src);
  for (const o of others) live?.add(o);
  src.onended = () => {
    live?.delete(src);
    for (const o of others) live?.delete(o);
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* gone */
      }
    }
  };
}
function env(g: GainNode, t: number, peak: number, a: number, d: number, sustain: number, end: number, r: number) {
  const p = g.gain;
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.setTargetAtTime(peak * sustain, t + a, d);
  p.setValueAtTime(peak * sustain, Math.max(t + a, end));
  p.setTargetAtTime(0.0001, Math.max(t + a, end), r);
}

/** Play one event; returns nothing. `live` collects running sources for hard stops. */
export function voice(a: Ctx, out: AudioNode, e: Ev, t: number, beat: number, gain: number, live?: Set<AudioScheduledSourceNode>) {
  const d = Math.max(0.08, e.d * beat);
  const f = midiHz(e.midi);
  const v = e.v * gain;
  const end = t + d;
  switch (e.inst) {
    case "flute": {
      const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
      g.gain.value = 0;
      const br = a.createBufferSource(), bp = a.createBiquadFilter(), bg = a.createGain();
      bg.gain.value = 0;
      o.type = "sine"; o.frequency.value = f;
      lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, d));
      lfo.connect(lg); lg.connect(o.frequency);
      env(g, t, v * 0.16, 0.06, 0.3, 0.85, end, 0.08);
      br.buffer = noiseBuf(a); br.loop = true; bp.type = "bandpass"; bp.frequency.value = f * 2; bp.Q.value = 2.5;
      bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(v * 0.03, t + 0.04); bg.gain.setTargetAtTime(v * 0.008, t + 0.05, 0.08); bg.gain.setTargetAtTime(0.0001, end, 0.05);
      o.connect(g); br.connect(bp); bp.connect(bg); bg.connect(g); g.connect(out);
      const stop = end + 0.5;
      o.start(t); lfo.start(t); br.start(t); o.stop(stop); lfo.stop(stop); br.stop(stop);
      tidy(o, [o, g, lfo, lg, br, bp, bg], live, [lfo, br]);
      return;
    }
    case "pluck":
    case "harp": {
      const o = a.createOscillator(), lp = a.createBiquadFilter(), g = a.createGain();
      g.gain.value = 0;
      const harp = e.inst === "harp";
      o.type = harp ? "triangle" : "sawtooth"; o.frequency.value = f;
      lp.type = "lowpass"; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(Math.min(9000, f * (harp ? 6 : 8)), t);
      lp.frequency.setTargetAtTime(f * 1.2, t + 0.005, harp ? 0.35 : 0.12);
      const tail = harp ? 1.4 : 0.45;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (harp ? 0.14 : 0.1), t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, tail / 3);
      o.connect(lp); lp.connect(g); g.connect(out);
      o.start(t); o.stop(t + tail + 0.1);
      tidy(o, [o, lp, g], live);
      return;
    }
    case "bell":
    case "piano": {
      const c = a.createOscillator(), m = a.createOscillator(), mg = a.createGain(), g = a.createGain();
      g.gain.value = 0;
      const bell = e.inst === "bell";
      c.type = "sine"; m.type = "sine"; c.frequency.value = f; m.frequency.value = f * (bell ? 3.5 : 1);
      mg.gain.setValueAtTime(f * (bell ? 2.2 : 1.4), t); mg.gain.setTargetAtTime(f * 0.15, t, bell ? 0.6 : 0.25);
      const tail = bell ? 2.4 : Math.min(2, d + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.13, t + 0.005); g.gain.setTargetAtTime(0.0001, t + 0.01, tail / 3.5);
      m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(out);
      c.start(t); m.start(t); c.stop(t + tail + 0.1); m.stop(t + tail + 0.1);
      tidy(c, [c, m, mg, g], live, [m]);
      return;
    }
    case "pad":
    case "strings": {
      const o1 = a.createOscillator(), o2 = a.createOscillator(), lp = a.createBiquadFilter(), g = a.createGain();
      g.gain.value = 0;
      o1.type = "sawtooth"; o2.type = "sawtooth"; o1.frequency.value = f; o2.frequency.value = f; o1.detune.value = -7; o2.detune.value = 8;
      lp.type = "lowpass"; lp.frequency.value = e.inst === "pad" ? 700 : 1500; lp.Q.value = 0.3;
      const att = Math.min(d * 0.4, e.inst === "pad" ? 1.2 : 0.5);
      env(g, t, v * 0.05, att, 1, 1, end, 0.4);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
      o1.start(t); o2.start(t); o1.stop(end + 2); o2.stop(end + 2);
      tidy(o1, [o1, o2, lp, g], live, [o2]);
      return;
    }
    case "brass": {
      const o = a.createOscillator(), lp = a.createBiquadFilter(), g = a.createGain();
      g.gain.value = 0;
      o.type = "sawtooth"; o.frequency.value = f;
      lp.type = "lowpass"; lp.Q.value = 1;
      lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(f * 3.5, t + 0.08); lp.frequency.setTargetAtTime(f * 2.4, t + 0.08, 0.2);
      env(g, t, v * 0.08, 0.05, 0.3, 0.8, end, 0.1);
      o.connect(lp); lp.connect(g); g.connect(out);
      o.start(t); o.stop(end + 0.6);
      tidy(o, [o, lp, g], live);
      return;
    }
    case "bass": {
      const o = a.createOscillator(), g = a.createGain();
      g.gain.value = 0;
      o.type = "triangle"; o.frequency.value = f;
      env(g, t, v * 0.22, 0.01, 0.4, 0.6, end, 0.08);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(end + 0.5);
      tidy(o, [o, g], live);
      return;
    }
    case "kick":
    case "timp": {
      const o = a.createOscillator(), g = a.createGain();
      g.gain.value = 0;
      const timp = e.inst === "timp";
      o.type = "sine";
      o.frequency.setValueAtTime(timp ? 110 : 120, t); o.frequency.exponentialRampToValueAtTime(timp ? 70 : 45, t + (timp ? 0.4 : 0.12));
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.45, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, timp ? 0.35 : 0.07);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + (timp ? 1.4 : 0.4));
      tidy(o, [o, g], live);
      return;
    }
    case "shaker":
    case "snare": {
      const s = a.createBufferSource(), hp = a.createBiquadFilter(), g = a.createGain();
      g.gain.value = 0;
      s.buffer = noiseBuf(a);
      hp.type = e.inst === "shaker" ? "highpass" : "bandpass"; hp.frequency.value = e.inst === "shaker" ? 6000 : 1800; hp.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (e.inst === "shaker" ? 0.12 : 0.3), t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.005, e.inst === "shaker" ? 0.03 : 0.06);
      s.connect(hp); hp.connect(g); g.connect(out);
      s.start(t); s.stop(t + 0.3);
      tidy(s, [s, hp, g], live);
      return;
    }
  }
}

/** Schedule a theme fully into an OfflineAudioContext (for renders/tests). */
export function renderTheme(a: OfflineAudioContext, id: ThemeId, seconds: number, out: AudioNode = a.destination) {
  const th = theme(id);
  const beat = 60 / th.bpm;
  const loopSec = th.beats * beat;
  for (let loop = 0; loop * loopSec < seconds; loop++) {
    for (const e of th.events) {
      if (e.minLoop && loop < e.minLoop) continue;
      const t = loop * loopSec + e.t * beat;
      if (t < seconds) voice(a, out, e, t, beat, th.gain);
    }
  }
}

// ---- Live player ---------------------------------------------------------------------------------------
type Track = { id: ThemeId; gain: GainNode; start: number; idx: number; loop: number; live: Set<AudioScheduledSourceNode>; dying: number };
const LOOKAHEAD = 0.3;
const TICK_MS = 90;

export class ScorePlayer {
  private tracks: Track[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor(private a: AudioContext, private out: AudioNode) {}

  get current(): ThemeId | null {
    const t = this.tracks.find((x) => !x.dying);
    return t ? t.id : null;
  }
  /** Live source count (for probes). */
  get sources(): number {
    let n = 0;
    for (const t of this.tracks) n += t.live.size;
    return n;
  }
  get trackCount() {
    return this.tracks.length;
  }

  play(id: ThemeId | null) {
    const cur = this.current;
    if (id === cur) return;
    const now = this.a.currentTime;
    const fade = fadeSeconds(cur, id);
    // Never more than two tracks: anything already fading out is cut quickly before a new fade starts.
    for (const t of this.tracks) if (t.dying) this.kill(t, now, 0.15);
    for (const t of this.tracks) {
      if (t.dying) continue;
      t.dying = now + fade;
      const g = t.gain.gain;
      const v = Math.max(0.0001, g.value);
      g.cancelScheduledValues(now);
      g.setValueCurveAtTime(curve(v, 0.0001, 24, false), now, fade);
      setTimeout(() => this.kill(t, this.a.currentTime, 0.05), (fade + 0.1) * 1000);
    }
    if (id) {
      const gain = this.a.createGain();
      gain.connect(this.out);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setValueCurveAtTime(curve(0.0001, 1, 24, true), now + 0.02, fade);
      this.tracks.push({ id, gain, start: now + 0.1, idx: 0, loop: 0, live: new Set(), dying: 0 });
    }
    this.ensureTimer();
  }

  stopAll(fade = 0.4) {
    this.play(null);
    if (fade <= 0.05) for (const t of [...this.tracks]) this.kill(t, this.a.currentTime, 0.02);
  }

  private kill(t: Track, now: number, r: number) {
    const i = this.tracks.indexOf(t);
    if (i < 0) return;
    this.tracks.splice(i, 1);
    t.gain.gain.cancelScheduledValues(now);
    t.gain.gain.setTargetAtTime(0.0001, now, r / 3);
    for (const s of t.live) {
      try {
        s.stop(now + r + 0.02);
      } catch {
        /* ended */
      }
    }
    setTimeout(() => t.gain.disconnect(), (r + 0.3) * 1000);
    if (this.tracks.length === 0) this.clearTimer();
  }

  private ensureTimer() {
    if (this.timer == null) this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }
  private clearTimer() {
    if (this.timer != null) clearInterval(this.timer);
    this.timer = null;
  }

  private tick() {
    if (this.a.state !== "running") return;
    const horizon = this.a.currentTime + LOOKAHEAD;
    for (const t of this.tracks) {
      if (t.dying) continue;
      const th = theme(t.id);
      const beat = 60 / th.bpm;
      const loopSec = th.beats * beat;
      // A suspended/hidden tab can fall far behind: skip ahead rather than burst-schedule old notes.
      if (t.start + loopSec * (t.loop + 1) < this.a.currentTime - 0.5) {
        const behind = Math.floor((this.a.currentTime - t.start) / loopSec);
        t.loop = behind;
        t.idx = 0;
      }
      for (let guard = 0; guard < 256; guard++) {
        if (t.idx >= th.events.length) {
          t.idx = 0;
          t.loop++;
        }
        const e = th.events[t.idx];
        const when = t.start + t.loop * loopSec + e.t * beat;
        if (when > horizon) break;
        t.idx++;
        if (e.minLoop && t.loop < e.minLoop) continue;
        if (when < this.a.currentTime - 0.05) continue;
        voice(this.a, t.gain, e, Math.max(when, this.a.currentTime), beat, th.gain, t.live);
      }
    }
  }
}
