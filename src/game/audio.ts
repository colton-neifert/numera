import { heroClipFor, heroAgeNow } from "./timeSkip";
import { markHarpPluck, markTeacherPluck, type SongInstrument } from "./harpPluck";
import { heroVocalClip, heroProfileFiles, HERO_VOICE_PROFILES, type HeroVocalAction } from "./heroVoices";
import {
  playTheme as playScore,
  setMusicMix as mixMusic,
  setSfxMix as mixSfx,
  setTalkMix as mixTalk,
  getTalkMix as readTalk,
  setMusicDuck as duckScore,
  setMuted as muteScore,
  unlockMusic,
  setHidden,
  getSfxBus,
  playFanfare,
  playCeremony,
  playCue,
  setScene,
  currentBed,
  BEDS,
  setMasterMix,
  playCaveDrip,
  sting,
  setAmbMix,
  getAmbMix,
} from "./music";

export {
  setAmbMix,
  getAmbMix,
  playFanfare,
  playCeremony,
  playCue,
  setScene,
  currentBed,
  BEDS,
  setHidden,
  setMasterMix,
  mixTalk as setTalkMix,
  readTalk as getTalkMix,
};

import * as V from "./sfxVoices";
import { BODY_HIT_CLIPS, pickBodyHit, type FoeHitSound } from "./hitSounds";
import { setClipMusicHost, setClipMuted } from "./clipMusic";
import { setAmbienceHost, setAmbienceMuted } from "./ambience";
import { landIntensity, stepVoice, type Surface } from "./sfxSched";
import { STEP_CLIPS, type StepGround } from "./world3d/stepGround";

let ctx: AudioContext | null = null;
let muted = false;

let blockN = 0;
let fuseHissAt = -1e9;
let warCryAt = -1e9;
/** Run 53: which foot the last step was (-1 left, 1 right); steps alternate. */
let stepSide = 1;
let lastStepClip = "";
/** Run 50: how many shield blocks have sounded so far; the hero rig watches it to kick the shield back on a deflect. */
export function blockCount() {
  return blockN;
}

/** Dev counters per sound (probes read window.__sfxCount). */
function count(k: string) {
  if (typeof window === "undefined" || !import.meta.env?.DEV) return;
  const w = window as unknown as { __sfxCount?: Record<string, number> };
  const c = (w.__sfxCount ??= {});
  c[k] = (c[k] ?? 0) + 1;
}
/** Run a pooled voice on the SFX bus (music graph's context) at "now". */
function onBus(play: (a: BaseAudioContext, out: AudioNode, t: number) => void) {
  if (muted) return;
  const bus = getSfxBus();
  if (!bus) return;
  const a = bus.context;
  play(a, bus, a.currentTime + 0.005);
}
type ThemeName = "title" | "field" | "battle" | "shop" | "ride" | "town" | "keep" | "dungeon" | "cook" | "chamber";
let theme: ThemeName | null = null;
let musicTimer: number | null = null;
let lowHealthTimer: number | null = null;
const voices: AudioScheduledSourceNode[] = [];
let master: GainNode | null = null;
let hipPass: BiquadFilterNode | null = null;
let airPass: BiquadFilterNode | null = null;
const MUSIC_GAIN = 0.72;
const BATTLE_GAIN = 0.96;
let ducked = false;
let musicMix = 1;
let sfxMix = 1;

export function setMusicMix(v: number) {
  musicMix = Math.max(0, Math.min(1, v));
  mixMusic(v);
}

export function setSfxMix(v: number) {
  sfxMix = Math.max(0, Math.min(1, v));
  mixSfx(v);
}

export function getMusicMix() {
  return musicMix;
}

export function getSfxMix() {
  return sfxMix;
}

function themeVol() {
  const base = theme === "battle" ? BATTLE_GAIN : MUSIC_GAIN;
  return base * musicMix * (ducked ? 0.08 : 1);
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tapSfx(node: AudioNode, audio: AudioContext) {
  const bus = getSfxBus();
  if (bus && bus.context === audio) node.connect(bus);
  else node.connect(audio.destination);
}

function bus(audio: AudioContext): GainNode {
  const vol = themeVol();
  if (!master) {
    master = audio.createGain();
    hipPass = audio.createBiquadFilter();
    hipPass.type = "highpass";
    hipPass.Q.value = 0.4;
    airPass = audio.createBiquadFilter();
    airPass.type = "lowpass";
    airPass.Q.value = 0.35;
    master.connect(hipPass);
    hipPass.connect(airPass);
    airPass.connect(audio.destination);
  }
  const battle = theme === "battle";
  master.gain.value = vol;
  if (hipPass) hipPass.frequency.value = battle ? 55 : 110;
  if (airPass) airPass.frequency.value = battle ? 4600 : 2800;
  return master;
}

export function setMusicDuck(on: boolean) {
  ducked = on;
  duckScore(on);
}

export function setMuted(value: boolean) {
  muted = value;
  setClipMuted(value);
  setAmbienceMuted(value);
  muteScore(value);
  if (muted) {
    stopBikeEngine();
    stopMusic();
    stopLowHealth();
  } else if (theme) playTheme(theme);
}

export function setLowHealth(on: boolean) {
  if (!on || muted) {
    stopLowHealth();
    return;
  }
  if (lowHealthTimer != null) return;
  const beep = () => {
    if (muted) {
      stopLowHealth();
      return;
    }
    sfx.lowHeart();
  };
  beep();
  lowHealthTimer = window.setInterval(beep, 980);
}

function stopLowHealth() {
  if (lowHealthTimer == null) return;
  window.clearInterval(lowHealthTimer);
  lowHealthTimer = null;
}

/** Run 430 RUMBLE (Payton t1251u): one central gamepad rumble. Presets by kind; everything else in the game that
 *  rumbles goes through rumble() below, which is boosted a little so pulses feel punchy. Feature-detected: a no-op
 *  where there is no vibrationActuator / playEffect. Other features: import { rumble } from "./rumble". */
export type RumbleKind = "swordHit" | "hurt" | "block" | "land" | "bomb" | "bigImpact" | "rockFall" | "tick" | "peck";
const RUMBLE_PRESETS: Record<RumbleKind, Array<[number, number, number, number]>> = {
  // [delay ms, duration ms, strong, weak]
  swordHit: [[0, 90, 1, 0.8]],
  hurt: [[0, 160, 1, 0.9]],
  block: [[0, 70, 0.9, 1]],
  land: [[0, 120, 1, 0.7]],
  bomb: [[0, 260, 1, 1], [300, 120, 0.7, 0.6]],
  bigImpact: [[0, 520, 1, 1], [600, 260, 0.8, 0.7]],
  rockFall: [[0, 900, 1, 0.85], [1000, 600, 0.8, 0.6], [1700, 350, 0.5, 0.4]],
  tick: [[0, 25, 0.3, 0.5]],
  // Run 502 HEN_FX: a swarm hen's peck, a quick light buzz.
  peck: [[0, 70, 0.45, 0.8]],
};
export function rumbleKind(kind: RumbleKind) {
  for (const [delay, ms, strong, weak] of RUMBLE_PRESETS[kind] ?? []) {
    if (delay <= 0) rumble(ms, strong, weak, true);
    else window.setTimeout(() => rumble(ms, strong, weak, true), delay);
  }
}

function rumble(ms: number, strong = 0.9, weak = 0.45, exact = false) {
  if (!exact) {
    strong = Math.min(1, strong * 1.15 + 0.05);
    weak = Math.min(1, weak * 1.15 + 0.05);
  }
  if (muted || typeof navigator === "undefined") return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
  try {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      const act = pad?.vibrationActuator;
      if (!act?.playEffect) continue;
      void act.playEffect("dual-rumble", {
        startDelay: 0,
        duration: ms,
        strongMagnitude: strong,
        weakMagnitude: weak,
      });
    }
  } catch {
    /* ignore */
  }
}

export function unlockAudio() {
  ac();
  unlockMusic();
  if (!muted) void loadClip("discovery-jingle");
}

function tone(freq: number, dur: number, type: OscillatorType, gain = 0.05) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = type === "sine" ? 2400 : 1600;
  osc.type = type === "square" ? "triangle" : type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * sfxMix), audio.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(filter);
  filter.connect(g);
  tapSfx(g, audio);
  osc.onended = () => {
    osc.disconnect();
    filter.disconnect();
    g.disconnect();
  };
  osc.start();
  osc.stop(audio.currentTime + dur + 0.02);
}

/** Run 364 BIKE_REV: Big Daddy's throttle blip for a wheelie: a growl that sweeps up and settles, plus tyre scrub. */
function bikeRevBlip() {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(92, now);
  osc.frequency.exponentialRampToValueAtTime(270, now + 0.22);
  osc.frequency.exponentialRampToValueAtTime(150, now + 0.6);
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(1500, now + 0.22);
  filter.frequency.exponentialRampToValueAtTime(600, now + 0.6);
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.11 * sfxMix), now + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.66);
  osc.connect(filter);
  filter.connect(g);
  tapSfx(g, audio);
  osc.onended = () => {
    osc.disconnect();
    filter.disconnect();
    g.disconnect();
  };
  osc.start(now);
  osc.stop(now + 0.7);
  noise(0.4, 0.05, 520);
  rumble(120, 0.6, 0.4);
}

/** Dry keyboard/piano key-tap. A click plus a short square beep — not a sung note. */
function pianoBeep(freq: number, dur = 0.018, gain = 0.05) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  osc.type = "square";
  osc.frequency.value = freq;
  const g = audio.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  tapSfx(g, audio);
  osc.start(now);
  osc.stop(now + dur + 0.004);
}

const noisePool = new Map<number, AudioBuffer[]>();
function noise(dur: number, gain = 0.03, freq = 700) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  // Pooled: two decaying-noise buffers per 10 ms length bucket (was a fresh AudioBuffer per sound).
  const key = Math.max(1, Math.round(dur * 100));
  let set = noisePool.get(key);
  if (!set || set[0].sampleRate !== audio.sampleRate) {
    set = [];
    const len = Math.max(1, Math.floor((audio.sampleRate * key) / 100));
    for (let v = 0; v < 2; v++) {
      const buf = audio.createBuffer(1, len, audio.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      set.push(buf);
    }
    noisePool.set(key, set);
  }
  const src = audio.createBufferSource();
  src.buffer = set[Math.floor(Math.random() * 2)];
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const g = audio.createGain();
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  src.connect(filter);
  filter.connect(g);
  tapSfx(g, audio);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    g.disconnect();
  };
  src.start();
}

/** Wooden lid, a latch, a rising breath, then the Numeria chord (D–A–D) as one bloom. */
function numeriaChest(tier: "common" | "rare" | "major" | "secret") {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const now = audio.currentTime;
  const secret = tier === "secret";
  const major = tier === "major";
  const rare = tier === "rare" || major;
  const vol = (n: number) => Math.max(0.0002, n * sfxMix);

  const grit = (when: number, dur: number, freq: number, q: number, gain: number, kind: BiquadFilterType) => {
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio);
    src.loop = true;
    const f = audio.createBiquadFilter();
    f.type = kind;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol(gain), when + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f);
    f.connect(g);
    tapSfx(g, audio);
    src.start(when);
    src.stop(when + dur + 0.03);
  };

  grit(now, 0.16, 240, 0.6, secret ? 0.028 : 0.05, "lowpass");
  grit(now + 0.06, 0.09, 1600, 2.4, 0.018, "bandpass");

  const metal = (when: number, freq: number, dur: number, gain: number) => {
    const o = audio.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, when);
    o.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.7), when + dur);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol(gain), when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    tapSfx(g, audio);
    o.start(when);
    o.stop(when + dur + 0.02);
  };
  metal(now + 0.07, 920, 0.08, 0.018);
  metal(now + 0.085, 1380, 0.06, 0.01);

  const air = audio.createBufferSource();
  air.buffer = noiseBuffer(audio);
  air.loop = true;
  const airF = audio.createBiquadFilter();
  airF.type = "bandpass";
  airF.Q.value = 5;
  airF.frequency.setValueAtTime(380, now + 0.14);
  airF.frequency.exponentialRampToValueAtTime(secret ? 1200 : 2600, now + 0.72);
  const airG = audio.createGain();
  airG.gain.setValueAtTime(0.0001, now + 0.14);
  airG.gain.exponentialRampToValueAtTime(vol(secret ? 0.02 : 0.028), now + 0.42);
  airG.gain.exponentialRampToValueAtTime(0.0001, now + (secret ? 1.15 : 0.9));
  air.connect(airF);
  airF.connect(airG);
  tapSfx(airG, audio);
  air.start(now + 0.14);
  air.stop(now + 1.25);

  const chord = secret ? [293.7, 440] : rare ? [293.7, 440, 587.3, 740] : [293.7, 440, 587.3];
  chord.forEach((freq, i) => {
    const when = now + 0.46 + i * 0.028;
    const dur = secret ? 1.05 : major ? 1.7 : 1.15;
    const bell = (f: number, gain: number) => {
      const o = audio.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol(gain), when + 0.045);
      g.gain.exponentialRampToValueAtTime(vol(gain * 0.32), when + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g);
      tapSfx(g, audio);
      o.start(when);
      o.stop(when + dur + 0.04);
    };
    bell(freq, secret ? 0.018 : 0.032);
    bell(freq * 2.005, secret ? 0.005 : 0.009);
  });

  if (major) {
    metal(now + 0.5, 146.8, 1.5, 0.036);
    setMusicDuck(true);
    window.setTimeout(() => setMusicDuck(false), 2100);
  }
}

let swingVar = 0;
function swish(kind: "short" | "long" | "heavy" = "short") {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  swingVar = (swingVar + 1) % 3;
  const dur = kind === "heavy" ? 0.42 : kind === "long" ? 0.34 : 0.24;
  const len = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i++) {
    const t = i / len;
    brown = brown * 0.94 + (Math.random() * 2 - 1) * 0.06;
    const env = Math.sin(Math.PI * t) * Math.exp(-t * (kind === "short" ? 1.4 : 0.8));
    data[i] = brown * env * 8;
  }
  const src = audio.createBufferSource();
  src.buffer = buf;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.55;
  const now = audio.currentTime;
  const hi = kind === "heavy" ? 420 : swingVar === 0 ? 760 : swingVar === 1 ? 540 : 680;
  const lo = kind === "heavy" ? 140 : 180 + swingVar * 30;
  filter.frequency.setValueAtTime(hi, now);
  filter.frequency.exponentialRampToValueAtTime(lo, now + dur);
  const g = audio.createGain();
  g.gain.setValueAtTime(kind === "heavy" ? 0.22 : 0.16, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(g);
  tapSfx(g, audio);
  src.start();
  src.stop(now + dur + 0.02);
}

function battleCry(mode: "spin" | "jump", high = false) {
  if (muted) return;
  if (mode === "spin") {
    spinHurricaneSfx(true, 2);
    return;
  }
  const audio = ac();
  if (!audio) return;
  rumble(100, 0.6, 0.42);
  const now = audio.currentTime;
  const dur = 0.52;
  const f0 = high ? 420 : 280;
  const f1 = high ? 760 : 490;
  const f2 = high ? 520 : 330;
  const voice = (type: OscillatorType, gain: number, offset: number, band: number) => {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    const f = audio.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(f0 + offset, now);
    osc.frequency.linearRampToValueAtTime(f1 + offset, now + dur * 0.28);
    osc.frequency.linearRampToValueAtTime(f2 + offset, now + dur);
    f.type = "bandpass";
    f.frequency.value = band;
    f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.04);
    g.gain.setValueAtTime(gain * 0.82, now + dur * 0.48);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(f);
    f.connect(g);
    tapSfx(g, audio);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  };
  // Run 114 loudness pass: the spin/jump cry measured +16 dB over the median sfx (the swing under it +0); -4 dB.
  voice("sawtooth", high ? 0.018 : 0.015, 0, high ? 980 : 720);
  voice("sine", high ? 0.035 : 0.03, 0, high ? 1180 : 880);
  voice("triangle", 0.018, high ? 190 : 130, high ? 1600 : 1200);
}

let yellVar = 0;
/** Run 158 SWING_YELL / NUM-99: the hero's swing / spin / waystone yell is his recorded voice for his age
 * (was the synthesized sfxVoices.kidYell). high = the stronger two-syllable "hup-pah!". */
function yah(high = false) {
  if (muted) return;
  yellVar = (yellVar + 1) % 2;
  playHeroVocal("yell", 1, high ? 2 : 1 + yellVar, 0.6);
}

function shing() {
  if (muted) return;
  noise(0.07, 0.05, 2800);
  tone(1680, 0.05, "triangle", 0.028);
  tone(2320, 0.04, "sine", 0.016);
}

function hyah() {
  if (muted) return;
  playHeroVocal("yell", 1, 2, 0.6);
}


/** Run 315 BIG_DADDY_BIKE (Payton): loud rumbling sports-engine loop. Idle growl that revs higher and louder
 *  with speed; fades out cleanly on dismount or mute. */
type BikeEng = {
  audio: AudioContext;
  rumble: OscillatorNode;
  growl: OscillatorNode;
  growl2: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  noise: AudioBufferSourceNode;
  noiseGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
};
let bikeEng: BikeEng | null = null;

function brownNoise(audio: AudioContext) {
  const n = Math.floor(audio.sampleRate * 1.6);
  const buf = audio.createBuffer(1, n, audio.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last = (last + (Math.random() * 2 - 1) * 0.09) * 0.97;
    d[i] = Math.max(-1, Math.min(1, last * 3.2));
  }
  return buf;
}

export function stopBikeEngine() {
  if (!bikeEng) return;
  const e = bikeEng;
  bikeEng = null;
  const now = e.audio.currentTime;
  try {
    e.gain.gain.cancelScheduledValues(now);
    e.gain.gain.setValueAtTime(Math.max(0, e.gain.gain.value), now);
    e.gain.gain.linearRampToValueAtTime(0, now + 0.09);
  } catch {
    /* already tearing down */
  }
  window.setTimeout(() => {
    for (const n of [e.rumble, e.growl, e.growl2, e.lfo, e.noise]) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    }
    try {
      e.gain.disconnect();
    } catch {
      /* already gone */
    }
  }, 130);
}

/** `on` starts or keeps the loop; `speed` (m/s) raises pitch and volume. `on: false` or mute stops it. */
export function setBikeEngine(on: boolean, speed = 0) {
  if (muted || !on) {
    stopBikeEngine();
    return;
  }
  const audio = ac();
  if (!audio) return;
  if (!bikeEng) {
    const rumble = audio.createOscillator();
    rumble.type = "sine";
    rumble.frequency.value = 54;
    const growl = audio.createOscillator();
    growl.type = "sawtooth";
    growl.frequency.value = 68;
    const growl2 = audio.createOscillator();
    growl2.type = "sawtooth";
    growl2.frequency.value = 72.5;
    const lfo = audio.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 7.5;
    const lfoGain = audio.createGain();
    lfoGain.gain.value = 6;
    lfo.connect(lfoGain);
    lfoGain.connect(growl.frequency);
    lfoGain.connect(growl2.frequency);
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300;
    filter.Q.value = 1.15;
    const noiseGain = audio.createGain();
    noiseGain.gain.value = 0.14;
    const noise = audio.createBufferSource();
    noise.buffer = brownNoise(audio);
    noise.loop = true;
    const gain = audio.createGain();
    gain.gain.value = 0;
    rumble.connect(filter);
    growl.connect(filter);
    growl2.connect(filter);
    noise.connect(noiseGain);
    noiseGain.connect(filter);
    filter.connect(gain);
    tapSfx(gain, audio);
    rumble.start();
    growl.start();
    growl2.start();
    lfo.start();
    noise.start();
    bikeEng = { audio, rumble, growl, growl2, lfo, lfoGain, noise, noiseGain, filter, gain };
  }
  const t = Math.min(1, Math.max(0, speed / 38));
  const now = bikeEng.audio.currentTime;
  bikeEng.rumble.frequency.setTargetAtTime(52 + t * 78, now, 0.08);
  bikeEng.growl.frequency.setTargetAtTime(66 + t * 170, now, 0.08);
  bikeEng.growl2.frequency.setTargetAtTime(70 + t * 176, now, 0.08);
  bikeEng.filter.frequency.setTargetAtTime(260 + t * 980, now, 0.1);
  bikeEng.lfo.frequency.setTargetAtTime(6.5 + t * 16, now, 0.1);
  bikeEng.lfoGain.gain.setTargetAtTime(5 + t * 12, now, 0.1);
  bikeEng.noiseGain.gain.setTargetAtTime(0.12 + t * 0.2, now, 0.1);
  // Loud idle rumble that climbs with speed, still short of clipping on a tablet speaker.
  bikeEng.gain.gain.setTargetAtTime(0.18 + t * 0.26, now, 0.08);
}

let lastDiscoveryJingle = -1e9;
function discoveryJingleActive() {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  return now - lastDiscoveryJingle < 2900;
}
/** One jingle per discovery moment, even when several reward events fire together. */
function playDiscoveryJingle() {
  if (muted || discoveryJingleActive()) return;
  lastDiscoveryJingle = typeof performance !== "undefined" ? performance.now() : Date.now();
  playClip("discovery-jingle", 0.85);
}

let lastDoorOpenAt = -1e9;
export const sfx = {
  /** Run 457 ROUND13 enemy war cry when an enemy first notices the hero; at most one every 3 s. */
  warCry: () => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - warCryAt < 3000) return;
    warCryAt = now;
    playClip("enemy-warcry", 0.8, { rate: 0.94 + Math.random() * 0.12 });
  },
  /** Run 457 ROUND13 door open / close clips. */
  doorOpen: () => {
    lastDoorOpenAt = performance.now();
    playClip("wooden-door-open-close", 0.65);
  },
  doorClose: () => {
    // The new wooden door clip already includes the door closing.
    if (performance.now() - lastDoorOpenAt < 4000) return;
    playClip("door-close", 0.9);
  },
  /** NUM-134 BED_SFX: local cartoony bed / blanket / yawn sounds. */
  bedYawn: (rate = 1) => playClip("bed-yawn", 0.82, { rate }),
  bedBlanket: (rate = 1) => playClip("bed-blanket", 0.85, { rate }),
  bedJumpIn: () => playClip("bed-jump-in", 0.88),
  bedJumpOut: () => playClip("bed-jump-out", 0.88),
  /** NUM-102 MAP_SFX: the paper-map rustle when the world map opens / closes (round 13 MAPOPEN 3 / MAPCLOSE 2). */
  mapOpen: () => {
    count("mapOpen");
    playClip("map-open", 0.9);
  },
  mapClose: () => {
    count("mapClose");
    playClip("map-close", 0.9);
  },
  /** Run 457 ROUND13 bomb fuse hiss: one ~2.5 s clip, re-armed every 2.2 s while the fuse burns. */
  fuseHiss: () => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - fuseHissAt < 2200) return;
    fuseHissAt = now;
    playClip("bomb-fuse", 0.55);
  },
  /** Run 457 ROUND13 arrow hitting wood or stone. */
  arrowHit: (kind: "wood" | "stone") => playClip(kind === "stone" ? "arrow-stone" : "arrow-wood", 0.85, { rate: 0.95 + Math.random() * 0.1 }),
  engine: setBikeEngine,
  bikeRev: () => {
    count("bikeRev");
    bikeRevBlip();
  },
  /** Run 365 RIDE_LEAN: a short leather whoosh and a sharp crack on a carrot boost. Respects sfxMix; not music. */
  whipCrack: () => {
    count("whip");
    if (muted) return;
    const v = Math.max(0.0002, sfxMix);
    noise(0.09, 0.028 * v, 1100);
    noise(0.035, 0.085 * v, 3400);
    tone(2100, 0.035, "triangle", 0.032);
    window.setTimeout(() => noise(0.05, 0.03 * v, 1600), 28);
  },
  ok: () => { queueMicrotask(() => { if (!discoveryJingleActive()) sting("yes"); }); },
  miss: () => {
    rumble(55, 0.5, 0.3);
    tone(196, 0.2, "triangle", 0.03);
    noise(0.12, 0.02, 280);
  },
  over: () => {
    rumble(780, 1, 0.95);
    noise(0.55, 0.09, 160);
    tone(196, 0.42, "sawtooth", 0.055);
    window.setTimeout(() => tone(165, 0.5, "triangle", 0.05), 180);
    window.setTimeout(() => tone(131, 0.7, "sine", 0.05), 420);
    window.setTimeout(() => {
      tone(98, 1.15, "triangle", 0.048);
      noise(0.7, 0.05, 90);
    }, 780);
    window.setTimeout(() => tone(73, 1.6, "sine", 0.04), 1180);
  },
  yelp: () => {
    rumble(40, 0.25, 0.45);
    tone(620, 0.07, "sine", 0.028);
    window.setTimeout(() => tone(480, 0.1, "sine", 0.022), 50);
  },
  hitRumble: () => rumble(180, 1, 0.78),
  hit: (heavy = false) => {
    rumble(180, 1, 0.78);
    foeHitSfx("thump", heavy);
  },
  /** An enemy deflects a hit. This is not the hero's shield and does not wear it. */
  foeGuard: (sound: FoeHitSound) => {
    rumbleKind("block");
    foeHitSfx(sound, false, 0.9);
  },
  /** One impact voice. Material picks the body of the sound. Strength picks the size. */
  material: (kind: "flesh" | "wood" | "stone" | "metal" | "grass" | "bat" = "flesh", heavy = false) => {
    count("mat-" + kind);
    if (kind === "flesh" || kind === "bat") {
      foeHitSfx("thump", heavy);
    } else if (kind === "wood" || kind === "stone" || kind === "metal") {
      const rate = (heavy ? 0.92 : 1) * (0.96 + Math.random() * 0.08);
      playClip(kind === "wood" ? "hit-wood" : kind === "stone" ? "hit-rock" : "hit-metal", heavy ? 1 : 0.85, { rate });
    } else {
      noise(0.08, 0.02, 520);
    }
  },
  doorSlam: () => {
    rumble(140, 0.9, 0.7);
    noise(0.2, 0.09, 140);
    noise(0.1, 0.04, 420);
    tone(70, 0.2, "triangle", 0.04);
  },
  plink: (step = 0) => {
    const notes = [196, 247, 220, 294, 262];
    tone(notes[step % notes.length]!, 0.2, "triangle", 0.026);
  },
  /** Run 32: air only. The old metal "shing" on every swing read as a hit even on a miss; it is now the draw.
   * Light = short bright cut; heavy (combo finisher, jump slam) = longer, lower, fuller sweep. */
  swing: (heavy = false) => {
    count("swing");
    if (!muted && !bodyHitsPreloaded && ac()) {
      bodyHitsPreloaded = true;
      for (const clip of BODY_HIT_CLIPS) void loadClip(clip);
    }
    // Run 457 ROUND13 (Payton t1404u "add all"): the recorded sword-swing whoosh (round 13 SWING 1) replaces the synthesized swish.
    playClip("sword-swing", heavy ? 0.95 : 0.8, { rate: heavy ? 0.86 : 0.97 + Math.random() * 0.06 });
    return;
    if (heavy) {
      swish("heavy");
      onBus((a, out, t) => V.swingWhoosh(a, out, t + 0.04, 0.5));
    } else {
      swish("short");
      onBus((a, out, t) => V.swingWhoosh(a, out, t, 0.85));
    }
  },
  /** Run 32 block push: one scrape per 0.5 m step. Stone = low gritty grind; wood = drier, higher, with creaks. */
  scrape: (kind: "stone" | "wood" = "stone") => {
    count(`scrape-${kind}`);
    if (kind === "stone") {
      noise(0.34, 0.05, 260);
      noise(0.3, 0.02, 900);
      tone(62, 0.3, "triangle", 0.018);
    } else {
      noise(0.3, 0.04, 620);
      for (let i = 0; i < 3; i++) window.setTimeout(() => tone(240 + Math.random() * 90, 0.05, "triangle", 0.012), 40 + i * 90);
    }
  },
  swordDraw: () => {
    count("draw");
    shing();
    noise(0.12, 0.018, 1600);
  },
  swordSheath: () => {
    count("sheath");
    noise(0.14, 0.022, 1300);
    window.setTimeout(() => {
      tone(420, 0.04, "triangle", 0.02);
      noise(0.03, 0.03, 900);
    }, 130);
  },
  fireSwing: () => {
    swish("short");
    noise(0.16, 0.03, 240);
    tone(180, 0.12, "triangle", 0.02);
  },
  iceSwing: () => {
    swish("short");
    tone(520, 0.06, "triangle", 0.02);
    window.setTimeout(() => tone(390, 0.08, "sine", 0.016), 40);
  },
  ember: () => {
    noise(0.12, 0.035, 180);
    tone(220, 0.1, "triangle", 0.025);
  },
  frost: () => {
    tone(1318, 0.06, "sine", 0.02);
    window.setTimeout(() => tone(1760, 0.1, "sine", 0.016), 50);
  },
  slide: () => {
    noise(0.32, 0.05, 320);
    noise(0.18, 0.02, 140);
  },
  cry: (mode: "spin" | "jump" = "spin", high = false) => battleCry(mode, high),
  yah: (high = false) => yah(high),
  hyah: () => hyah(),
  chain: () => {
    noise(0.12, 0.055, 980);
    noise(0.16, 0.04, 420);
    tone(150, 0.07, "square", 0.012);
    tone(80, 0.12, "triangle", 0.02);
  },
  bridgeSlam: () => {
    rumble(220, 1, 0.85);
    noise(0.32, 0.11, 90);
    noise(0.18, 0.05, 240);
    tone(48, 0.42, "sine", 0.07);
    tone(82, 0.16, "triangle", 0.035);
  },
  gate: () => {
    count("gate");
    rumble(80, 0.6, 0.4);
    noise(0.14, 0.04, 220);
    tone(96, 0.14, "triangle", 0.03);
    // Chain/winch rattle behind the thud.
    onBus((a, out, t) => {
      for (let i = 0; i < 7; i++) V.burst(a, out, t + 0.05 + i * 0.06, 0.03, 0.012, "bandpass", 3000 + Math.random() * 1500, 3);
    });
  },
  bladeGround: () => {
    rumble(120, 0.8, 0.55);
    noise(0.16, 0.05, 180);
    tone(140, 0.1, "triangle", 0.03);
  },
  spin: (hurricane = false, tier = 2) => {
    spinHurricaneSfx(hurricane, tier);
  },
  dizzyBirds: () => {
    dizzyBirdsSfx();
  },
  caveOut: () => {
    rumble(90, 0.4, 0.35);
    noise(0.28, 0.045, 900);
    window.setTimeout(() => noise(0.18, 0.028, 1600), 70);
    tone(523, 0.12, "sine", 0.036);
    window.setTimeout(() => tone(659, 0.12, "sine", 0.034), 90);
    window.setTimeout(() => tone(784, 0.14, "sine", 0.038), 180);
    window.setTimeout(() => tone(1047, 0.28, "triangle", 0.04), 280);
    window.setTimeout(() => tone(1319, 0.22, "sine", 0.022), 380);
  },
  /** Foe defeated: a soft airy poof with a small falling sigh. */
  foeDown: () => {
    // Run 457 ROUND13: enemy death crumble to dust (round 13 DEATHDUST 3) plus a short hurt grunt.
    playClip("enemy-dust", 0.9);
    playClip("enemy-hurt", 0.55, { rate: 0.9 + Math.random() * 0.15 });
    return;
    noise(0.28, 0.035, 900);
    tone(330, 0.22, "triangle", 0.018);
    window.setTimeout(() => tone(220, 0.26, "sine", 0.014), 70);
  },
  enemy: () => {
    noise(0.16, 0.03, 180);
    tone(110, 0.18, "triangle", 0.02);
  },
  hiss: () => {
    noise(0.16, 0.03, 420);
  },
  /** Run 115: attack tells (0.3-0.4 s before the strike). Gray Fang: a low growl. Lizards: a throaty hiss-croak. */
  growl: () => {
    count("growl");
    rumble(60, 0.42, 0.3);
    tone(92, 0.32, "sawtooth", 0.012);
    noise(0.26, 0.02, 240);
  },
  tell: () => {
    count("tell");
    noise(0.2, 0.024, 1100);
    tone(260, 0.1, "square", 0.008);
    window.setTimeout(() => tone(205, 0.12, "triangle", 0.012), 60);
  },
  lowHeart: () => {
    pianoBeep(1760, 0.022, 0.07);
  },
  claw: () => {
    rumble(55, 0.45, 0.28);
    noise(0.14, 0.04, 1600);
    tone(190, 0.07, "triangle", 0.022);
    window.setTimeout(() => noise(0.08, 0.022, 700), 50);
  },
  bark: () => {
    rumble(40, 0.35, 0.28);
    noise(0.09, 0.04, 220);
    tone(160, 0.08, "triangle", 0.03);
    window.setTimeout(() => tone(110, 0.12, "triangle", 0.02), 70);
  },
  ouch: () => {
    rumbleKind("hurt");
    rumble(90, 0.7, 0.4);
    noise(0.08, 0.03, 240);
    tone(150, 0.1, "triangle", 0.03);
    window.setTimeout(() => tone(120, 0.14, "triangle", 0.02), 60);
  },
  chop: () => {
    rumble(50, 0.4, 0.3);
    playClip("tree-chop", 0.95, { rate: 0.95 + Math.random() * 0.1 }); // Run 457 ROUND13 tree chop thunk
    return;
    noise(0.05, 0.08, 900); // Run 114: was -76 dB RMS
  },
  rustle: () => {
    noise(0.14, 0.022, 620);
    window.setTimeout(() => noise(0.1, 0.016, 480), 80);
  },
  /** Run 332: a soft fabric snap when the kite glider pops open. No metal clang. */
  kiteSnap: () => {
    noise(0.09, 0.028, 1400);
    noise(0.06, 0.016, 900);
    window.setTimeout(() => noise(0.05, 0.014, 700), 55);
  },
  charge: () => {
    rumble(40, 0.4, 0.4);
    tone(330, 0.07, "sine", 0.016);
  },
  fire: () => {
    rumble(30, 0.25, 0.3);
    noise(0.1, 0.05, 700); // Run 114: was -72 dB RMS
  },
  /** Run 50: waking at home after fainting. A soft breath of air and three rising notes (D, F#, A), quiet. */
  respawn: () => {
    count("respawn");
    noise(0.5, 0.012, 500);
    [294, 370, 440].forEach((f, i) => window.setTimeout(() => tone(f, 0.42 - i * 0.06, "sine", 0.026), 120 + i * 170));
    window.setTimeout(() => tone(587, 0.6, "triangle", 0.014), 680);
  },
  /** Run 50: one crackle of a burning bomb fuse (the bomb loop calls it faster as the fuse runs down). */
  fuse: (urgent = false) => {
    count("fuse");
    noise(0.05, urgent ? 0.014 : 0.009, urgent ? 3200 : 2600);
    if (Math.random() < 0.5) noise(0.025, 0.006, 4200 + Math.random() * 800);
  },
  sizzle: () => {
    noise(0.12, 0.016, 1400);
    noise(0.08, 0.01, 2200);
  },
  cast: () => {
    tone(392, 0.1, "sine", 0.035);
    window.setTimeout(() => tone(523, 0.14, "sine", 0.035), 80);
    window.setTimeout(() => tone(784, 0.2, "sine", 0.028), 160);
  },
  collect: () => {
    rumble(30, 0.25, 0.5);
    playClip("item-pickup", 0.7);
    return;
    tone(660, 0.12, "sine", 0.032);
    window.setTimeout(() => tone(880, 0.16, "sine", 0.026), 70);
    window.setTimeout(() => tone(1175, 0.18, "sine", 0.02), 140);
  },
  coin: () => {
    playClip("coin-pickup", 0.7, { rate: 0.97 + Math.random() * 0.06 });
    return;
    tone(740, 0.05, "triangle", 0.028);
    window.setTimeout(() => tone(980, 0.07, "triangle", 0.02), 45);
  },
  coinPile: () => {
    playClip("coin-pickup", 0.8);
    window.setTimeout(() => playClip("coin-pickup", 0.55, { rate: 1.08 }), 160);
    return;
    [0, 42, 84, 126, 168, 210].forEach((ms, i) => {
      window.setTimeout(() => tone(620 + i * 36, 0.045, "triangle", 0.02), ms);
    });
  },
  buy: () => {
    tone(523, 0.12, "sine", 0.032);
    window.setTimeout(() => tone(659, 0.14, "sine", 0.03), 90);
    window.setTimeout(() => tone(784, 0.2, "sine", 0.028), 180);
  },
  jump: () => {
    rumble(22, 0.3, 0.2);
    // Run 114 loudness pass: -74 dB RMS, a 220 Hz puff no iPad speaker plays; now ~-58.
    noise(0.07, 0.12, 420);
  },
  hop: () => {
    rumble(16, 0.2, 0.18);
    noise(0.035, 0.01, 820);
    tone(494, 0.055, "sine", 0.028);
    window.setTimeout(() => tone(659, 0.08, "triangle", 0.02), 38);
  },
  roll: () => {
    playHeroVocal("effort", 1, 1, 0.45, 600); // NUM-99: roll effort grunt
    rumble(70, 0.55, 0.3);
    noise(0.1, 0.018, 700);
  },
  win: () => {
    rumble(80, 0.6, 0.5);
    window.setTimeout(() => rumble(110, 0.85, 0.6), 180);
    tone(392, 0.16, "sine", 0.035);
    window.setTimeout(() => tone(523, 0.16, "sine", 0.035), 110);
    window.setTimeout(() => tone(659, 0.2, "sine", 0.032), 220);
    window.setTimeout(() => tone(784, 0.32, "sine", 0.03), 360);
  },
  battle: () => {
    rumble(180, 0.8, 0.45);
    noise(0.12, 0.02, 420);
    tone(196, 0.16, "triangle", 0.024);
  },
  /** One hoof landing; surface + accent from the gait pattern. */
  hoofOn: (kind: Surface, accent = 1) => {
    count("hoof");
    count(`hoof_${kind}`); // Run 397: probes check which ground the hooves rang on
    onBus((a, out, t) => V.hoof(a, out, t, kind, accent));
  },
  hoof: (heavy = false) => {
    count("hoof");
    const h = heavy ? 1.4 : 1;
    noise(0.08, 0.1 * h, 260 + Math.random() * 70);
    noise(0.05, 0.062 * h, 720 + Math.random() * 180);
    noise(0.028, 0.04 * h, 1600 + Math.random() * 400);
    tone(98 + Math.random() * 22, 0.07, "triangle", 0.045 * h);
    if (heavy) {
      noise(0.09, 0.038, 480 + Math.random() * 80);
      rumble(18, 0.22, 0.12);
    }
  },
  hoot: () => {
    tone(392, 0.18, "sine", 0.018);
    window.setTimeout(() => tone(330, 0.28, "sine", 0.016), 160);
  },
  /** Run 148 HORSE_SOUND: a whinny - a bright rising call that breaks into four falling, shaking pulses, through
   *  two vocal-tract formants, with breath noise under it and a nasal flutter at the end. */
  neigh: () => {
    if (muted) return;
    const audio = ac();
    if (!audio) return;
    const now = audio.currentTime;
    const out = audio.createGain();
    out.gain.value = 0.9;
    tapSfx(out, audio);
    const osc = audio.createOscillator();
    osc.type = "sawtooth";
    const f = osc.frequency;
    f.setValueAtTime(520, now);
    f.exponentialRampToValueAtTime(1080, now + 0.16);
    // Falling shaky pulses ("hee-hee-hee-hee").
    const pulses = 5;
    for (let i = 0; i < pulses; i++) {
      const t0 = now + 0.2 + i * 0.13;
      const top = 980 - i * 120;
      f.setValueAtTime(top, t0);
      f.exponentialRampToValueAtTime(top * 0.78, t0 + 0.11);
    }
    f.exponentialRampToValueAtTime(260, now + 0.2 + pulses * 0.13 + 0.25);
    const vib = audio.createOscillator();
    vib.frequency.value = 27;
    const vibG = audio.createGain();
    vibG.gain.value = 38;
    vib.connect(vibG);
    vibG.connect(f);
    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(0.06, now + 0.05);
    amp.gain.setValueAtTime(0.06, now + 0.18);
    for (let i = 0; i < pulses; i++) {
      const t0 = now + 0.2 + i * 0.13;
      amp.gain.setValueAtTime(0.055 - i * 0.006, t0);
      amp.gain.exponentialRampToValueAtTime(0.018, t0 + 0.11);
    }
    const end = now + 0.2 + pulses * 0.13 + 0.3;
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    for (const [fc, q, g] of [[1100, 3, 1], [2600, 4, 0.55]] as [number, number, number][]) {
      const bp = audio.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = fc;
      bp.Q.value = q;
      const gg = audio.createGain();
      gg.gain.value = g;
      amp.connect(bp);
      bp.connect(gg);
      gg.connect(out);
    }
    osc.connect(amp);
    osc.start(now);
    vib.start(now);
    osc.stop(end + 0.05);
    vib.stop(end + 0.05);
    noise(0.25, 0.02, 1800);
    window.setTimeout(() => sfx.snort(), Math.round((end - now) * 1000) - 60);
  },
  /** Run 148 HORSE_SOUND: one breath out through the nostrils (effort 0..1: a gallop huff is short and strong). */
  horseBreath: (effort = 0.5) => {
    if (muted) return;
    const audio = ac();
    if (!audio) return;
    const now = audio.currentTime;
    const dur = 0.16 + (1 - effort) * 0.3;
    const len = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / audio.sampleRate;
      const env = Math.min(1, t * 30) * Math.pow(1 - t / dur, 1.6);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const bp = audio.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520 + effort * 300, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 0.9;
    const g = audio.createGain();
    g.gain.value = 0.05 + effort * 0.07;
    src.connect(bp);
    bp.connect(g);
    tapSfx(g, audio);
    src.start(now);
  },
  snort: () => {
    if (muted) return;
    const audio = ac();
    if (!audio) return;
    const dur = 0.32;
    const len = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / audio.sampleRate;
      const flutter = 0.2 + 0.8 * (0.5 + 0.5 * Math.sign(Math.sin(t * 52 * Math.PI * 2)));
      const env = Math.min(1, t * 18) * Math.exp(-t * 7);
      data[i] = (Math.random() * 2 - 1) * env * flutter;
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 780;
    filter.Q.value = 0.7;
    const g = audio.createGain();
    g.gain.value = 0.2;
    src.connect(filter);
    filter.connect(g);
    tapSfx(g, audio);
    src.start();
  },
  moo: () => {
    tone(140, 0.18, "sine", 0.04);
    window.setTimeout(() => tone(110, 0.32, "triangle", 0.032), 120);
    window.setTimeout(() => tone(90, 0.28, "sine", 0.022), 300);
  },
  meow: () => {
    tone(680, 0.06, "sine", 0.022);
    window.setTimeout(() => tone(820, 0.08, "triangle", 0.018), 50);
    window.setTimeout(() => tone(540, 0.12, "sine", 0.014), 130);
  },
  ocarina: (freq: number) => {
    startOcarina(freq);
  },
  songOk: () => {
    rumble(40, 0.25, 0.45);
    tone(523, 0.14, "sine", 0.04);
    window.setTimeout(() => tone(659, 0.16, "sine", 0.038), 90);
    window.setTimeout(() => tone(784, 0.28, "sine", 0.042), 180);
  },
  /** Footfall on a surface; `heavy` = running. Per-step pitch/filter/level variation lives in stepVoice. */
  step: (kind: Surface | StepGround = "grass", heavy = false) => {
    count("step");
    stepSide = -stepSide;
    // Run 457 ROUND13 recorded footsteps, plus NUM-166 (Kal): dirt, sand, stone and snow each have their own recorded
    // steps now, 2-3 takes each. Stone used to borrow the rock clip; rock keeps step-rock. Dungeon floors are stone.
    const ground: StepGround = kind === "dungeon" ? "stone" : kind;
    const takes = STEP_CLIPS[ground] ?? STEP_CLIPS.grass;
    let pick = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && takes[pick] === lastStepClip) pick = (pick + 1) % takes.length;
    const stepClip = takes[pick]!;
    lastStepClip = stepClip;
    playClip(stepClip, heavy ? 0.4 : 0.3, { rate: (stepSide > 0 ? 1.04 : 0.97) * (0.96 + Math.random() * 0.08) });
  },
  /** Landing; `fallSpeed` (m/s) scales it from a soft hop to a heavy drop. */
  land: (kind: Surface = "grass", fallSpeed = 6) => {
    count("land");
    if (fallSpeed > 16) rumbleKind("bigImpact");
    else if (fallSpeed > 9) rumbleKind("land");
    onBus((a, out, t) => V.landing(a, out, t, kind, landIntensity(fallSpeed)));
  },
  /** Run 457 BOW_DRAW (Payton t1400u "GOOD"): the first take of the round 13 bow-draw creak, instead of the synthesized creak. */
  bowDraw: () => {
    count("bowDraw");
    playClip("bow-draw", 0.9);
  },
  /** Run 338 AIR_SLOWMO: time slows / snaps back. */
  slowIn: () => {
    count("slowIn");
    onBus(V.slowIn);
  },
  slowOut: () => {
    count("slowOut");
    onBus(V.slowOut);
  },
  arrow: () => {
    count("arrow");
    playClip("bow-release", 0.9, { rate: 0.96 + Math.random() * 0.08 }); // Run 457 ROUND13 bow release
    return;
    onBus(V.arrowRelease);
  },
  /** Run 456 (Payton t1385u picked round 13 QSTICK take 3): the soft wooden tock every time a menu selector moves one step. */
  menuMove: () => {
    count("menuMove");
    playClip("quick-tick", 0.9);
  },
  /** Run 467 BACKPACK_BOTW: soft open / close of the pack. Payton's menu tock (recorded), a little lower and quieter. */
  packOpen: () => {
    count("packOpen");
    playClip("quick-tick", 0.7, { rate: 0.72 });
  },
  packClose: () => {
    count("packClose");
    playClip("quick-tick", 0.55, { rate: 0.88 });
  },
  /** Run 467: the munch (round 13 MUNCH 1, snappiest take) then the happy "ahh" (round 13 AHH 1) when you eat from the pack. */
  munch: () => {
    count("munch");
    playClip("eat-crunch", 0.75);
    window.setTimeout(() => playClip("eat-ahh", 0.7), 750); // the happy "ahh" after the bites
  },
  giggle: () => {
    tone(784, 0.07, "sine", 0.028);
    window.setTimeout(() => tone(988, 0.09, "sine", 0.024), 70);
    window.setTimeout(() => tone(1174, 0.11, "sine", 0.018), 150);
  },
  purr: () => {
    tone(98, 0.22, "sine", 0.018);
    window.setTimeout(() => tone(82, 0.28, "sine", 0.014), 160);
    window.setTimeout(() => tone(110, 0.2, "sine", 0.012), 340);
  },
  chirp: () => {
    tone(1760, 0.05, "sine", 0.018);
    window.setTimeout(() => tone(2093, 0.06, "sine", 0.014), 40);
  },
  buzz: () => {
    noise(0.07, 0.014, 900);
    tone(240, 0.05, "sawtooth", 0.01);
  },
  crow: () => {
    tone(380, 0.1, "sawtooth", 0.04);
    window.setTimeout(() => tone(620, 0.12, "sawtooth", 0.045), 90);
    window.setTimeout(() => tone(880, 0.16, "triangle", 0.04), 180);
    window.setTimeout(() => tone(340, 0.22, "sawtooth", 0.032), 340);
  },
  pulse: () => {
    rumble(70, 0.22, 0.18);
    tone(90, 0.08, "sine", 0.04);
    window.setTimeout(() => tone(70, 0.1, "sine", 0.03), 120);
  },
  whisper: () => {
    noise(0.18, 0.012, 1400);
    tone(220, 0.12, "sine", 0.008);
  },
  pant: (kind: "in" | "out" = "out") => {
    if (muted) return;
    const audio = ac();
    if (!audio) return;
    const now = audio.currentTime;
    const dur = kind === "in" ? 0.48 : 0.72;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio);
    src.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = kind === "in" ? 0.7 : 0.55;
    if (kind === "in") {
      filter.frequency.setValueAtTime(780, now);
      filter.frequency.exponentialRampToValueAtTime(1680, now + dur);
    } else {
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + dur);
    }
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(kind === "in" ? 0.042 : 0.055, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    tapSfx(g, audio);
    src.start(now);
    src.stop(now + dur + 0.04);
  },
  ribbit: () => {
    tone(310, 0.07, "triangle", 0.02);
    window.setTimeout(() => tone(210, 0.11, "sine", 0.016), 70);
  },
  /** Run 384 PLACE_NAMES: a soft, airy bell that blooms as a place name sharpens (original, built from the same tones). */
  placeReveal: () => {
    count("placeReveal");
    tone(523, 1.5, "sine", 0.01);
    window.setTimeout(() => tone(784, 1.3, "sine", 0.011), 260);
    window.setTimeout(() => tone(1175, 1.2, "sine", 0.01), 620);
    window.setTimeout(() => tone(1568, 1.6, "sine", 0.008), 1020);
    window.setTimeout(() => tone(2349, 1.0, "sine", 0.004), 1180);
  },
  chime: () => {
    const note = (f: number, d: number, g: number) => { if (!discoveryJingleActive()) tone(f, d, "sine", g); };
    queueMicrotask(() => {
      if (discoveryJingleActive()) return;
      note(1046, 0.18, 0.016);
      window.setTimeout(() => note(1318, 0.22, 0.012), 80);
      window.setTimeout(() => note(1568, 0.28, 0.01), 180);
    });
  },
  morning: () => {
    setMusicDuck(true);
    sfx.crow();
    sfx.chirp();
    window.setTimeout(() => tone(523, 0.22, "sine", 0.034), 80);
    window.setTimeout(() => tone(659, 0.22, "sine", 0.032), 240);
    window.setTimeout(() => tone(784, 0.28, "sine", 0.03), 420);
    window.setTimeout(() => tone(1046, 0.42, "sine", 0.028), 640);
    window.setTimeout(() => tone(784, 0.18, "sine", 0.02), 980);
    window.setTimeout(() => tone(1318, 0.55, "sine", 0.026), 1120);
    window.setTimeout(() => sfx.chirp(), 1500);
    window.setTimeout(() => tone(1568, 0.7, "sine", 0.018), 1680);
    window.setTimeout(() => setMusicDuck(false), 2800);
  },
  thud: () => {
    rumble(80, 0.7, 0.35);
    noise(0.1, 0.11, 360); // Run 114: was -73 dB RMS
  },
  cricket: () => {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      window.setTimeout(() => {
        tone(4200 + Math.random() * 700, 0.025, "sine", 0.01);
      }, i * (40 + Math.random() * 30));
    }
  },
  stomp: () => {
    rumble(340, 1, 0.95);
    noise(0.28, 0.07, 110);
    tone(48, 0.32, "sine", 0.09);
    window.setTimeout(() => noise(0.16, 0.04, 70), 80);
    window.setTimeout(() => rumble(180, 0.7, 0.5), 110);
  },
  axeSlam: () => {
    rumble(320, 1, 0.82);
    noise(0.22, 0.055, 180);
    tone(78, 0.22, "sine", 0.05);
    window.setTimeout(() => noise(0.14, 0.032, 140), 70);
    window.setTimeout(() => rumble(140, 0.7, 0.45), 90);
  },
  kingFall: () => {
    rumble(900, 0.95, 0.7);
    noise(0.38, 0.05, 220);
    tone(196, 0.7, "sine", 0.05);
    window.setTimeout(() => tone(164, 0.85, "sine", 0.044), 420);
    window.setTimeout(() => {
      rumble(600, 0.7, 0.5);
      tone(130, 1.1, "triangle", 0.038);
    }, 980);
    window.setTimeout(() => tone(98, 1.35, "sine", 0.032), 1680);
    window.setTimeout(() => {
      rumble(400, 0.45, 0.35);
      tone(73, 1.8, "sine", 0.026);
      noise(0.22, 0.04, 140);
    }, 2500);
    window.setTimeout(() => tone(55, 2.2, "sine", 0.02), 3400);
  },
  doorKnock: () => playClip("door-knock", 0.65),
  potSmash: () => { rumble(120, 0.5, 0.5); playClip("pot-smash", 0.75, { rate: 0.95 + Math.random() * 0.1 }); },
  crateSmash: () => { rumble(160, 0.6, 0.6); playClip("crate-smash", 0.75, { rate: 0.95 + Math.random() * 0.1 }); },
  wallCrumble: () => playClip("wall-crumble-spear", 0.8, { rate: 0.96 + Math.random() * 0.08 }),
  knock: () => {
    noise(0.05, 0.02, 420);
    tone(210, 0.05, "triangle", 0.018);
  },
  heal: () => {
    tone(523, 0.12, "sine", 0.03);
    window.setTimeout(() => tone(659, 0.14, "sine", 0.028), 90);
    window.setTimeout(() => tone(784, 0.16, "sine", 0.026), 180);
    window.setTimeout(() => tone(1047, 0.22, "sine", 0.024), 280);
  },
  equip: () => {
    noise(0.08, 0.022, 1400);
    tone(494, 0.08, "triangle", 0.024);
    window.setTimeout(() => tone(392, 0.1, "sine", 0.02), 70);
  },
  select: () => {
    count("select");
    playClip("quick-confirm", 0.9); // Run 457 ROUND13 quick-select / menu confirm (round 13 QSCONFIRM 1)
    return;
    onBus(V.menuSelect);
  },
  laugh: () => {
    tone(392, 0.09, "sine", 0.02);
    window.setTimeout(() => tone(494, 0.1, "sine", 0.018), 90);
    window.setTimeout(() => tone(330, 0.12, "sine", 0.016), 200);
  },
  lock: () => {
    rumble(35, 0.35, 0.4);
    tone(784, 0.08, "sine", 0.028);
    window.setTimeout(() => tone(1174, 0.12, "sine", 0.022), 60);
  },
  open: () => {
    noise(0.14, 0.02, 600);
    tone(330, 0.12, "sine", 0.024);
    window.setTimeout(() => tone(440, 0.16, "sine", 0.022), 90);
  },
  map: () => {
    tone(349, 0.1, "sine", 0.022);
    window.setTimeout(() => tone(294, 0.14, "sine", 0.02), 80);
  },
  scratch: () => noise(0.05, 0.018, 1800),
  fairy: () => {
    tone(988, 0.08, "sine", 0.02);
    window.setTimeout(() => tone(1319, 0.12, "sine", 0.016), 70);
  },
  locked: () => {
    tone(220, 0.1, "triangle", 0.02);
  },
  push: () => {
    rumble(40, 0.4, 0.25);
    noise(0.06, 0.016, 500);
  },
  /** Stone plate sinking: a low grind and thunk, then the confirm sting. */
  plate: () => {
    count("plate");
    onBus((a, out, t) => {
      V.burst(a, out, t, 0.18, 0.03, "lowpass", 260, 0.6);
      V.thump(a, out, t + 0.12, 140, 60, 0.12, 0.035);
    });
    window.setTimeout(() => { if (!discoveryJingleActive()) sting("yes"); }, 160);
  },
  /** Lever/switch: a mechanical click-clack, then the confirm sting. */
  switch: () => {
    count("switch");
    onBus((a, out, t) => {
      V.burst(a, out, t, 0.03, 0.035, "bandpass", 2600, 2);
      V.burst(a, out, t + 0.07, 0.04, 0.03, "bandpass", 1500, 2);
      V.thump(a, out, t + 0.07, 220, 120, 0.06, 0.02, "triangle");
    });
    window.setTimeout(() => { if (!discoveryJingleActive()) sting("yes"); }, 140);
  },
  key: () => sting("key"),
  chest: () => {
    playClip("treasure-chest-open", 0.6);
    window.setTimeout(() => numeriaChest("common"), 380);
  },
  climb: (wood = true) => {
    if (Math.random() < 0.34) playHeroVocal("effort", 1, 1, 0.35, 1400); // NUM-99: occasional climb effort
    playClip("climb-grab", 0.8, { rate: (wood ? 1 : 0.94) * (0.95 + Math.random() * 0.1) });
  }, // Run 457 ROUND13
  // Run 49: rare chests creak their hinge too (they used to skip the lid sound and only play the jingle).
  chestRare: () => {
    playClip("treasure-chest-open", 0.6);
    window.setTimeout(() => numeriaChest("rare"), 380);
  },
  secret: () => playDiscoveryJingle(),
  /** NUM-237: recorded magical discovery jingle for puzzles, secrets, clues and reveals. */
  secretFound: () => {
    count("secretFound");
    playDiscoveryJingle();
  },
  heart: () => {
    rumble(28, 0.25, 0.45);
    playClip("heart-pick", 0.9); // Run 457 ROUND13 heart pickup
    return;
    tone(880, 0.1, "sine", 0.034);
    window.setTimeout(() => tone(1175, 0.16, "sine", 0.03), 70);
    window.setTimeout(() => tone(1568, 0.2, "sine", 0.022), 150);
  },
  pick: () => playClip("item-pickup", 0.7), // NUM-237: new item pickup sound
  throw: () => {
    rumble(40, 0.45, 0.25);
    noise(0.08, 0.06, 640); // Run 114: was -72 dB RMS
  },
  sledHop: () => playClip("shield-sled-hop", 0.65, { rate: 0.96 + Math.random() * 0.08 }),
  smash: () => {
    rumble(220, 0.9, 0.7);
    noise(0.28, 0.07, 140);
    noise(0.16, 0.04, 420);
    tone(90, 0.18, "triangle", 0.04);
  },
  grind: () => {
    rumble(160, 0.85, 0.55);
    noise(0.42, 0.05, 80);
    noise(0.22, 0.035, 160);
    tone(64, 0.45, "triangle", 0.028);
  },
  /**
   * Run 456 SHIELD_CLIPS (Payton's picks): a hit on the hero's shield plays a recorded clip, random per hit.
   * Steel shield (quests.metalShield): round 6 H1 or round 5 S3. Wooden shield: round 5 W1 or W3.
   * block(false) is the old synthesized thunk, for "can't do that" / not-a-shield uses.
   */
  block: (shield = true) => {
    rumbleKind("block");
    count("block");
    blockN++;
    if (shield) {
      shieldBlockHook?.(); // Run 502 SHIELD_WEAR
      const pool = shieldMetal() ? SHIELD_METAL : SHIELD_WOOD;
      playClip(pool[Math.floor(Math.random() * pool.length)]!, 0.95);
      return;
    }
    noise(0.09, 0.04, 220);
    onBus(V.shieldClang);
  },
  /** Run 456 (Payton's pick round 5 X1): a bomb going off. */
  bomb: () => {
    count("smash");
    rumble(220, 0.9, 0.7);
    playClip("bomb-boom", 1);
  },
  /** Run 456 (round 6 J1 treasure jingle): a big chest's lid heaves open. */
  chestBig: () => {
    playClip("chest-creak", 0.7); // Run 457 ROUND13 chest creak under the jingle
    playClip("chest-big", 0.9);
  },
  /** Run 456 (round 6 K1): a small chest is kicked open. */
  chestKick: () => {
    playClip("chest-creak", 0.45);
    playClip("chest-kick", 1);
  },
  get: () => numeriaChest("major"),
  rooster: () => playRooster(),
  splash: () => {
    rumble(70, 0.45, 0.3);
    playClip("water-splash", 0.75, { rate: 0.95 + Math.random() * 0.1 });
    return;
    noise(0.16, 0.04, 420);
    tone(180, 0.12, "sine", 0.03);
    window.setTimeout(() => noise(0.1, 0.022, 700), 80);
  },
  baa: () => {
    tone(280, 0.08, "sine", 0.022);
    window.setTimeout(() => tone(220, 0.14, "triangle", 0.02), 70);
    window.setTimeout(() => tone(190, 0.16, "sine", 0.016), 180);
  },
  creak: () => {
    noise(0.1, 0.014, 280);
    tone(140, 0.12, "triangle", 0.018);
    window.setTimeout(() => tone(110, 0.1, "sine", 0.012), 90);
  },
  bubble: () => {
    tone(420 + Math.random() * 180, 0.08, "sine", 0.016);
    window.setTimeout(() => tone(280 + Math.random() * 80, 0.1, "sine", 0.012), 40);
  },
  cluck: () => {
    noise(0.07, 0.028, 320 + Math.random() * 80);
    window.setTimeout(() => noise(0.05, 0.018, 240 + Math.random() * 60), 70);
  },
  howl: () => playHowl(),
  /** Brief 20 phase 13: temple boss roar — audible, not clipping; debounce stops stack pain. */
  bossRoar: () => playBossRoar(),
  save: () => {
    rumble(30, 0.2, 0.4);
    tone(523, 0.1, "sine", 0.03);
    window.setTimeout(() => tone(659, 0.12, "sine", 0.028), 80);
    window.setTimeout(() => tone(784, 0.16, "sine", 0.032), 160);
    window.setTimeout(() => tone(1047, 0.28, "sine", 0.026), 260);
  },
  warp: () => {
    rumble(160, 0.55, 0.5);
    noise(0.22, 0.035, 280);
    tone(196, 0.2, "sine", 0.028);
    window.setTimeout(() => tone(294, 0.24, "sine", 0.026), 120);
    window.setTimeout(() => tone(392, 0.3, "triangle", 0.022), 260);
    window.setTimeout(() => tone(523, 0.4, "sine", 0.02), 420);
  },
  wind: () => {
    count("wind");
    noise(0.55, 0.04, 360);
    window.setTimeout(() => noise(0.4, 0.03, 520), 180);
    window.setTimeout(() => noise(0.28, 0.022, 700), 360);
  },
  /** NUM-8 RAFT_SAIL (Run 532): recorded clips only (no new credits). The Gale Leaf fan is the sword whoosh pitched
   *  way down into a big soft leafy gust; boarding is the wooden climb grab; a bank bump is a low wooden thunk. */
  raftFan: () => {
    count("wind");
    playClip("sword-swing", 0.7, { rate: 0.58 + Math.random() * 0.05 });
  },
  raftBoard: () => {
    rumble(30, 0.3, 0.25);
    playClip("climb-grab", 0.8, { rate: 0.82 });
  },
  raftBump: () => {
    rumble(60, 0.45, 0.3);
    playClip("chest-kick", 0.5, { rate: 0.72 });
  },
  sparkle: () => {
    queueMicrotask(() => {
      if (discoveryJingleActive()) return;
      tone(1175, 0.07, "sine", 0.018);
      window.setTimeout(() => { if (!discoveryJingleActive()) tone(1568, 0.1, "sine", 0.016); }, 50);
    });
  },
  dive: () => {
    rumble(50, 0.35, 0.25);
    noise(0.12, 0.028, 380);
    tone(220, 0.1, "sine", 0.02);
  },
  echo: () => {
    rumble(50, 0.3, 0.4);
    tone(392, 0.12, "sine", 0.03);
    window.setTimeout(() => tone(523, 0.14, "sine", 0.028), 90);
    window.setTimeout(() => tone(659, 0.18, "sine", 0.026), 190);
    window.setTimeout(() => tone(392, 0.22, "triangle", 0.02), 340);
  },
  wish: () => {
    tone(659, 0.1, "sine", 0.028);
    window.setTimeout(() => tone(784, 0.12, "sine", 0.026), 80);
    window.setTimeout(() => tone(988, 0.2, "sine", 0.024), 170);
    window.setTimeout(() => tone(1319, 0.28, "sine", 0.018), 280);
  },
  skip: () => {
    rumble(40, 0.25, 0.4);
    tone(659, 0.08, "sine", 0.028);
    window.setTimeout(() => tone(784, 0.1, "sine", 0.026), 60);
    window.setTimeout(() => tone(988, 0.12, "sine", 0.024), 120);
    window.setTimeout(() => tone(1175, 0.16, "sine", 0.02), 190);
  },
  tweet: () => {
    tone(1480 + Math.random() * 220, 0.05, "sine", 0.014);
    window.setTimeout(() => tone(1680 + Math.random() * 180, 0.06, "sine", 0.012), 40);
  },
  fish: () => {
    noise(0.08, 0.018, 700);
    tone(520, 0.06, "sine", 0.012);
  },
  lull: () => {
    tone(392, 0.22, "sine", 0.03);
    window.setTimeout(() => tone(349, 0.24, "sine", 0.028), 200);
    window.setTimeout(() => tone(330, 0.28, "sine", 0.026), 420);
    window.setTimeout(() => tone(294, 0.4, "sine", 0.024), 680);
  },
  mill: () => {
    rumble(80, 0.4, 0.35);
    noise(0.18, 0.03, 180);
    tone(196, 0.2, "triangle", 0.03);
    window.setTimeout(() => tone(247, 0.16, "triangle", 0.024), 140);
  },
  watch: () => {
    tone(523, 0.12, "sine", 0.028);
    window.setTimeout(() => tone(659, 0.14, "sine", 0.026), 90);
    window.setTimeout(() => tone(784, 0.2, "sine", 0.024), 190);
    window.setTimeout(() => tone(1047, 0.28, "sine", 0.018), 320);
  },
  crackle: () => {
    noise(0.06, 0.016, 900);
    tone(180 + Math.random() * 80, 0.05, "sawtooth", 0.008);
  },
  rest: () => {
    tone(330, 0.14, "sine", 0.028);
    window.setTimeout(() => tone(392, 0.16, "sine", 0.026), 110);
    window.setTimeout(() => tone(494, 0.22, "sine", 0.024), 240);
    window.setTimeout(() => tone(330, 0.32, "triangle", 0.02), 400);
  },
  rows: () => {
    noise(0.12, 0.022, 420);
    tone(349, 0.1, "sine", 0.022);
    window.setTimeout(() => tone(440, 0.12, "sine", 0.02), 90);
    window.setTimeout(() => tone(523, 0.16, "sine", 0.018), 180);
  },
  flare: () => {
    rumble(60, 0.35, 0.4);
    noise(0.1, 0.03, 1400);
    tone(880, 0.08, "sine", 0.03);
    window.setTimeout(() => tone(1320, 0.16, "sine", 0.022), 70);
  },
  purse: () => {
    tone(523, 0.08, "triangle", 0.026);
    window.setTimeout(() => tone(659, 0.09, "triangle", 0.024), 70);
    window.setTimeout(() => tone(784, 0.1, "triangle", 0.022), 140);
    window.setTimeout(() => tone(988, 0.14, "triangle", 0.02), 220);
  },
  joke: () => {
    tone(784, 0.07, "square", 0.018);
    window.setTimeout(() => tone(659, 0.07, "square", 0.016), 80);
    window.setTimeout(() => tone(988, 0.1, "square", 0.014), 160);
    window.setTimeout(() => tone(523, 0.12, "triangle", 0.02), 260);
  },
  luck: () => {
    tone(440, 0.1, "sine", 0.026);
    window.setTimeout(() => tone(554, 0.1, "sine", 0.024), 90);
    window.setTimeout(() => tone(659, 0.12, "sine", 0.022), 180);
    window.setTimeout(() => tone(880, 0.2, "sine", 0.02), 280);
  },
  shade: () => {
    tone(196, 0.16, "sine", 0.028);
    window.setTimeout(() => tone(247, 0.18, "sine", 0.024), 140);
    window.setTimeout(() => tone(220, 0.28, "triangle", 0.02), 300);
  },
  loaf: () => {
    tone(392, 0.12, "sine", 0.026);
    window.setTimeout(() => tone(494, 0.12, "sine", 0.024), 110);
    window.setTimeout(() => tone(587, 0.2, "triangle", 0.022), 230);
  },
  root: () => {
    tone(174, 0.18, "triangle", 0.03);
    window.setTimeout(() => tone(220, 0.16, "triangle", 0.026), 140);
    window.setTimeout(() => tone(261, 0.22, "sine", 0.022), 280);
  },
  lamp: () => {
    tone(659, 0.1, "sine", 0.026);
    window.setTimeout(() => tone(784, 0.12, "sine", 0.024), 90);
    window.setTimeout(() => tone(988, 0.18, "sine", 0.02), 200);
  },
  gong: () => {
    rumble(90, 0.55, 0.5);
    tone(110, 0.5, "sine", 0.05);
    window.setTimeout(() => tone(165, 0.4, "triangle", 0.03), 80);
    window.setTimeout(() => tone(220, 0.6, "sine", 0.022), 200);
  },
  tick: () => {
    tone(880, 0.04, "square", 0.012);
  },
  fold: () => {
    tone(330, 0.12, "sine", 0.026);
    window.setTimeout(() => tone(392, 0.12, "sine", 0.022), 110);
    window.setTimeout(() => tone(262, 0.18, "triangle", 0.02), 240);
  },
  hide: () => {
    tone(392, 0.1, "sine", 0.02);
    window.setTimeout(() => tone(330, 0.14, "sine", 0.016), 90);
    window.setTimeout(() => tone(262, 0.22, "triangle", 0.014), 200);
  },
  chalk: () => {
    tone(740, 0.06, "square", 0.012);
    window.setTimeout(() => tone(698, 0.08, "square", 0.01), 70);
    window.setTimeout(() => tone(784, 0.12, "triangle", 0.014), 150);
  },
  name: () => {
    tone(494, 0.12, "sine", 0.022);
    window.setTimeout(() => tone(392, 0.14, "sine", 0.02), 120);
    window.setTimeout(() => tone(587, 0.22, "triangle", 0.018), 260);
  },
  nest: () => {
    tone(880, 0.06, "sine", 0.018);
    window.setTimeout(() => tone(988, 0.07, "sine", 0.016), 80);
    window.setTimeout(() => tone(1174, 0.1, "sine", 0.014), 160);
  },
  drip: () => {
    playCaveDrip(1);
  },
  tide: () => {
    tone(220, 0.16, "sine", 0.028);
    window.setTimeout(() => tone(277, 0.14, "sine", 0.024), 120);
    window.setTimeout(() => tone(330, 0.22, "triangle", 0.02), 260);
  },
  breath: () => {
    tone(196, 0.22, "sine", 0.03);
    window.setTimeout(() => tone(247, 0.2, "sine", 0.024), 160);
    window.setTimeout(() => tone(294, 0.28, "triangle", 0.018), 340);
  },
  heat: () => {
    rumble(70, 0.22, 0.35);
    tone(165, 0.12, "triangle", 0.02);
    window.setTimeout(() => tone(220, 0.1, "square", 0.014), 90);
    window.setTimeout(() => tone(330, 0.16, "triangle", 0.016), 180);
  },
  quiet: () => {
    tone(196, 0.18, "sine", 0.018);
    window.setTimeout(() => tone(175, 0.22, "sine", 0.016), 140);
    window.setTimeout(() => tone(147, 0.3, "triangle", 0.014), 300);
  },
  drift: () => {
    tone(294, 0.14, "sine", 0.024);
    window.setTimeout(() => tone(349, 0.16, "sine", 0.02), 110);
    window.setTimeout(() => tone(440, 0.22, "triangle", 0.018), 240);
  },
};

let roosterEl: HTMLAudioElement | null = null;

function playRooster() {
  if (muted || typeof window === "undefined") return;
  if (!roosterEl) {
    roosterEl = new Audio("/game/sfx/rooster.mp3");
    roosterEl.preload = "auto";
  }
  try {
    roosterEl.pause();
    roosterEl.volume = 0.9;
    roosterEl.currentTime = 0;
    void roosterEl.play();
  } catch {
    /* ignore */
  }
}

let lastHowlAt = 0;
let lastBossRoarAt = 0;
function playHowl() {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const wall = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (wall - lastHowlAt < 650) return; // Brief 20 phase 13: no stacked howls
  lastHowlAt = wall;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const f = audio.createBiquadFilter();
  osc.type = "sine";
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.linearRampToValueAtTime(410, now + 0.65);
  osc.frequency.linearRampToValueAtTime(330, now + 1.1);
  osc.frequency.linearRampToValueAtTime(190, now + 2.15);
  f.type = "lowpass";
  f.frequency.value = 1100;
  g.gain.setValueAtTime(0.0001, now);
  // Run 114 loudness pass, then Brief 20 phase 13: peak 0.013 (was 0.016) so night howls stay under chest/fire.
  g.gain.exponentialRampToValueAtTime(0.013, now + 0.22);
  g.gain.setValueAtTime(0.011, now + 1.1);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
  osc.connect(f);
  f.connect(g);
  tapSfx(g, audio);
  osc.start(now);
  osc.stop(now + 2.25);
}

/** Temple boss roar: shorter, softer than howl; shared debounce so Ashmaw/Thornmantis/Brinecoil never clip. */
function playBossRoar() {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const wall = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (wall - lastBossRoarAt < 900) return;
  lastBossRoarAt = wall;
  count("bossRoar");
  rumble(70, 0.35, 0.28);
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const f = audio.createBiquadFilter();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.linearRampToValueAtTime(180, now + 0.35);
  osc.frequency.linearRampToValueAtTime(90, now + 1.15);
  f.type = "lowpass";
  f.frequency.value = 700;
  g.gain.setValueAtTime(0.0001, now);
  // Peak ~0.011 — clearly audible on iPad typical volume, well under painful/clipping.
  g.gain.exponentialRampToValueAtTime(0.011, now + 0.08);
  g.gain.setValueAtTime(0.008, now + 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
  osc.connect(f);
  f.connect(g);
  tapSfx(g, audio);
  osc.start(now);
  osc.stop(now + 1.3);
  noise(0.35, 0.014, 220);
}

function playGetFanfare() {
  playFanfare("full");
}
type Role = "lead" | "horn" | "pad" | "bass" | "harp" | "piano" | "drum";
type Note = { t: number; f: number; d: number; role?: Role; g?: number };

const THEMES: Record<string, { bpm: number; bars: number; notes: Note[] }> = {
  title: {
    bpm: 96,
    bars: 16,
    notes: (() => {
      const n: Note[] = [];
      const D = 146.83, A = 220, D4 = 293.66, F4 = 349.23, A4 = 440, D5 = 587.33, F5 = 698.46, A5 = 880;
      n.push(
        { t: 0, f: D4, d: 0.45, role: "horn", g: 0.07 },
        { t: 0.5, f: D4, d: 0.4, role: "horn", g: 0.065 },
        { t: 1, f: F4, d: 0.9, role: "horn", g: 0.075 },
        { t: 2, f: A4, d: 0.9, role: "horn", g: 0.078 },
        { t: 3, f: D5, d: 1.8, role: "horn", g: 0.084 },
        { t: 5, f: A4, d: 0.45, role: "lead", g: 0.06 },
        { t: 5.5, f: D5, d: 0.45, role: "lead", g: 0.064 },
        { t: 6, f: F5, d: 0.9, role: "lead", g: 0.07 },
        { t: 7, f: A5, d: 2.2, role: "lead", g: 0.074 },
        { t: 9.4, f: F5, d: 0.45, role: "horn", g: 0.06 },
        { t: 10, f: D5, d: 0.7, role: "horn", g: 0.062 },
        { t: 10.8, f: A4, d: 0.7, role: "horn", g: 0.058 },
        { t: 11.6, f: D5, d: 1.6, role: "horn", g: 0.07 },
        { t: 13.4, f: A4, d: 0.5, role: "lead", g: 0.056 },
        { t: 14, f: F4, d: 0.6, role: "lead", g: 0.054 },
        { t: 14.7, f: D4, d: 2.4, role: "lead", g: 0.06 },
        { t: 0, f: D, d: 8, role: "pad", g: 0.02 },
        { t: 0, f: A, d: 8, role: "pad", g: 0.014 },
        { t: 8, f: 174.61, d: 8, role: "pad", g: 0.02 },
        { t: 8, f: A, d: 8, role: "pad", g: 0.014 },
        { t: 0, f: D, d: 0.5, role: "bass", g: 0.06 },
        { t: 1, f: D, d: 0.5, role: "bass", g: 0.055 },
        { t: 2, f: A, d: 0.5, role: "bass", g: 0.055 },
        { t: 3, f: D, d: 0.7, role: "bass", g: 0.06 },
        { t: 8, f: 174.61, d: 0.5, role: "bass", g: 0.058 },
        { t: 9, f: 174.61, d: 0.5, role: "bass", g: 0.052 },
        { t: 10, f: A, d: 0.5, role: "bass", g: 0.052 },
        { t: 11, f: D, d: 0.8, role: "bass", g: 0.058 },
      );
      return n;
    })(),
  },
  field: {
    bpm: 84,
    bars: 16,
    notes: (() => {
      const n: Note[] = [];
      const D = 146.83, A = 220, F = 174.61, G = 196, D4 = 293.66, F4 = 349.23, G4 = 392, A4 = 440, C5 = 523.25, D5 = 587.33, F5 = 698.46, A5 = 880;
      const roots = [D, D, F, G, D, A, F, D];
      for (let bar = 0; bar < 16; bar++) {
        const r = roots[bar % 8]!;
        n.push({ t: bar * 4, f: r, d: 0.38, role: "bass", g: 0.062 });
        n.push({ t: bar * 4 + 1, f: r, d: 0.32, role: "bass", g: 0.052 });
        n.push({ t: bar * 4 + 2, f: r * 1.5, d: 0.32, role: "bass", g: 0.048 });
        n.push({ t: bar * 4 + 3, f: r, d: 0.34, role: "bass", g: 0.055 });
        n.push({ t: bar * 4, f: r * 2, d: 3.8, role: "pad", g: 0.012 });
      }
      const mel: [number, number, number][] = [
        [0, D4, 0.7], [0.75, A4, 0.22], [1, D5, 1.7],
        [3, C5, 0.35], [3.4, A4, 0.5],
        [4, F4, 0.35], [4.4, G4, 0.35], [4.8, A4, 0.7], [5.6, D5, 1.8],
        [8, A4, 0.35], [8.4, D5, 0.35], [8.8, F5, 0.7], [9.6, A5, 1.5],
        [11.2, F5, 0.35], [11.6, D5, 0.7],
        [12.4, A4, 0.35], [12.8, C5, 0.35], [13.2, D5, 0.7], [14, A4, 0.5], [14.6, D4, 1.4],
        [16, D5, 0.35], [16.4, F5, 0.35], [16.8, A5, 0.7], [17.6, F5, 0.4], [18.1, D5, 1.5],
        [20, A4, 0.3], [20.4, D5, 0.3], [20.8, F5, 0.5], [21.4, G4, 0.4], [21.9, A4, 1.6],
        [24, D4, 0.55], [24.6, A4, 0.25], [25, D5, 0.7], [25.8, F5, 0.9], [26.8, A5, 1.8],
        [28.8, F5, 0.4], [29.3, D5, 0.5], [29.9, A4, 0.5], [30.5, D5, 1.4],
        [32, D4, 0.5], [32.6, F4, 0.35], [33, A4, 0.7], [33.8, D5, 1.0],
        [35, C5, 0.4], [35.5, A4, 0.5], [36.1, F4, 0.5], [36.7, D4, 2.6],
      ];
      for (const [t, f, d] of mel) n.push({ t, f, d, role: "lead", g: 0.072 });
      n.push(
        { t: 1, f: A4, d: 1.6, role: "horn", g: 0.038 },
        { t: 5.6, f: D5, d: 1.8, role: "horn", g: 0.04 },
        { t: 9.6, f: A5, d: 1.5, role: "horn", g: 0.042 },
        { t: 14.6, f: D4, d: 1.4, role: "horn", g: 0.036 },
        { t: 18.1, f: D5, d: 1.6, role: "horn", g: 0.04 },
        { t: 21.9, f: A4, d: 1.6, role: "horn", g: 0.036 },
        { t: 26.8, f: A5, d: 1.8, role: "horn", g: 0.044 },
        { t: 33.8, f: D5, d: 2.0, role: "horn", g: 0.042 },
        { t: 36.7, f: D4, d: 2.4, role: "horn", g: 0.038 },
      );
      return n;
    })(),
  },
  battle: {
    bpm: 108,
    bars: 8,
    notes: (() => {
      const n: Note[] = [];
      const ost = [73.42, 73.42, 73.42, 87.31, 73.42, 73.42, 110, 98];
      for (let bar = 0; bar < 8; bar++) {
        const lift = bar >= 4 ? 1.125 : 1;
        for (let i = 0; i < 8; i++) {
          n.push({ t: bar * 4 + i * 0.5, f: ost[i]! * lift, d: 0.2, role: "bass", g: 0.078 });
        }
        for (let b = 0; b < 4; b++) {
          const snare = b % 2 === 1;
          n.push({
            t: bar * 4 + b,
            f: snare ? 1800 : 52,
            d: snare ? 0.09 : 0.14,
            role: "drum",
            g: snare ? 0.05 : 0.09,
          });
        }
        if (bar % 2 === 1) {
          n.push({ t: bar * 4 + 1.5, f: 1800, d: 0.06, role: "drum", g: 0.028 });
          n.push({ t: bar * 4 + 3.5, f: 1800, d: 0.06, role: "drum", g: 0.028 });
        }
      }
      const lead: Note[] = [
        { t: 0, f: 293.66, d: 0.35, role: "lead", g: 0.078 },
        { t: 0.5, f: 293.66, d: 0.22, role: "lead", g: 0.07 },
        { t: 1, f: 349.23, d: 0.45, role: "lead", g: 0.082 },
        { t: 1.5, f: 440, d: 0.7, role: "lead", g: 0.086 },
        { t: 2.5, f: 392, d: 0.35, role: "lead", g: 0.074 },
        { t: 3, f: 349.23, d: 0.35, role: "lead", g: 0.074 },
        { t: 3.5, f: 329.63, d: 0.45, role: "lead", g: 0.076 },
        { t: 4, f: 293.66, d: 0.3, role: "lead", g: 0.078 },
        { t: 4.5, f: 349.23, d: 0.22, role: "lead", g: 0.074 },
        { t: 5, f: 392, d: 0.35, role: "lead", g: 0.08 },
        { t: 5.5, f: 440, d: 0.45, role: "lead", g: 0.084 },
        { t: 6, f: 523.25, d: 0.35, role: "lead", g: 0.086 },
        { t: 6.5, f: 587.33, d: 1.2, role: "lead", g: 0.09 },
        { t: 8, f: 440, d: 0.28, role: "lead", g: 0.08 },
        { t: 8.5, f: 466.16, d: 0.28, role: "lead", g: 0.08 },
        { t: 9, f: 440, d: 0.35, role: "lead", g: 0.082 },
        { t: 9.5, f: 392, d: 0.45, role: "lead", g: 0.078 },
        { t: 10.5, f: 349.23, d: 0.35, role: "lead", g: 0.076 },
        { t: 11, f: 293.66, d: 0.35, role: "lead", g: 0.076 },
        { t: 11.5, f: 220, d: 0.45, role: "lead", g: 0.074 },
        { t: 12, f: 293.66, d: 0.28, role: "lead", g: 0.08 },
        { t: 12.5, f: 349.23, d: 0.28, role: "lead", g: 0.082 },
        { t: 13, f: 440, d: 0.35, role: "lead", g: 0.086 },
        { t: 13.5, f: 523.25, d: 0.4, role: "lead", g: 0.088 },
        { t: 14, f: 587.33, d: 0.35, role: "lead", g: 0.09 },
        { t: 14.5, f: 698.46, d: 1.3, role: "lead", g: 0.094 },
        { t: 16, f: 587.33, d: 0.4, role: "lead", g: 0.086 },
        { t: 16.5, f: 523.25, d: 0.3, role: "lead", g: 0.082 },
        { t: 17, f: 440, d: 0.35, role: "lead", g: 0.08 },
        { t: 17.5, f: 392, d: 0.3, role: "lead", g: 0.078 },
        { t: 18, f: 349.23, d: 0.35, role: "lead", g: 0.076 },
        { t: 18.5, f: 329.63, d: 0.4, role: "lead", g: 0.076 },
        { t: 19, f: 293.66, d: 0.45, role: "lead", g: 0.08 },
        { t: 19.5, f: 220, d: 0.4, role: "lead", g: 0.074 },
        { t: 20, f: 293.66, d: 0.28, role: "lead", g: 0.082 },
        { t: 20.5, f: 349.23, d: 0.28, role: "lead", g: 0.084 },
        { t: 21, f: 440, d: 0.28, role: "lead", g: 0.086 },
        { t: 21.5, f: 523.25, d: 0.28, role: "lead", g: 0.088 },
        { t: 22, f: 587.33, d: 0.35, role: "lead", g: 0.09 },
        { t: 22.5, f: 698.46, d: 0.4, role: "lead", g: 0.094 },
        { t: 23, f: 880, d: 1.6, role: "lead", g: 0.096 },
        { t: 25, f: 698.46, d: 0.4, role: "lead", g: 0.086 },
        { t: 25.5, f: 587.33, d: 0.35, role: "lead", g: 0.082 },
        { t: 26, f: 523.25, d: 0.4, role: "lead", g: 0.08 },
        { t: 26.5, f: 440, d: 0.4, role: "lead", g: 0.078 },
        { t: 27, f: 392, d: 0.5, role: "lead", g: 0.078 },
        { t: 27.6, f: 349.23, d: 0.5, role: "lead", g: 0.076 },
        { t: 28.2, f: 293.66, d: 1.8, role: "lead", g: 0.084 },
      ];
      n.push(...lead);
      n.push(
        { t: 0, f: 293.66, d: 1.4, role: "horn", g: 0.042 },
        { t: 4, f: 349.23, d: 1.4, role: "horn", g: 0.04 },
        { t: 8, f: 440, d: 1.6, role: "horn", g: 0.044 },
        { t: 12, f: 523.25, d: 1.8, role: "horn", g: 0.046 },
        { t: 16, f: 440, d: 1.5, role: "horn", g: 0.044 },
        { t: 20, f: 587.33, d: 1.8, role: "horn", g: 0.048 },
        { t: 24, f: 698.46, d: 2.2, role: "horn", g: 0.05 },
        { t: 28, f: 293.66, d: 3.2, role: "horn", g: 0.044 },
        { t: 0, f: 146.83, d: 16, role: "pad", g: 0.02 },
        { t: 0, f: 220, d: 16, role: "pad", g: 0.014 },
        { t: 16, f: 174.61, d: 16, role: "pad", g: 0.022 },
        { t: 16, f: 220, d: 16, role: "pad", g: 0.014 },
      );
      return n;
    })(),
  },
  shop: {
    bpm: 84,
    bars: 8,
    notes: [
      { t: 0, f: 659.25, d: 0.7, role: "lead", g: 0.032 },
      { t: 0.8, f: 784, d: 0.5, role: "lead", g: 0.03 },
      { t: 1.4, f: 659.25, d: 0.7, role: "lead", g: 0.03 },
      { t: 2.2, f: 523.25, d: 1, role: "lead", g: 0.028 },
      { t: 3.4, f: 587.33, d: 0.6, role: "lead", g: 0.028 },
      { t: 4.1, f: 659.25, d: 1.2, role: "lead", g: 0.032 },
      { t: 5.5, f: 880, d: 0.8, role: "lead", g: 0.03 },
      { t: 6.4, f: 784, d: 1.8, role: "lead", g: 0.032 },
      { t: 0, f: 329.63, d: 8, role: "pad", g: 0.01 },
      { t: 0, f: 493.88, d: 8, role: "pad", g: 0.008 },
      { t: 8, f: 261.63, d: 4, role: "pad", g: 0.01 },
    ],
  },
  ride: {
    bpm: 92,
    bars: 8,
    notes: (() => {
      const n: Note[] = [];
      const D = 146.83, A = 220, D4 = 293.66, F4 = 349.23, A4 = 440, D5 = 587.33, F5 = 698.46;
      for (let i = 0; i < 16; i++) {
        n.push({ t: i * 0.5, f: i % 2 ? A : D, d: 0.22, role: "bass", g: 0.055 });
      }
      n.push(
        { t: 0, f: D4, d: 0.22, role: "lead", g: 0.07 },
        { t: 0.5, f: F4, d: 0.22, role: "lead", g: 0.068 },
        { t: 1, f: A4, d: 0.45, role: "lead", g: 0.074 },
        { t: 1.6, f: D5, d: 0.7, role: "lead", g: 0.08 },
        { t: 2.4, f: A4, d: 0.3, role: "lead", g: 0.068 },
        { t: 2.8, f: F5, d: 0.9, role: "lead", g: 0.078 },
        { t: 3.8, f: D5, d: 0.45, role: "horn", g: 0.05 },
        { t: 4.4, f: A4, d: 0.3, role: "lead", g: 0.068 },
        { t: 4.8, f: D5, d: 0.3, role: "lead", g: 0.072 },
        { t: 5.2, f: F5, d: 1.1, role: "lead", g: 0.08 },
        { t: 6.4, f: D5, d: 1.4, role: "horn", g: 0.055 },
        { t: 0, f: D, d: 8, role: "pad", g: 0.016 },
        { t: 0, f: A, d: 8, role: "pad", g: 0.01 },
      );
      return n;
    })(),
  },
  town: {
    bpm: 86,
    bars: 8,
    notes: (() => {
      const n: Note[] = [];
      const D = 146.83, A = 220, D4 = 293.66, F4 = 349.23, A4 = 440, D5 = 587.33;
      n.push(
        { t: 0, f: D4, d: 0.7, role: "horn", g: 0.06 },
        { t: 0.8, f: A4, d: 0.35, role: "horn", g: 0.055 },
        { t: 1.2, f: D5, d: 1.4, role: "horn", g: 0.068 },
        { t: 2.8, f: A4, d: 0.45, role: "lead", g: 0.055 },
        { t: 3.4, f: F4, d: 0.7, role: "lead", g: 0.052 },
        { t: 4.2, f: D4, d: 0.45, role: "horn", g: 0.055 },
        { t: 4.8, f: F4, d: 0.45, role: "horn", g: 0.055 },
        { t: 5.4, f: A4, d: 1.8, role: "horn", g: 0.065 },
        { t: 7.4, f: D5, d: 0.5, role: "lead", g: 0.06 },
        { t: 8, f: A4, d: 0.5, role: "lead", g: 0.055 },
        { t: 8.6, f: D4, d: 2.2, role: "horn", g: 0.06 },
        { t: 0, f: D, d: 5, role: "bass", g: 0.05 },
        { t: 5, f: A, d: 5, role: "bass", g: 0.048 },
        { t: 0, f: D, d: 10, role: "pad", g: 0.016 },
        { t: 0, f: A, d: 10, role: "pad", g: 0.01 },
      );
      return n;
    })(),
  },
  keep: {
    bpm: 68,
    bars: 8,
    notes: [
      { t: 0, f: 329.63, d: 2.4, role: "lead", g: 0.03 },
      { t: 2.6, f: 392, d: 2, role: "lead", g: 0.028 },
      { t: 4.8, f: 349.23, d: 2.4, role: "lead", g: 0.03 },
      { t: 7.4, f: 293.66, d: 2.8, role: "lead", g: 0.028 },
      { t: 10.4, f: 329.63, d: 3.2, role: "lead", g: 0.03 },
      { t: 0.6, f: 493.88, d: 3, role: "horn", g: 0.014 },
      { t: 4.8, f: 440, d: 3, role: "horn", g: 0.013 },
      { t: 9.2, f: 392, d: 3.4, role: "horn", g: 0.014 },
      { t: 0, f: 261.63, d: 8, role: "pad", g: 0.012 },
      { t: 0, f: 329.63, d: 8, role: "pad", g: 0.01 },
      { t: 8, f: 220, d: 6, role: "pad", g: 0.012 },
      { t: 8, f: 329.63, d: 6, role: "pad", g: 0.01 },
    ],
  },
  dungeon: {
    bpm: 70,
    bars: 8,
    notes: [
      { t: 0, f: 349.23, d: 1.8, role: "lead", g: 0.026 },
      { t: 2, f: 329.63, d: 1.6, role: "lead", g: 0.024 },
      { t: 3.8, f: 392, d: 2.2, role: "lead", g: 0.028 },
      { t: 6.2, f: 293.66, d: 2, role: "lead", g: 0.024 },
      { t: 8.4, f: 349.23, d: 1.6, role: "lead", g: 0.026 },
      { t: 10.2, f: 440, d: 2.6, role: "lead", g: 0.028 },
      { t: 13.2, f: 392, d: 1.8, role: "lead", g: 0.026 },
      { t: 15.2, f: 329.63, d: 1.6, role: "lead", g: 0.024 },
      { t: 17, f: 349.23, d: 2.4, role: "lead", g: 0.028 },
      { t: 19.6, f: 293.66, d: 2.2, role: "lead", g: 0.024 },
      { t: 22.2, f: 440, d: 3.2, role: "lead", g: 0.03 },
      { t: 1, f: 523.25, d: 2, role: "horn", g: 0.012 },
      { t: 6.4, f: 493.88, d: 2.2, role: "horn", g: 0.012 },
      { t: 10.4, f: 587.33, d: 2.2, role: "horn", g: 0.012 },
      { t: 15.4, f: 523.25, d: 2.4, role: "horn", g: 0.012 },
      { t: 19.8, f: 659.25, d: 2.6, role: "horn", g: 0.013 },
      { t: 0, f: 220, d: 8, role: "pad", g: 0.011 },
      { t: 8, f: 246.94, d: 6, role: "pad", g: 0.011 },
      { t: 14.4, f: 196, d: 6.4, role: "pad", g: 0.011 },
      { t: 21, f: 220, d: 6, role: "pad", g: 0.011 },
    ],
  },
  cook: {
    bpm: 84,
    bars: 8,
    notes: [
      { t: 0, f: 392, d: 0.7, role: "lead", g: 0.03 },
      { t: 0.8, f: 440, d: 0.55, role: "lead", g: 0.028 },
      { t: 1.4, f: 523.25, d: 0.9, role: "lead", g: 0.032 },
      { t: 2.4, f: 440, d: 0.55, role: "lead", g: 0.028 },
      { t: 3, f: 392, d: 0.7, role: "lead", g: 0.03 },
      { t: 3.8, f: 329.63, d: 1.1, role: "lead", g: 0.03 },
      { t: 5.1, f: 349.23, d: 0.55, role: "lead", g: 0.026 },
      { t: 5.7, f: 392, d: 0.7, role: "lead", g: 0.028 },
      { t: 6.5, f: 523.25, d: 1.4, role: "lead", g: 0.032 },
      { t: 8.1, f: 440, d: 1.1, role: "lead", g: 0.028 },
      { t: 9.3, f: 392, d: 1.6, role: "lead", g: 0.03 },
      { t: 0.2, f: 196, d: 4.4, role: "pad", g: 0.012 },
      { t: 4.6, f: 246.94, d: 5.2, role: "pad", g: 0.012 },
      { t: 1.4, f: 783.99, d: 0.35, role: "horn", g: 0.01 },
      { t: 6.5, f: 659.25, d: 0.4, role: "horn", g: 0.01 },
    ],
  },
  chamber: {
    bpm: 64,
    bars: 8,
    notes: [
      { t: 0, f: 523.25, d: 0.9, role: "lead", g: 0.038 },
      { t: 1, f: 659.25, d: 0.9, role: "lead", g: 0.04 },
      { t: 2, f: 783.99, d: 1.2, role: "lead", g: 0.042 },
      { t: 3.3, f: 1046.5, d: 1.8, role: "lead", g: 0.044 },
      { t: 5.3, f: 987.77, d: 0.7, role: "lead", g: 0.036 },
      { t: 6.1, f: 880, d: 0.7, role: "lead", g: 0.036 },
      { t: 6.9, f: 783.99, d: 1.1, role: "lead", g: 0.038 },
      { t: 8.2, f: 659.25, d: 0.8, role: "lead", g: 0.036 },
      { t: 9.1, f: 783.99, d: 1.4, role: "lead", g: 0.04 },
      { t: 10.7, f: 1046.5, d: 2.4, role: "lead", g: 0.044 },
      { t: 0.2, f: 261.63, d: 6, role: "pad", g: 0.014 },
      { t: 6.2, f: 329.63, d: 7, role: "pad", g: 0.014 },
      { t: 1.1, f: 392, d: 4, role: "horn", g: 0.016 },
      { t: 5.4, f: 523.25, d: 4.6, role: "horn", g: 0.016 },
      { t: 10, f: 659.25, d: 3.2, role: "horn", g: 0.015 },
    ],
  },
};

function beatSec(bpm: number) {
  return 60 / bpm;
}

let noiseBuf: AudioBuffer | null = null;

function noiseBuffer(audio: AudioContext) {
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(audio.sampleRate * 0.22);
  noiseBuf = audio.createBuffer(1, len, audio.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function spawnDrum(audio: AudioContext, dest: AudioNode, freq: number, start: number, dur: number, gain: number) {
  const snare = freq > 400;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer(audio);
  const filter = audio.createBiquadFilter();
  filter.type = snare ? "highpass" : "lowpass";
  filter.frequency.value = snare ? 1400 : 180;
  filter.Q.value = snare ? 0.7 : 1.1;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  src.start(start);
  src.stop(start + dur + 0.04);
  voices.push(src);
  if (!snare) {
    const thump = audio.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(freq, start);
    thump.frequency.exponentialRampToValueAtTime(36, start + dur);
    const tg = audio.createGain();
    tg.gain.setValueAtTime(0.0001, start);
    tg.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 1.35), start + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    thump.connect(tg);
    tg.connect(dest);
    thump.start(start);
    thump.stop(start + dur + 0.04);
    voices.push(thump);
  }
}

function stopMusic() {
  if (musicTimer != null) {
    window.clearTimeout(musicTimer);
    musicTimer = null;
  }
  for (const v of voices.splice(0)) {
    try {
      v.stop();
    } catch {
      /* already stopped */
    }
  }
}

function spawnVoice(
  audio: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  role: Role,
  gain: number,
) {
  if (role === "drum") {
    spawnDrum(audio, dest, freq, start, dur, gain);
    return;
  }
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  if (role === "pad") {
    osc.type = "sine";
    filter.frequency.value = 900;
  } else if (role === "horn") {
    osc.type = "sawtooth";
    filter.frequency.value = 1650;
  } else if (role === "bass") {
    osc.type = "triangle";
    filter.frequency.value = 320;
    if (freq < 90) freq = freq * 2;
  } else if (role === "harp" || role === "piano") {
    osc.type = "triangle";
    filter.frequency.value = role === "piano" ? 1900 : 2400;
  } else {
    osc.type = "sawtooth";
    filter.frequency.value = 1800;
  }
  osc.frequency.value = freq;
  const attack = role === "pad" ? 0.7 : role === "horn" ? 0.16 : role === "bass" ? 0.2 : role === "harp" ? 0.02 : role === "piano" ? 0.01 : 0.1;
  const release = role === "harp" ? Math.min(0.45, dur * 0.7) : role === "piano" ? Math.min(2.4, dur * 0.82) : Math.min(0.9, dur * 0.35);
  const peakAt = start + attack;
  const fadeAt = start + Math.max(attack + 0.05, dur - release);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), peakAt);
  if (role === "piano") {
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.38), peakAt + Math.min(0.42, dur * 0.28));
  }
  g.gain.setValueAtTime(Math.max(0.0002, gain * (role === "piano" ? 0.28 : 0.85)), fadeAt);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(filter);
  filter.connect(g);
  if (role === "piano") {
    const body = audio.createOscillator();
    body.type = "sine";
    body.frequency.value = freq;
    const bg = audio.createGain();
    bg.gain.value = 0.55;
    body.connect(bg);
    bg.connect(g);
    body.start(start);
    body.stop(start + dur + 0.03);
    voices.push(body);
    const harm = audio.createOscillator();
    harm.type = "sine";
    harm.frequency.value = freq * 2;
    const hg = audio.createGain();
    hg.gain.value = 0.18;
    harm.connect(hg);
    hg.connect(g);
    harm.start(start);
    harm.stop(start + dur + 0.03);
    voices.push(harm);
  }
  g.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.03);
  voices.push(osc);
}

function scheduleTheme(name: string) {
  if (muted) return;
  const audio = ac();
  const spec = THEMES[name];
  if (!audio || !spec) return;
  const dest = bus(audio);
  const beat = beatSec(spec.bpm);
  let phrase = 0;
  for (const n of spec.notes) {
    phrase = Math.max(phrase, n.t * beat + n.d);
  }
  const start = audio.currentTime + 0.02;
  for (const n of spec.notes) {
    const role = n.role ?? "lead";
    const gain = n.g ?? 0.03;
    const when = start + n.t * beat;
    spawnVoice(audio, dest, n.f, when, n.d, role, gain);
    if (role === "pad") {
      spawnVoice(audio, dest, n.f * 1.006, when, n.d, role, gain * 0.7);
    }
  }
  const overlap = 1.55;
  musicTimer = window.setTimeout(() => {
    voices.length = 0;
    if (theme === name && !muted) scheduleTheme(name);
  }, Math.max(500, (phrase - overlap) * 1000));
}

export function playTheme(name: Parameters<typeof playScore>[0]) {
  stopMusic();
  theme = name === "none" ? null : name === "title" || name === "field" || name === "battle" || name === "shop" || name === "ride" || name === "town" || name === "keep" || name === "dungeon" || name === "cook" || name === "chamber" ? (name as ThemeName) : theme;
  playScore(name);
}

type PipeVoice = {
  osc: OscillatorNode;
  harm: OscillatorNode;
  breath: OscillatorNode;
  vib: OscillatorNode;
  vibG: GainNode;
  g: GainNode;
};

let pipe: PipeVoice | null = null;
let replayTimer: number | null = null;
let pipeAir: AudioBufferSourceNode | null = null;

/** NUM-116: the sustained lesson voice currently sounding (flute / ocarina / trumpet timbre). */
let pipeKind: SongInstrument = "ocarina";
const PIPE_TIMBRE: Record<SongInstrument, { osc: OscillatorType; harm: OscillatorType; harmMul: number; hg: number; bg: number; lp: number; vib: number; attack: number }> = {
  ocarina: { osc: "sine", harm: "triangle", harmMul: 2.02, hg: 0.055, bg: 0.028, lp: 2100, vib: 4.6, attack: 0.06 },
  // breathy woodwind: softer fundamental, airy upper partial, brighter top, quicker vibrato
  flute: { osc: "sine", harm: "sine", harmMul: 3.0, hg: 0.03, bg: 0.05, lp: 3200, vib: 5.4, attack: 0.05 },
  // warm brass: buzzy sawtooth through a low-pass that opens on the attack
  trumpet: { osc: "sawtooth", harm: "square", harmMul: 2.0, hg: 0.035, bg: 0.0, lp: 1500, vib: 5.0, attack: 0.035 },
  harp: { osc: "sine", harm: "triangle", harmMul: 2.02, hg: 0.055, bg: 0.028, lp: 2100, vib: 4.6, attack: 0.06 },
};

export function startOcarina(freq: number, kind: SongInstrument = "ocarina") {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const now = audio.currentTime;
  if (pipe && pipeKind !== kind) stopOcarina();
  if (pipe) {
    try {
      pipe.osc.frequency.setTargetAtTime(freq, now, 0.012);
      pipe.harm.frequency.setTargetAtTime(freq * 2.02, now, 0.012);
      pipe.breath.frequency.setTargetAtTime(freq * 3.01, now, 0.02);
      const cur = Math.max(0.0002, pipe.g.gain.value || 0.05);
      pipe.g.gain.cancelScheduledValues(now);
      pipe.g.gain.setValueAtTime(cur, now);
      pipe.g.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
    } catch {
      /* ignore */
    }
    return;
  }
  const T = PIPE_TIMBRE[kind];
  pipeKind = kind;
  const osc = audio.createOscillator();
  osc.type = T.osc;
  osc.frequency.value = freq;
  const harm = audio.createOscillator();
  harm.type = T.harm;
  harm.frequency.value = freq * T.harmMul;
  const breath = audio.createOscillator();
  breath.type = "sine";
  breath.frequency.value = freq * 3.01;
  const vib = audio.createOscillator();
  vib.frequency.value = 4.6;
  const vibG = audio.createGain();
  vibG.gain.setValueAtTime(0.0001, now);
  vib.frequency.value = T.vib;
  vibG.gain.linearRampToValueAtTime(kind === "trumpet" ? 2.6 : 4.2, now + 0.22);
  vib.connect(vibG);
  vibG.connect(osc.frequency);
  const lp = audio.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = T.lp;
  lp.Q.value = kind === "trumpet" ? 1.1 : 0.7;
  if (kind === "trumpet") {
    // brass "blat": the filter opens as the note speaks
    lp.frequency.setValueAtTime(T.lp * 0.55, now);
    lp.frequency.exponentialRampToValueAtTime(T.lp * 1.6, now + 0.07);
    lp.frequency.exponentialRampToValueAtTime(T.lp, now + 0.25);
  }
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(kind === "trumpet" ? 0.11 : 0.16, now + T.attack);
  const hg = audio.createGain();
  hg.gain.value = T.hg;
  const bg = audio.createGain();
  bg.gain.value = T.bg;
  osc.connect(lp);
  harm.connect(hg);
  hg.connect(lp);
  breath.connect(bg);
  bg.connect(lp);
  let air: AudioBufferSourceNode | null = null;
  if (kind === "flute") {
    // soft breath noise band around the note: the airy chiff of a wooden flute
    const len = Math.floor(audio.sampleRate * 1.0);
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    air = audio.createBufferSource();
    air.buffer = buf;
    air.loop = true;
    const bp = audio.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq * 2;
    bp.Q.value = 1.2;
    const ag = audio.createGain();
    ag.gain.value = 0.05;
    air.connect(bp);
    bp.connect(ag);
    ag.connect(g);
    air.start();
  }
  lp.connect(g);
  tapSfx(g, audio);
  osc.start();
  harm.start();
  breath.start();
  vib.start();
  pipeAir = air;
  pipe = { osc, harm, breath, vib, vibG, g };
}

export function stopOcarina() {
  if (!pipe) return;
  const audio = ac();
  const now = audio ? audio.currentTime : 0;
  const v = pipe;
  pipe = null;
  const pipeAirStop = pipeAir;
  pipeAir = null;
  try {
    const cur = Math.max(0.0002, v.g.gain.value || 0.05);
    v.g.gain.cancelScheduledValues(now);
    v.g.gain.setValueAtTime(cur, now);
    v.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  } catch {
    /* ignore */
  }
  window.setTimeout(() => {
    try {
      v.osc.stop();
      v.harm.stop();
      v.breath.stop();
      v.vib.stop();
      pipeAirStop?.stop();
    } catch {
      /* already stopped */
    }
  }, 160);
}

/** NUM-116: warm plucked harp string — Karplus-Strong-style: a short noise pluck fed through a tuned feedback
 *  delay that loses its highs each pass, so it rings and decays like a real string (never beepy). */
const harpRings = new Set<{ stop: () => void }>();
export function pluckHarp(freq: number, level = 1) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const now = audio.currentTime;
  const sr = audio.sampleRate;
  const f = Math.max(60, Math.min(2400, freq));
  const period = Math.max(2, Math.round(sr / f));
  const ring = 1.9; // seconds of audible ring
  const len = Math.floor(sr * ring);
  const buf = audio.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const line = new Float32Array(period);
  // excitation: softened noise burst (rounded pluck, no click)
  let prev = 0;
  for (let i = 0; i < period; i++) {
    const n = Math.random() * 2 - 1;
    prev = prev * 0.45 + n * 0.55;
    line[i] = prev;
  }
  const decay = Math.pow(0.001, period / (sr * ring * 0.9));
  let idx = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const cur = line[idx]!;
    const nxt = line[(idx + 1) % period]!;
    out[i] = cur;
    lp = 0.5 * (cur + nxt);
    line[idx] = lp * decay;
    idx = (idx + 1) % period;
  }
  const src = audio.createBufferSource();
  src.buffer = buf;
  const body = audio.createBiquadFilter();
  body.type = "lowpass";
  body.frequency.value = 4200;
  body.Q.value = 0.6;
  const g = audio.createGain();
  const peak = 0.42 * level * sfxMix;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), now + 0.004);
  // gentle harmonic shimmer: a quiet octave partial that fades faster than the string
  const sh = audio.createOscillator();
  sh.type = "sine";
  sh.frequency.value = f * 2;
  const sg = audio.createGain();
  sg.gain.setValueAtTime(0.0001, now);
  sg.gain.linearRampToValueAtTime(Math.max(0.0002, 0.035 * level * sfxMix), now + 0.006);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  src.connect(body);
  body.connect(g);
  sh.connect(sg);
  sg.connect(g);
  tapSfx(g, audio);
  src.start(now);
  sh.start(now);
  sh.stop(now + 0.6);
  const voice = {
    stop: () => {
      try {
        const t = audio.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(Math.max(0.0002, g.gain.value), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        src.stop(t + 0.1);
      } catch {
        /* already stopped */
      }
    },
  };
  harpRings.add(voice);
  src.onended = () => {
    harpRings.delete(voice);
    src.disconnect();
    body.disconnect();
    g.disconnect();
  };
}

/** NUM-116: a song teacher plays one lesson note on their own instrument. */
export function playTeacherNote(freq: number, inst: SongInstrument, note = "") {
  if (inst === "harp") {
    stopOcarina();
    pluckHarp(freq, 0.9);
    markTeacherPluck(note);
    return;
  }
  startOcarina(freq, inst);
}

/** NUM-116: the hero plucks one harp note (sound + visible pluck pulse). */
export function playHeroHarpNote(freq: number, note = "") {
  pluckHarp(freq);
  markHarpPluck(note);
}

/** Stops every ringing harp string (putting the harp away / skipping). */
export function stopHarp() {
  for (const v of [...harpRings]) v.stop();
  harpRings.clear();
}

export function muffleOcarina(freq: number) {
  if (muted) return;
  stopOcarina();
  const audio = ac();
  if (!audio) return;
  startOcarina(freq);
  if (!pipe) return;
  const now = audio.currentTime;
  try {
    pipe.g.gain.cancelScheduledValues(now);
    pipe.g.gain.setValueAtTime(0.018, now);
    pipe.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  } catch {
    /* ignore */
  }
  window.setTimeout(() => stopOcarina(), 130);
}

export function replayOcarinaSong(notes: string[], freqs: Record<string, number>, done: () => void, beats?: number[]) {
  if (replayTimer != null) window.clearTimeout(replayTimer);
  stopOcarina();
  let i = 0;
  const beatMs = 280;
  // NUM-116: the hero replays a finished song on the Harp — one warm pluck per note.
  const step = () => {
    if (i >= notes.length) {
      replayTimer = null;
      done();
      return;
    }
    const n = notes[i]!;
    const f = freqs[n] ?? 440;
    playHeroHarpNote(f, n);
    const holdBeats = beats?.[i] ?? (i === notes.length - 1 ? 1.8 : 1);
    const hold = Math.max(140, holdBeats * beatMs);
    i += 1;
    const last = i >= notes.length;
    replayTimer = window.setTimeout(() => {
      replayTimer = window.setTimeout(step, last ? 60 : 28);
    }, hold);
  };
  step();
}

/** Run 152 DAD_BATTLE audio: original recorded clips (ElevenLabs-made for Numera) played through Web Audio. */
const clipBufs = new Map<string, Promise<AudioBuffer | null>>();
const clipLive = new Set<AudioBufferSourceNode>();
/** Run 503: replaced clips whose file name stayed the same get a version query, so a CDN/browser copy of the old file (cached up to 4 h) is not reused. */
const CLIP_VER: Record<string, string> = { "discovery-jingle": "?v=piano1", "hero-swing-1": "?v=503", "hero-swing-2": "?v=503", "music-village": "?v=149", "music-battle": "?v=549" };
export function loadClip(name: string) {
  const audio = ac();
  if (!audio) return Promise.resolve(null);
  let p = clipBufs.get(name);
  if (!p) {
    p = fetch(`/game/sfx/${name}.mp3${CLIP_VER[name] ?? ""}`)
      .then((r) => r.arrayBuffer())
      .then((b) => audio.decodeAudioData(b))
      .catch(() => null);
    clipBufs.set(name, p);
  }
  return p;
}
/** Run 154: optional stereo pan (-1..1), playback rate (pitch variety) and looping (the battle beds). */
export function playClip(nameIn: string, vol = 1, opt?: { pan?: number; rate?: number; loop?: boolean }) {
  if (muted) return;
  if (isHeroBabble(nameIn)) return; // NUM-99 (Kal): no gibberish babble for the hero in cutscenes
  const name = heroGaspClip(nameIn) ?? heroClipFor(nameIn, heroAgeNow.age); // NUM-59: the 15-year-old's lower voice
  const audio = ac();
  if (!audio) return;
  void loadClip(name).then((buf) => {
    if (!buf || muted) return;
    const src = audio.createBufferSource();
    const g = audio.createGain();
    g.gain.value = vol * sfxMix;
    src.buffer = buf;
    if (opt?.rate) src.playbackRate.value = opt.rate;
    if (opt?.loop) src.loop = true;
    if (opt?.pan && typeof audio.createStereoPanner === "function") {
      const pn = audio.createStereoPanner();
      pn.pan.value = Math.max(-1, Math.min(1, opt.pan));
      src.connect(g).connect(pn).connect(audio.destination);
    } else src.connect(g).connect(audio.destination);
    clipLive.add(src);
    src.onended = () => clipLive.delete(src);
    src.start();
  });
}
/** Run 454 HERO_VOICE (Payton t1317u, t1320u): his picked hero voice clips (round 11: round 7 takes, -1 semitone, cleaned up)
 * on the hero's own jumps and sword swings. Random pick, never the same clip twice in a row, at most one voice per 0.25 s
 * per kind. Silent if a clip fails to load (playClip ignores load failures). */
const heroVoiceLast: Record<string, number> = {};
const heroVoiceAt: Record<string, number> = {};
/** NUM-99: play one hero vocal action with the unified age profile. Both players use the same age. */
export function playHeroVocal(action: HeroVocalAction, player: 1 | 2 = 1, variant = 1, vol = 0.55, gapMs = 250) {
  try {
    const key = player + ":" + action;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - (heroVoiceAt[key] ?? -1e9) < gapMs) return;
    heroVoiceAt[key] = now;
    playClip(heroVocalClip(action, variant, undefined, heroAgeNow.age), vol);
  } catch {
    /* stay silent */
  }
}
/** Old cutscene babble clip names for the hero: never played now (Kal wants real words in cutscenes). */
export function isHeroBabble(name: string) {
  return name === "hero-babble" || name === "hero-teen-babble";
}
/** The cutscene surprised gasp, in the hero's own age-based voice. */
export function heroGaspClip(name: string): string | null {
  if (name !== "hero-gasp" && name !== "hero-teen-gasp") return null;
  return heroVocalClip("gasp", 1, undefined, heroAgeNow.age);
}
let heroVoicesPreloaded = false;
function preloadHeroVoices() {
  if (heroVoicesPreloaded) return;
  heroVoicesPreloaded = true;
  for (const p of HERO_VOICE_PROFILES) for (const f of heroProfileFiles(p)) void loadClip(f);
}
/** Run 454 HERO_VOICE (Payton t1317u, t1320u): the hero's voice on his own jumps and sword swings.
 * NUM-99: the clip comes from the hero's age profile. Jumps always use jump-3 (Payton's pick); swings pick
 * at random, never the same twice. At most one voice per 0.25 s per kind. Silent if a clip fails to load. */
export function heroVoice(kind: "jump" | "swing", vol = 0.55, player: 1 | 2 = 1) {
  try {
    preloadHeroVoices();
    const key = player + ":" + kind;
    let i = kind === "jump" ? 3 : 1 + Math.floor(Math.random() * 3);
    if (kind !== "jump") {
      const last = heroVoiceLast[key] ?? 0;
      if (i === last) i = (i % 3) + 1;
      if (i === last) i = (i % 3) + 1;
    }
    heroVoiceLast[key] = i;
    playHeroVocal(kind, player, i, vol);
  } catch {
    /* stay silent */
  }
}

/** Run 424: a one-shot clip you can cut short (the grapple chain stops when the hook lands). Silent if it fails to load. */
export function playClipHandle(nameIn: string, vol = 1, rate = 1, loop = false) {
  const name = heroGaspClip(nameIn) ?? heroClipFor(nameIn, heroAgeNow.age); // NUM-59
  const audio = ac();
  let src: AudioBufferSourceNode | null = null;
  let g: GainNode | null = null;
  let stopped = false;
  if (audio && !muted)
    void loadClip(name).then((buf) => {
      if (!buf || muted || stopped) return;
      src = audio.createBufferSource();
      g = audio.createGain();
      g.gain.value = vol * sfxMix;
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.loop = loop; // Run 493 STORM: looping ambience (rain) that can be faded out
      src.connect(g).connect(audio.destination);
      clipLive.add(src);
      const me = src;
      src.onended = () => clipLive.delete(me);
      src.start();
    });
  return {
    stop(fade = 0.12) {
      stopped = true;
      if (!audio || !src || !g) return;
      const s0 = src;
      g.gain.cancelScheduledValues(audio.currentTime);
      g.gain.setValueAtTime(g.gain.value, audio.currentTime);
      g.gain.linearRampToValueAtTime(0, audio.currentTime + fade);
      window.setTimeout(() => {
        try {
          s0.stop();
        } catch {
          /* ended */
        }
        clipLive.delete(s0);
      }, fade * 1000 + 50);
    },
  };
}
/** Run 154: a looping clip (battle bed) with its own fade-out handle. */
export function loopClip(name: string, vol = 1) {
  const audio = ac();
  let src: AudioBufferSourceNode | null = null;
  let g: GainNode | null = null;
  let stopped = false;
  if (audio && !muted)
    void loadClip(name).then((buf) => {
      if (!buf || muted || stopped) return;
      src = audio.createBufferSource();
      g = audio.createGain();
      g.gain.setValueAtTime(0, audio.currentTime);
      g.gain.linearRampToValueAtTime(vol * sfxMix, audio.currentTime + 0.6);
      src.buffer = buf;
      src.loop = true;
      src.connect(g).connect(audio.destination);
      clipLive.add(src);
      src.start();
    });
  return {
    stop(fade = 0.4) {
      stopped = true;
      if (!audio || !src || !g) return;
      const s0 = src;
      g.gain.cancelScheduledValues(audio.currentTime);
      g.gain.setValueAtTime(g.gain.value, audio.currentTime);
      g.gain.linearRampToValueAtTime(0, audio.currentTime + fade);
      window.setTimeout(() => {
        try {
          s0.stop();
        } catch {
          /* ended */
        }
        clipLive.delete(s0);
      }, fade * 1000 + 50);
    },
  };
}
export type AdjustableLoop = { set: (vol: number) => void; stop: (fade?: number) => void };
/** A continuous effect loop that follows mute and the current volume settings. */
export function adjustableLoop(name: string, ambience = false): AdjustableLoop {
  const audio = ac();
  let src: AudioBufferSourceNode | null = null;
  let g: GainNode | null = null;
  let stopped = false;
  let vol = 0;
  let applied = -1;
  if (audio)
    void loadClip(name).then((buf) => {
      if (!buf || stopped) return;
      src = audio.createBufferSource();
      g = audio.createGain();
      g.gain.value = 0;
      src.buffer = buf;
      src.loop = true;
      src.connect(g).connect(audio.destination);
      clipLive.add(src);
      const me = src;
      src.onended = () => { clipLive.delete(me); me.disconnect(); g?.disconnect(); };
      src.start();
    });
  return {
    set(v: number) {
      vol = v;
      if (!audio || !g || stopped) return;
      const target = muted ? 0 : vol * Math.max(0, ambience ? getAmbMix() : sfxMix);
      if (Math.abs(target - applied) < 0.002) return;
      applied = target;
      g.gain.setTargetAtTime(target, audio.currentTime, ambience ? 0.8 : 0.06);
    },
    stop(fade = 0.15) {
      if (stopped) return;
      stopped = true;
      if (!audio || !src || !g) return;
      const s0 = src;
      g.gain.cancelScheduledValues(audio.currentTime);
      g.gain.setValueAtTime(g.gain.value, audio.currentTime);
      g.gain.linearRampToValueAtTime(0, audio.currentTime + fade);
      try { s0.stop(audio.currentTime + fade + 0.02); } catch { /* ended */ }
    },
  };
}

export function stopClips() {
  for (const s of clipLive) {
    try {
      s.stop();
    } catch {
      /* ended */
    }
  }
  clipLive.clear();
}

// Run 430 BABBLE: villager babble chunks play through the clip player (babble.ts slots stay null until picked).
import { setBabblePlayer } from "./babble";
setBabblePlayer((name, vol, opt) => playClip(name, vol, opt));

// Run 456 CLIP_MUSIC: the recorded music beds, title song and wind (clipMusic.ts) share this file's context and clip loader.
setClipMusicHost({ ctx: ac, load: loadClip, music: getMusicMix, amb: getAmbMix, release: (name) => clipBufs.delete(name) });
setAmbienceHost(ac, getAmbMix);

// Run 499 SIMPLE_SPARKS (NUM-42): the steel shield rings with the sword clang (NUM-52 candidate A1).
const SHIELD_METAL = ["shield-block-metal"];
const SHIELD_WOOD = ["shield-block-wood"];
let shieldMetal: () => boolean = () => false;
let shieldBlockHook: (() => void) | null = null;
/** Run 502 SHIELD_WEAR: called on every real hero shield block (block(false) is the "can't do that" thunk). */
export function setShieldBlockHook(fn: () => void) {
  shieldBlockHook = fn;
}

/** The world registers how to tell which shield the hero carries (the Market's steel shield, quests.metalShield). */
export function setShieldMetalProbe(fn: () => boolean) {
  shieldMetal = fn;
}

/** NUM-111: sparkle clips retained for reference; NUM-177 hits use recorded body thumps. */
export const NUM111_CLIPS = { sparkHit: "spark-hit-111", sparkHeavy: "spark-heavy-111", hopBoing: "hop-boing-111" } as const;
function playClipOrFallback(name: string, fallback: string, vol: number, rate: number, pan?: number) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  void loadClip(name).then((buf) => {
    playClip(buf ? name : fallback, buf ? vol : vol * 0.7, { rate, pan });
  });
}
let bodyHitsPreloaded = false;
/** NUM-177: one recorded impact per hit; metal only for actual armor or shields. */
export function foeHitSfx(sound: FoeHitSound, heavy = false, volume = 1) {
  if (muted || volume <= 0) return;
  count(sound === "thump" ? (heavy ? "body-hit-heavy" : "body-hit") : "foe-hit-" + sound);
  if (sound === "thump") {
    const hit = pickBodyHit(heavy);
    if (!ac()) return;
    void loadClip(hit.clip).then(async (buf) => {
      if (muted) return;
      const vol = Math.min(1.35, hit.volume * volume);
      if (buf) {
        playClip(hit.clip, vol, { rate: hit.rate });
        return;
      }
      for (const other of BODY_HIT_CLIPS) {
        if (other === hit.clip) continue;
        if (await loadClip(other)) {
          if (!muted) playClip(other, vol, { rate: hit.rate });
          return;
        }
      }
    });
    return;
  }
  const rate = (heavy ? 0.92 : 1) * (0.96 + Math.random() * 0.08);
  const clip = sound === "wood"
    ? (Math.random() < 0.5 ? "shield-wood-1" : "shield-wood-2")
    : sound === "stone" ? "hit-rock" : "hit-metal";
  playClip(clip, Math.min(1, (heavy ? 1 : 0.85) * volume), { rate });
}

let hopSfxAt = -1e9;
/** Soft boing when a nearby jumpy foe / critter hops. sx/sz: where it hopped (fades with distance). */
export function hopBoingSfx(sx: number, sz: number, heroX: number, heroZ: number, vol = 0.22, pitch = 1) {
  try {
    const d = Math.hypot(sx - heroX, sz - heroZ);
    const k = Math.max(0, 1 - d / 26);
    if (k <= 0.05) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - hopSfxAt < 140) return; // never a chorus of boings
    hopSfxAt = now;
    count("hop-boing-111");
    playClipOrFallback(NUM111_CLIPS.hopBoing, "foe-hop", vol * k * (0.9 + Math.random() * 0.2), pitch * (0.93 + Math.random() * 0.14));
  } catch {
    /* stay silent */
  }
}

/**
 * NUM-113 (Kal, Dec 21): Stylized Hurricane Spin whoosh and cartoon dizzy tweeting-birds SFX.
 * Replaces the old synthesized Grok spin sound effect (never uses synthesized/beepy WebAudio).
 */
export const NUM113_CLIPS = {
  spinHurricane: "spin-hurricane-113",
  dizzyBirds: "dizzy-birds-113",
} as const;

let spinSfxAt = -1e9;
/** Play the stylized Hurricane Spin whoosh (quick spin slightly higher & brisker; hurricane spin full whirlwind). */
export function spinHurricaneSfx(hurricane = true, tier = 2) {
  try {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - spinSfxAt < 120) return;
    spinSfxAt = now;
    count(NUM113_CLIPS.spinHurricane);
    const vol = hurricane ? (tier >= 3 ? 0.96 : 0.88) : 0.72;
    const rate = hurricane ? (tier >= 3 ? 0.96 : 1.0) : 1.18;
    playClip(NUM113_CLIPS.spinHurricane, vol, { rate });
  } catch {
    /* stay silent */
  }
}

let dizzySfxAt = -1e9;
/** Play the cartoon dizzy tweeting-birds sound effect right after a long crazy Hurricane Spin finishes. */
export function dizzyBirdsSfx() {
  try {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - dizzySfxAt < 900) return;
    dizzySfxAt = now;
    count(NUM113_CLIPS.dizzyBirds);
    playClip(NUM113_CLIPS.dizzyBirds, 0.88, { rate: 0.98 + Math.random() * 0.05 });
  } catch {
    /* stay silent */
  }
}
