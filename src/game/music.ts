import { gameClock, live } from "./world3d/live";
import { ScorePlayer } from "./score/engine";
import { themeForBed } from "./score/score";
import { clipMusicScene, clipMusicTick, clipWindScene, stopClipMusic } from "./clipMusic";
import { villageAmount, villageNightLevel } from "./musicMix";
import { alertedSoldiers } from "./world3d/soldiers/soldierAlert";
import { useGame } from "./store";
import { ambienceScene } from "./ambience";

type Role = "lead" | "horn" | "pad" | "bass" | "harp" | "drum" | "chime" | "choir" | "pluck";
type Note = { t: number; f: number; d: number; role: Role; g?: number };
type Bed =
  | "title"
  | "field"
  | "night"
  | "town"
  | "forest"
  | "water"
  | "battle"
  | "boss"
  | "dungeon"
  | "keep"
  | "cook"
  | "chamber"
  | "ride"
  | "shop"
  | "ending"
  | "files"
  | "snow"
  | "none";

const C3 = 130.81, D3 = 146.83, E3 = 164.81, F3 = 174.61, Fs3 = 185.0, G3 = 196.0, A3 = 220.0, B3 = 246.94;
const C4 = 261.63, D4 = 293.66, E4 = 329.63, F4 = 349.23, G4 = 392.0, A4 = 440.0, B4 = 493.88;
const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880.0;
const Fs4 = 369.99, Fs5 = 739.99;

type Tune = [number, number, number][];

/** Green Meadow — a real tune you can hum: walk up, sit, then come home. */
const FIELD_TUNE: Tune = [
  [0, C4, 0.5], [0.5, D4, 0.5], [1, E4, 1], [2, G4, 0.5], [2.5, A4, 1.5],
  [4, G4, 0.5], [4.5, E4, 0.5], [5, D4, 1], [6, C4, 2],
  [8, E4, 0.5], [8.5, G4, 0.5], [9, A4, 1], [10, C5, 0.5], [10.5, A4, 1.5],
  [12, G4, 0.5], [12.5, E4, 0.5], [13, D4, 0.5], [13.5, E4, 0.5], [14, C4, 2],
  [16, F4, 0.5], [16.5, A4, 0.5], [17, C5, 1], [18, A4, 0.5], [18.5, G4, 1.5],
  [20, E4, 0.5], [20.5, G4, 0.5], [21, B4, 1], [22, G4, 0.5], [22.5, A4, 1.5],
  [24, C5, 0.5], [24.5, G4, 0.5], [25, E4, 1], [26, D4, 0.5], [26.5, E4, 0.5], [27, C4, 1],
  [28, D4, 0.5], [28.5, F4, 0.5], [29, E4, 1], [30, D4, 0.5], [30.5, C4, 1.5],
];

const NIGHT_TUNE: Tune = [
  [0, A3, 1], [1, C4, 1], [2, E4, 1.5], [3.5, D4, 0.5],
  [4, C4, 1], [5, A3, 2], [7, G3, 1],
  [8, A3, 0.5], [8.5, C4, 0.5], [9, E4, 1], [10, G4, 1.5], [11.5, E4, 0.5],
  [12, D4, 1], [13, C4, 1], [14, A3, 2],
  [16, E4, 1], [17, G4, 1], [18, A4, 1.5], [19.5, G4, 0.5],
  [20, E4, 1], [21, D4, 1], [22, C4, 1], [23, A3, 1],
  [24, C4, 0.5], [24.5, E4, 0.5], [25, G4, 1], [26, E4, 1], [27, D4, 1], [28, C4, 1], [29, A3, 3],
];

const TOWN_TUNE: Tune = [
  [0, G4, 0.5], [0.5, E4, 0.25], [0.75, G4, 0.25], [1, A4, 0.5], [1.5, G4, 0.5],
  [2, E4, 0.5], [2.5, D4, 0.5], [3, C4, 1],
  [4, E4, 0.5], [4.5, G4, 0.5], [5, C5, 0.5], [5.5, A4, 0.5],
  [6, G4, 0.5], [6.5, E4, 0.5], [7, D4, 1],
  [8, C4, 0.25], [8.25, D4, 0.25], [8.5, E4, 0.5], [9, G4, 0.5], [9.5, A4, 0.5],
  [10, C5, 1], [11, A4, 0.5], [11.5, G4, 0.5],
  [12, E4, 0.5], [12.5, C4, 0.5], [13, D4, 0.5], [13.5, E4, 0.5], [14, C4, 2],
];

const DUNGEON_TUNE: Tune = [
  [0, D3, 1.5], [1.5, F3, 1.5], [3, A3, 2],
  [5, G3, 1], [6, F3, 1], [7, E3, 1],
  [8, D3, 0.5], [8.5, F3, 0.5], [9, A3, 1], [10, C4, 1.5], [11.5, A3, 0.5],
  [12, G3, 1], [13, A3, 1], [14, F3, 2],
  [16, A3, 1], [17, C4, 1], [18, D4, 1.5], [19.5, C4, 0.5],
  [20, A3, 1], [21, G3, 1], [22, F3, 1], [23, D3, 1],
  [24, F3, 1], [25, A3, 1], [26, C4, 1], [27, A3, 1], [28, G3, 1], [29, F3, 1], [30, D3, 2],
];

const BATTLE_TUNE: Tune = [
  [0, A3, 0.25], [0.25, C4, 0.25], [0.5, E4, 0.5], [1, A4, 0.5], [1.5, G4, 0.25], [1.75, A4, 0.25],
  [2, E4, 0.5], [2.5, C4, 0.5], [3, D4, 0.5], [3.5, E4, 0.5],
  [4, A3, 0.25], [4.25, C4, 0.25], [4.5, E4, 0.5], [5, A4, 0.5], [5.5, C5, 1],
  [6.5, B4, 0.5], [7, A4, 1],
  [8, E4, 0.5], [8.5, G4, 0.5], [9, A4, 0.5], [9.5, C5, 0.5],
  [10, B4, 0.5], [10.5, A4, 0.5], [11, G4, 0.5], [11.5, E4, 0.5],
  [12, A4, 0.25], [12.25, C5, 0.25], [12.5, E5, 0.5], [13, C5, 0.5], [13.5, A4, 0.5],
  [14, G4, 0.5], [14.5, E4, 0.5], [15, A3, 1],
];

const KEEP_TUNE: Tune = [
  [0, C4, 1.5], [1.5, E4, 1.5], [3, G4, 2],
  [5, F4, 1], [6, E4, 1], [7, D4, 1],
  [8, C4, 1], [9, G3, 1], [10, A3, 1.5], [11.5, C4, 0.5],
  [12, E4, 1], [13, D4, 1], [14, C4, 2],
  [16, G4, 1.5], [17.5, E4, 1.5], [19, C5, 2],
  [21, A4, 1], [22, G4, 1], [23, E4, 1],
  [24, F4, 1], [25, E4, 1], [26, D4, 1], [27, E4, 1], [28, C4, 4],
];

const FILES_TUNE: Tune = [
  [0, A3, 3], [3, E4, 2.5], [5.5, D4, 2], [7.5, C4, 2.5],
  [10, E4, 2], [12, A4, 3], [15, G4, 2], [17, E4, 2.5],
  [19.5, D4, 2], [21.5, C4, 2], [23.5, A3, 4.5],
  [28, E3, 2], [30, A3, 4],
];

const WATER_TUNE: Tune = [
  [0, E4, 1], [1, G4, 1], [2, A4, 1.5], [3.5, G4, 0.5],
  [4, E4, 1], [5, D4, 1], [6, C4, 2],
  [8, G4, 0.5], [8.5, A4, 0.5], [9, C5, 1], [10, A4, 1], [11, G4, 1],
  [12, E4, 1], [13, G4, 1], [14, A4, 2],
  [16, C5, 1], [17, E5, 1], [18, D5, 1.5], [19.5, C5, 0.5],
  [20, A4, 1], [21, G4, 1], [22, E4, 1], [23, C4, 1],
  [24, D4, 1], [25, E4, 1], [26, G4, 1], [27, E4, 1], [28, D4, 1], [29, C4, 3],
];

const THEME = FIELD_TUNE;

function tuneFor(kind: Bed): Tune {
  if (kind === "night") return NIGHT_TUNE;
  if (kind === "town" || kind === "shop" || kind === "cook") return TOWN_TUNE;
  if (kind === "dungeon") return DUNGEON_TUNE;
  if (kind === "battle" || kind === "boss" || kind === "ride") return BATTLE_TUNE;
  if (kind === "keep" || kind === "chamber") return KEEP_TUNE;
  if (kind === "files") return FILES_TUNE;
  if (kind === "water") return WATER_TUNE;
  if (kind === "forest") return NIGHT_TUNE.map(([t, f, d]) => [t, f * 1.122, d] as [number, number, number]);
  return FIELD_TUNE;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let talkBus: GainNode | null = null;
let ambBus: GainNode | null = null;
let player: ScorePlayer | null = null;
let curWorld: string | null = null;
let ambMix = 1;
let verb: DelayNode | null = null;
let verbGain: GainNode | null = null;
let hip: BiquadFilterNode | null = null;
let air: BiquadFilterNode | null = null;

let musicMix = 1;
let sfxMix = 1;
let talkMix = 1;
let masterMix = 1;
let muted = false;
let ducked = false;
let hidden = false;
let bed: Bed = "none";
let pendingTheme: Bed | "none" | null = null;
let nextBed: Bed | null = null;
let timer: number | null = null;
const voices: AudioScheduledSourceNode[] = [];
let phraseGen = 0;
let waterGain: GainNode | null = null;
let fallGain: GainNode | null = null;
let waterOn = false;
let waterPanN: StereoPannerNode | null = null;
let fallPanN: StereoPannerNode | null = null;

function ensureWater(audio: AudioContext) {
  if (waterOn || !ambBus) return;
  waterOn = true;
  const loop = (freq: number, q: number) => {
    const src = audio.createBufferSource();
    src.buffer = noiseBuf(audio);
    src.loop = true;
    const f = audio.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = audio.createGain();
    g.gain.value = 0;
    src.connect(f);
    f.connect(g);
    const pan = audio.createStereoPanner ? audio.createStereoPanner() : null;
    if (pan) {
      g.connect(pan);
      pan.connect(ambBus!);
    } else g.connect(ambBus!);
    src.start();
    return { g, pan };
  };
  const wl = loop(520, 0.4);
  const fl = loop(280, 0.2);
  waterGain = wl.g;
  waterPanN = wl.pan;
  fallGain = fl.g;
  fallPanN = fl.pan;
}
/** Persistent ambient layers on the ambient bus: built once, only their gains move (no per-tick nodes). */
type AmbLayers = { wind: GainNode; windF: BiquadFilterNode; insects: GainNode; village: GainNode; fire: GainNode; drone: GainNode; droneF: BiquadFilterNode; droneO: OscillatorNode };
let amb: AmbLayers | null = null;
function ensureAmbLayers(audio: AudioContext) {
  if (amb || !ambBus) return;
  const loop = (type: BiquadFilterType, freq: number, q: number) => {
    const src = audio.createBufferSource();
    src.buffer = noiseBuf(audio);
    src.loop = true;
    src.loopStart = Math.random() * 0.4;
    const f = audio.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = audio.createGain();
    g.gain.value = 0;
    src.connect(f);
    f.connect(g);
    g.connect(ambBus!);
    src.start();
    return { g, f };
  };
  const w = loop("bandpass", 480, 0.6);
  // Gusts: a slow LFO sweeps the wind band.
  const lfo = audio.createOscillator();
  const lg = audio.createGain();
  lfo.frequency.value = 0.07;
  lg.gain.value = 220;
  lfo.connect(lg);
  lg.connect(w.f.frequency);
  lfo.start();
  // Insects: a narrow high band, chirp-gated by a fast tremolo.
  const ins = loop("bandpass", 4700, 9);
  const trem = audio.createOscillator();
  const tg = audio.createGain();
  trem.frequency.value = 17;
  tg.gain.value = 0.5;
  const insOut = audio.createGain();
  insOut.gain.value = 0.5;
  ins.g.disconnect();
  ins.g.connect(insOut);
  trem.connect(tg);
  tg.connect(insOut.gain);
  insOut.connect(ambBus);
  trem.start();
  const vil = loop("bandpass", 320, 0.9);
  const fir = loop("lowpass", 900, 0.4);
  const dr = loop("bandpass", 250, 3);
  const droneO = audio.createOscillator();
  droneO.type = "sine";
  droneO.frequency.value = 55;
  droneO.connect(dr.g);
  droneO.start();
  amb = { wind: w.g, windF: w.f, insects: ins.g, village: vil.g, fire: fir.g, drone: dr.g, droneF: dr.f, droneO };
}
/** Ambient layer targets for a scene (pure, so the probe can reason about them). */
export function ambTargets(s: { world?: string; indoor?: boolean; night: number; fire: number; village: number; dungeon: boolean; snow: boolean }) {
  const out = !s.indoor && !s.dungeon;
  const day = 1 - Math.min(1, Math.max(0, s.night));
  const w = s.world ?? "";
  const kind = !s.dungeon ? "" : ["lake", "marsh", "fen"].includes(w) ? "water" : ["crater", "waste"].includes(w) ? "fire" : ["grove", "hollow"].includes(w) ? "forest" : w === "spire" ? "clock" : w === "ridge" ? "snow" : "dark";
  // Insects only once the birds have stopped (birds sing below night 0.45): no dusk overlap.
  const deep = Math.max(0, Math.min(1, (s.night - 0.55) / 0.25));
  return {
    wind: out ? (s.snow ? 0.02 : 0.009 * (0.5 + day * 0.5)) : 0,
    insects: out && !s.snow ? 0.012 * deep : 0,
    village: out ? 0.007 * Math.min(1, s.village) * (0.4 + day * 0.6) : 0,
    fire: 0.012 * Math.min(1, s.fire > 0.5 ? s.fire : 0),
    // Temple beds: fire rumbles low, water flows mid, forest is a soft leafy hush, snow a thin high wind, dark a hollow breath.
    // Run 114 loudness pass: the temple bed measured -40.5 dB RMS (peak -23.6), 13-20 dB over wind, village, fire
    // and insects; halved (-6 dB).
    // Run 132: the Clock Tower shared the ridge's snow wind; it now hums like a warm machine room.
    drone: kind ? ({ fire: 0.008, water: 0.006, forest: 0.004, snow: 0.0045, dark: 0.005, clock: 0.004 } as Record<string, number>)[kind] : 0,
    droneHz: ({ fire: 40, water: 62, forest: 82, snow: 110, dark: 49, clock: 73 } as Record<string, number>)[kind] ?? 49,
    droneBand: ({ fire: 160, water: 700, forest: 1400, snow: 2600, dark: 260, clock: 520 } as Record<string, number>)[kind] ?? 260,
  };
}
let fireAmt = 0;
/**
 * Run 114: closeness to a burning fire in the world (village fire pit at night, lit fires, lit beacons), 0..1, set
 * by world3d/fireNear.tsx. Feeds only the crackle layer and crackle shots, never the cook music bed.
 */
let fireNear = 0;
export function setFireNear(v: number) {
  fireNear = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}
let nightAmt = 0;
let battleAmt = 0;
let waterAmt = 0;
/** Run 52: inside (a house, a dungeon) per setScene; one-shot birds and leaf rustles never play there. */
let sceneIndoor = false;
let ambTimer: number | null = null;
let fanfareUntil = 0;
let ceremonyUntil = 0;
let dripTimers: number[] = [];

export type MusicScene = {
  bed: Bed;
  night?: number;
  water?: number;
  fire?: number;
  indoor?: boolean;
  combat?: number;
  /** 0–1, only when a waterfall is actually nearby. */
  fall?: number;
  /** Stereo pan (-1 left .. 1 right) of the waterfall / pond loops. */
  fallPan?: number;
  waterPan?: number;
  /** 0..1 nearness to the village (ambient murmur). */
  village?: number;
  /** World id, so dungeon beds pick their temple theme (water / fire / dark). */
  world?: string;
  /** Switch beds immediately (world change) instead of waiting out the boundary dwell. */
  now?: boolean;
};

/** Bed the scene keeps asking for, and since when (ms); see setScene's dwell. */
let wantBed: Bed | null = null;
let wantSince = 0;

/**
 * Run 358: Payton asked for NO music at all. The score player never starts, and fanfares, cues, stings and the
 * ceremony burst are non-melodic sound effects (a soft noise swish plus one short tap) instead of tunes.
 * The beds still decide the ambience (birds, wind, insects, village, drips); only the tunes are gone.
 * The ocarina (an instrument the player plays) is a gameplay sound and is untouched.
 */
export const NO_MUSIC = true;

/** A non-melodic stand-in for a jingle: soft filtered swish + one woody tap. `weight` 0..1 = how big the moment is. */
function noteSfx(weight: number) {
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  const dest = sfxBus ?? audio.destination;
  const now = audio.currentTime;
  const w = Math.max(0.1, Math.min(1, weight));
  const src = audio.createBufferSource();
  src.buffer = noiseBuf(audio);
  const f = audio.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(900, now);
  f.frequency.exponentialRampToValueAtTime(2600, now + 0.18 + w * 0.3);
  f.Q.value = 1.2;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.03 * w + 0.01, now + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25 + w * 0.5);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(now);
  src.stop(now + 0.8);
  const o = audio.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(180, now);
  o.frequency.exponentialRampToValueAtTime(90, now + 0.12);
  const og = audio.createGain();
  og.gain.setValueAtTime(0.05 * w + 0.02, now);
  og.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  o.connect(og);
  og.connect(dest);
  o.start(now);
  o.stop(now + 0.2);
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor({ latencyHint: "interactive" });
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function ensureGraph(audio: AudioContext) {
  if (master) return;
  master = audio.createGain();
  musicBus = audio.createGain();
  sfxBus = audio.createGain();
  talkBus = audio.createGain();
  ambBus = audio.createGain();
  hip = audio.createBiquadFilter();
  hip.type = "highpass";
  hip.frequency.value = 70;
  hip.Q.value = 0.4;
  air = audio.createBiquadFilter();
  air.type = "lowpass";
  air.frequency.value = 5200;
  air.Q.value = 0.35;
  verb = audio.createDelay(1.2);
  verb.delayTime.value = 0.22;
  verbGain = audio.createGain();
  verbGain.gain.value = 0.22;
  const fb = audio.createGain();
  fb.gain.value = 0.28;
  const verbLp = audio.createBiquadFilter();
  verbLp.type = "lowpass";
  verbLp.frequency.value = 2400;
  musicBus.connect(hip);
  hip.connect(air);
  air.connect(master);
  air.connect(verb);
  verb.connect(verbLp);
  verbLp.connect(verbGain);
  verbGain.connect(master);
  verbLp.connect(fb);
  fb.connect(verb);
  sfxBus.connect(master);
  talkBus.connect(master);
  ambBus.connect(master);
  player = new ScorePlayer(audio, musicBus);
  master.connect(audio.destination);
  applyMix(audio.currentTime);
}

/** Run 53: puzzle focus. While a math door or quiz sheet is open the score eases down to half (slowly, over
 *  ~1.5 s) so the area mood carries on quietly while you think, and eases back when the sheet closes. */
let focus = false;
export function setMusicFocus(on: boolean) {
  if (on === focus) return;
  focus = on;
  if (typeof window !== "undefined" && import.meta.env?.DEV) (window as unknown as { __musicFocus?: boolean }).__musicFocus = on;
  if (ctx && musicBus) {
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(themeVol(), ctx.currentTime, 0.5);
  }
}

function themeVol() {
  const hide = hidden ? 0.08 : 1;
  // Fanfares nearly silence the score; dialogue/ocarina only duck it so the area mood carries on underneath.
  const duck = quickQuiet ? 0 : typeof performance !== "undefined" && performance.now() < fanfareUntil ? 0.12 : ducked ? 0.32 : 1;
  return Math.max(0.0002, masterMix * musicMix * hide * duck * (focus ? 0.5 : 1) * (muted ? 0 : 1));
}

function applyMix(now: number) {
  if (!master || !musicBus || !sfxBus || !talkBus || !ctx) return;
  const t = now ?? ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setTargetAtTime(themeVol(), t, 0.04);
  sfxBus.gain.setTargetAtTime(muted || hidden ? 0.0002 : masterMix * sfxMix * (hidden ? 0.15 : 1), t, 0.03);
  talkBus.gain.setTargetAtTime(muted ? 0.0002 : masterMix * talkMix, t, 0.03);
  if (ambBus) ambBus.gain.setTargetAtTime(muted || hidden ? 0.0002 : masterMix * ambMix, t, 0.05);
  master.gain.setTargetAtTime(muted ? 0.0002 : 1, t, 0.03);
}

/** Run 114 loudness probe (screenshots/_r114loud.mjs): the ambience bus, to measure the beds on their own. */
export function getAmbBus(): GainNode | null {
  const audio = ac();
  if (!audio) return null;
  ensureGraph(audio);
  return ambBus;
}

export function getSfxBus(): GainNode | null {
  const audio = ac();
  if (!audio) return null;
  ensureGraph(audio);
  return sfxBus;
}

/** Echoey cave drip: ping, splash, then two delayed repeats. */
export function playCaveDrip(wet = 1) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  const dest = ambBus ?? audio.destination;
  const now = audio.currentTime;
  const ping = 1180 + Math.random() * 1100;
  const g0 = 0.055 * wet * (0.7 + Math.random() * 0.45);
  const tap = (freq: number, when: number, dur: number, gain: number, type: OscillatorType, lp: number) => {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    const f = audio.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.45), when + dur);
    f.type = "lowpass";
    f.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  };
  tap(ping, now, 0.16, g0, "sine", 4200);
  tap(210 + Math.random() * 80, now + 0.07, 0.22, g0 * 0.55, "sine", 900);
  const delay = audio.createDelay(0.9);
  delay.delayTime.value = 0.28;
  const dg = audio.createGain();
  dg.gain.value = 0.42 * wet;
  const fb = audio.createGain();
  fb.gain.value = 0.38 * wet;
  const lp = audio.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1800;
  const pingOsc = audio.createOscillator();
  const pg = audio.createGain();
  pingOsc.type = "sine";
  pingOsc.frequency.value = ping * 0.92;
  pg.gain.setValueAtTime(g0 * 0.55, now);
  pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  pingOsc.connect(pg);
  pg.connect(delay);
  delay.connect(lp);
  lp.connect(dg);
  dg.connect(dest);
  lp.connect(fb);
  fb.connect(delay);
  pingOsc.start(now);
  pingOsc.stop(now + 0.2);
  window.setTimeout(() => {
    delay.disconnect();
    dg.disconnect();
    fb.disconnect();
    lp.disconnect();
  }, 1400);
}

export function getTalkBus(): GainNode | null {
  const audio = ac();
  if (!audio) return null;
  ensureGraph(audio);
  return talkBus;
}

export function setMusicMix(v: number) {
  musicMix = Math.max(0, Math.min(1, v * v));
  if (ctx) applyMix(ctx.currentTime);
}
export function setSfxMix(v: number) {
  sfxMix = Math.max(0, Math.min(1, v * v));
  if (ctx) applyMix(ctx.currentTime);
}
export function setTalkMix(v: number) {
  talkMix = Math.max(0, Math.min(1, v * v));
  if (ctx) applyMix(ctx.currentTime);
}
export function setMasterMix(v: number) {
  masterMix = Math.max(0, Math.min(1, v * v));
  if (ctx) applyMix(ctx.currentTime);
}
export function setAmbMix(v: number) {
  ambMix = Math.max(0, Math.min(1, v * v));
  if (ctx) applyMix(ctx.currentTime);
}
export function getAmbMix() {
  return Math.sqrt(ambMix);
}
export function getMusicMix() {
  return Math.sqrt(musicMix);
}
export function getSfxMix() {
  return Math.sqrt(sfxMix);
}
export function getTalkMix() {
  return Math.sqrt(talkMix);
}

export function setMuted(value: boolean) {
  muted = value;
  if (muted) stopBed();
  else if (bed !== "none") scheduleBed(bed);
  if (ctx) applyMix(ctx.currentTime);
}

export function setMusicDuck(on: boolean) {
  ducked = on;
  if (ctx) applyMix(ctx.currentTime);
}

/** Run 430 QUICK_SELECT (Payton): the music stops completely while the item quick-select wheel is open, and comes
 *  back when it closes. Separate from the dialogue duck so the two never fight. */
let quickQuiet = false;
export function setQuickSelectQuiet(on: boolean) {
  if (quickQuiet === on) return;
  quickQuiet = on;
  if (ctx) applyMix(ctx.currentTime);
}

export function setHidden(on: boolean) {
  hidden = on;
  const audio = ac();
  if (on) {
    if (audio && audio.state === "running") void audio.suspend();
  } else {
    if (audio && audio.state === "suspended") void audio.resume();
  }
  if (ctx) applyMix(ctx.currentTime);
}

export function unlockMusic() {
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  if (!NO_MUSIC && bed !== "none" && !muted && player && !player.current) player.play(themeForBed(bed, curWorld));
  startAmbience();
}

function stopBed() {
  if (timer != null) {
    window.clearTimeout(timer);
    timer = null;
  }
  for (const id of dripTimers) window.clearTimeout(id);
  dripTimers = [];
  for (const v of voices) {
    try {
      v.stop();
    } catch {
      /* already stopped */
    }
  }
  voices.length = 0;
  player?.stopAll(0);
}

function voiceOf(
  audio: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  role: Role,
  gain: number,
) {
  const peak = Math.max(0.0002, gain * 0.72);
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.connect(dest);

  if (role === "drum") {
    const src = audio.createBufferSource();
    src.buffer = noiseBuf(audio);
    const f = audio.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq > 400 ? 900 : 180;
    const eg = audio.createGain();
    eg.gain.setValueAtTime(peak * (freq > 400 ? 0.35 : 0.8), start);
    eg.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.18, dur));
    src.connect(f);
    f.connect(eg);
    eg.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.03);
    voices.push(src);
    return;
  }

  if (role === "harp" || role === "pluck" || role === "chime") {
    const sr = audio.sampleRate;
    const n = Math.max(8, Math.round(sr / Math.max(80, freq)));
    const len = Math.floor(sr * Math.min(1.8, dur + 0.15));
    const buf = audio.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    const burst = new Float32Array(n);
    for (let i = 0; i < n; i++) burst[i] = (Math.random() * 2 - 1) * (1 - i / n);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const y = (burst[i % n]! + prev) * 0.494;
      burst[i % n] = y;
      prev = y;
      data[i] = y * Math.exp(-i / (sr * (0.28 + Math.min(dur, 1.2) * 0.22)));
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const lp = audio.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = role === "chime" ? 3200 : 2200;
    g.gain.exponentialRampToValueAtTime(peak * (role === "chime" ? 0.45 : 1.15), start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(dur, 1.5));
    src.connect(lp);
    lp.connect(g);
    src.start(start);
    src.stop(start + Math.min(dur, 1.6) + 0.02);
    voices.push(src);
    return;
  }

  if (role === "lead" || role === "horn") {
    const o = audio.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, start);
    const vib = audio.createOscillator();
    vib.frequency.value = 4.4;
    const vibG = audio.createGain();
    vibG.gain.value = freq * 0.006;
    vib.connect(vibG);
    vibG.connect(o.frequency);
    const lp = audio.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1600;
    const br = audio.createBufferSource();
    br.buffer = noiseBuf(audio);
    br.loop = true;
    const bp = audio.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = Math.min(1800, freq * 1.8);
    bp.Q.value = 3.2;
    const bg = audio.createGain();
    bg.gain.value = 0.06;
    br.connect(bp);
    bp.connect(bg);
    bg.connect(g);
    o.connect(lp);
    lp.connect(g);
    const atk = 0.08;
    g.gain.exponentialRampToValueAtTime(peak, start + Math.min(atk, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.start(start);
    vib.start(start);
    br.start(start);
    const end = start + dur + 0.04;
    o.stop(end);
    vib.stop(end);
    br.stop(end);
    voices.push(o, vib, br);
    return;
  }

  const o = audio.createOscillator();
  o.type = "sine";
  o.frequency.value = freq;
  const o2 = audio.createOscillator();
  o2.type = "sine";
  o2.frequency.value = freq * 1.003;
  const lp = audio.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = role === "bass" ? 380 : 1200;
  const mix = audio.createGain();
  o.connect(mix);
  o2.connect(mix);
  mix.connect(lp);
  lp.connect(g);
  const atk = role === "bass" ? 0.1 : 0.42;
  g.gain.exponentialRampToValueAtTime(peak * (role === "bass" ? 1.1 : 0.8), start + Math.min(atk, dur * 0.45));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.start(start);
  o2.start(start);
  const end = start + dur + 0.05;
  o.stop(end);
  o2.stop(end);
  voices.push(o, o2);
}

function spawn(
  audio: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  role: Role,
  gain: number,
) {
  voiceOf(audio, dest, freq, start, dur, role, gain);
  return;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, start);
  const atk = role === "pad" || role === "choir" ? Math.min(0.45, dur * 0.22) : role === "harp" || role === "pluck" || role === "chime" || role === "lead" ? 0.012 : 0.04;
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + atk);
  if (role === "lead" || role === "harp" || role === "pluck") {
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.35), start + Math.min(dur, 0.28));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.08);
  } else {
    g.gain.setValueAtTime(Math.max(0.0002, gain * (role === "pad" ? 0.85 : 0.92)), start + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  }

  if (role === "drum") {
    const src = audio.createBufferSource();
    src.buffer = noiseBuf(audio);
    const f = audio.createBiquadFilter();
    const snare = freq > 400;
    f.type = snare ? "highpass" : "lowpass";
    f.frequency.value = snare ? 1600 : 160;
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.04);
    voices.push(src);
    if (!snare) {
      const th = audio.createOscillator();
      th.type = "sine";
      th.frequency.setValueAtTime(freq, start);
      th.frequency.exponentialRampToValueAtTime(38, start + dur);
      const tg = audio.createGain();
      tg.gain.setValueAtTime(gain * 1.2, start);
      tg.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      th.connect(tg);
      tg.connect(dest);
      th.start(start);
      th.stop(start + dur + 0.03);
      voices.push(th);
    }
    return;
  }

  const osc = audio.createOscillator();
  const f = audio.createBiquadFilter();
  f.type = "lowpass";
  if (role === "lead") {
    osc.type = "triangle";
    f.frequency.value = 2600;
    const harm = audio.createOscillator();
    harm.type = "sine";
    harm.frequency.value = freq * 2;
    const hg = audio.createGain();
    hg.gain.value = 0.11;
    harm.connect(hg);
    hg.connect(f);
    harm.start(start);
    harm.stop(start + dur + 0.04);
    voices.push(harm);
  } else if (role === "horn") {
    osc.type = "triangle";
    f.frequency.value = 1400;
  } else if (role === "pad" || role === "choir") {
    osc.type = "triangle";
    f.frequency.value = role === "choir" ? 1400 : 1100;
    const det = audio.createOscillator();
    det.type = "sine";
    det.frequency.value = freq * 1.004;
    const dg = audio.createGain();
    dg.gain.value = 0.22;
    det.connect(dg);
    dg.connect(f);
    det.start(start);
    det.stop(start + dur + 0.05);
    voices.push(det);
    if (role === "choir") {
      const fifth = audio.createOscillator();
      fifth.type = "sine";
      fifth.frequency.value = freq * 1.5;
      const fg = audio.createGain();
      fg.gain.value = 0.22;
      fifth.connect(fg);
      fg.connect(f);
      fifth.start(start);
      fifth.stop(start + dur + 0.05);
      voices.push(fifth);
    }
  } else if (role === "bass") {
    osc.type = "sine";
    f.frequency.value = 420;
    const body = audio.createOscillator();
    body.type = "triangle";
    body.frequency.value = freq;
    const bg = audio.createGain();
    bg.gain.value = 0.45;
    body.connect(bg);
    bg.connect(g);
    body.start(start);
    body.stop(start + dur + 0.04);
    voices.push(body);
  } else if (role === "harp" || role === "pluck") {
    osc.type = "triangle";
    f.frequency.value = 2800;
    g.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(dur, 1.4));
  } else if (role === "chime") {
    osc.type = "sine";
    f.frequency.value = 5200;
    const h = audio.createOscillator();
    h.type = "sine";
    h.frequency.value = freq * 2.01;
    const hg = audio.createGain();
    hg.gain.value = 0.22;
    h.connect(hg);
    hg.connect(g);
    h.start(start);
    h.stop(start + dur + 0.05);
    voices.push(h);
  } else {
    osc.type = "sine";
    f.frequency.value = 1800;
  }
  osc.frequency.value = freq;
  osc.connect(f);
  f.connect(g);
  g.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.05);
  voices.push(osc);
}

let nbuf: AudioBuffer | null = null;
function noiseBuf(audio: AudioContext) {
  if (nbuf) return nbuf;
  nbuf = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.28), audio.sampleRate);
  const d = nbuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return nbuf;
}

function chords(kind: Bed): number[] {
  if (kind === "battle" || kind === "boss") return [A3, C4, E3, A3, F3, G3, A3, E3];
  if (kind === "dungeon") return [D3, F3, A3 * 0.5, D3, C3, F3, G3, D3];
  if (kind === "keep" || kind === "chamber") return [C3, G3, A3, F3, C3, E3, G3, C3];
  if (kind === "night") return [A3, F3, C4, G3, A3, E3, D3, E3];
  if (kind === "files") return [A3, E3, F3, C4, A3, D3, E3, A3];
  if (kind === "water") return [A3, E3, F3, G3, A3, C4, G3, E3];
  if (kind === "town" || kind === "shop") return [C3, G3, A3, F3, C3, E3, F3, G3];
  return [C3, G3, A3, F3, C3, E3, F3, G3];
}

function n(
  t: number,
  f: number,
  d: number,
  role: Role,
  g: number,
): Note {
  return { t, f, d, role, g };
}

/** Hand-written themes. Times are beats. The same rising shape (step, step, leap, hold) is the Numeria motif. */
function composed(kind: Bed): { bpm: number; notes: Note[] } {
  const D4 = 293.66, E4 = 329.63, F4 = 349.23, Fs4 = 369.99, G4 = 392, A4 = 440, B4 = 493.88;
  const C5 = 523.25, D5 = 587.33, E5 = 659.25;
  const D3 = 146.83, G3 = 196, A3 = 220, C4 = 261.63, F3 = 174.61, E3 = 164.81;
  const motif = (t0: number, g: number, role: Role = "lead"): Note[] => [
    n(t0, D4, 1, role, g),
    n(t0 + 1, E4, 1, role, g),
    n(t0 + 2, G4, 1.5, role, g * 1.05),
    n(t0 + 3.5, A4, 2, role, g),
    n(t0 + 6, B4, 1, role, g * 0.9),
    n(t0 + 7, A4, 1, role, g * 0.85),
    n(t0 + 8, G4, 1, role, g),
    n(t0 + 9, E4, 1, role, g),
    n(t0 + 10, D4, 2, role, g),
  ];
  if (kind === "town" || kind === "shop" || kind === "cook" || kind === "field" || kind === "ride" || kind === "title" || kind === "files") {
    const bpm = kind === "town" || kind === "shop" ? 80 : kind === "files" ? 76 : 96;
    const g = kind === "files" ? 0.02 : 0.032;
    const notes: Note[] = [
      n(0, D4, 1.5, "harp", 0.02),
      n(1.5, G4, 1.5, "harp", 0.018),
      n(3, A4, 1.5, "harp", 0.018),
      n(4.5, D5, 1.2, "harp", 0.014),
      n(0, D3, 8, "bass", 0.022),
      n(8, G3, 8, "bass", 0.02),
      ...motif(8, g),
      n(8, D4, 8, "pad", 0.012),
      n(16, G3, 8, "pad", 0.012),
      n(16, G4, 1, "lead", g * 0.85),
      n(17, A4, 1, "lead", g * 0.85),
      n(18, B4, 1.5, "lead", g),
      n(19.5, D5, 2, "lead", g),
      n(22, B4, 1, "lead", g * 0.8),
      n(23, A4, 1, "lead", g * 0.8),
      n(24, G4, 1, "pad", 0.016),
      n(25, E4, 1, "pad", 0.016),
      n(26, D4, 2, "lead", g),
      n(20, D4, 0.5, "harp", 0.012),
      n(22, A4, 0.5, "harp", 0.012),
      n(28, D3, 4, "bass", 0.02),
      n(28, D4, 4, "pad", 0.014),
    ];
    if (kind === "town") {
      notes.push(n(12, G4, 2, "harp", 0.01));
    }
    return { bpm, notes };
  }
  if (kind === "forest" || kind === "night" || kind === "water" || kind === "snow") {
    return {
      bpm: kind === "snow" ? 60 : 78,
      notes: [
        n(0, D3, 8, "pad", 0.016),
        n(0, A3, 8, "pad", 0.01),
        n(2, D4, 1.5, "harp", 0.012),
        n(4, E4, 1.5, "harp", 0.01),
        ...motif(8, 0.02),
        n(8, D3, 10, "bass", 0.016),
        n(20, A3, 1.5, "lead", 0.016),
        n(22, G4, 2, "lead", 0.014),
        n(26, D4, 4, "pad", 0.012),
      ],
    };
  }
  if (kind === "chamber" || kind === "keep" || kind === "ending") {
    return {
      bpm: kind === "chamber" ? 72 : 66,
      notes: [
        n(0, D3, 8, "pad", 0.02),
        n(0, A3, 8, "pad", 0.012),
        n(4, D4, 6, "pad", 0.014),
        ...motif(8, 0.026),
        n(20, G3, 6, "pad", 0.014),
        n(20, B4, 2, "lead", 0.018),
        n(22, A4, 2, "lead", 0.016),
        n(24, D4, 6, "pad", 0.016),
      ],
    };
  }
  if (kind === "dungeon") {
    return {
      bpm: 76,
      notes: [
        n(0, D3, 2, "bass", 0.028),
        n(2, D3, 0.5, "harp", 0.012),
        n(4, A3, 2, "bass", 0.024),
        n(6, A3, 0.5, "harp", 0.01),
        n(8, D4, 1.5, "lead", 0.018),
        n(10, F4, 1.5, "lead", 0.016),
        n(12, A4, 2, "lead", 0.016),
        n(16, G4, 1.5, "lead", 0.014),
        n(18, E4, 1.5, "lead", 0.014),
        n(20, D4, 4, "pad", 0.012),
        n(0, D3, 8, "pad", 0.01),
        n(16, D3, 2, "bass", 0.024),
        n(20, A3, 2, "bass", 0.02),
      ],
    };
  }
  if (kind === "battle" || kind === "boss") {
    const g = kind === "boss" ? 0.034 : 0.028;
    return {
      bpm: kind === "boss" ? 112 : 126,
      notes: [
        n(0, A3, 0.5, "bass", 0.03),
        n(1, A3, 0.5, "bass", 0.022),
        n(2, E3, 0.5, "bass", 0.028),
        n(3, E3, 0.5, "bass", 0.02),
        n(0, A4, 0.5, "lead", g),
        n(0.5, C5, 0.5, "lead", g),
        n(1, E5, 1, "lead", g),
        n(2, D5, 0.5, "lead", g * 0.9),
        n(2.5, C5, 0.5, "lead", g * 0.85),
        n(3, A4, 1, "lead", g),
        n(4, A3, 4, "pad", 0.012),
        n(4, C5, 0.5, "lead", g),
        n(4.5, A4, 0.5, "lead", g * 0.8),
        n(5, G4, 1, "lead", g),
        n(6, A4, 2, "lead", g),
        n(0, 70, 0.1, "drum", 0.02),
        n(2, 70, 0.1, "drum", 0.016),
      ],
    };
  }
  return {
    bpm: 96,
    notes: [...motif(0, 0.028), n(0, D3, 8, "pad", 0.014), n(8, A3, 4, "bass", 0.018)],
  };
}

function arrange(kind: Bed): { bpm: number; notes: Note[] } {
  return composed(kind);
}

function phraseSec(kind: Bed) {
  const { bpm, notes } = arrange(kind);
  let max = 8;
  for (const n of notes) max = Math.max(max, n.t + n.d);
  return { bpm, notes, dur: (max * 60) / bpm };
}

/** Start (or crossfade to) the theme for a bed; the score player loops it with a lookahead scheduler. */
function scheduleBed(name: Bed) {
  if (NO_MUSIC || muted || name === "none") return;
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  player?.play(themeForBed(name, curWorld));
}

export function playTheme(name: Bed | "none") {
  // Run 515: stop the clip beds, but keep the 250 ms check alive; it stays quiet while the world is stopped
  // (story reel) and resumes by itself when the next setScene brings the world back.
  if (name === "none") stopClipMusic();
  if (name === bed) return;
  bed = name;
  nextBed = null;
  pendingTheme = null;
  phraseGen += 1;
  if (name === "none") {
    player?.play(null);
    return;
  }
  scheduleBed(name);
}

// ---- Run 515 VILLAGE_FADE + ENEMY_MUSIC (NUM-77): a 250 ms check of the hero's position and the enemies chasing him,
// so the village tune follows distance smoothly and the enemy music starts as soon as an enemy notices him
// (the scene itself only updates every 2.5 s).
let clipShop = false;
let clipDungeon = false;
let clipWorld = "";
let clipTick: ReturnType<typeof setInterval> | null = null;

function clipBoss(bedName?: string) {
  return bedName === "boss" || live.rookFight || (Boolean(live.bossTitle) && live.bossHp > 0 && !live.bossDown && !live.bossDying);
}

/** 0..1 village music amount at the hero's position (musicMix.ts). */
function villageHere() {
  const w = clipWorld;
  const realm = live.realm || "surface";
  let place: "meadow" | "market" | "other" = "other";
  if (realm === "market") place = "market";
  else if (realm === "surface" && (!w || w === "meadow") && !clipDungeon) place = "meadow";
  // Run 551 QUIET_NIGHT: no village tune after dark (fades out 7:30-8:30 PM, back in 5:30-6:30 AM).
  return villageAmount({ x: live.x, z: live.z, place, house: Boolean(live.house) }) * villageNightLevel(gameClock().t);
}

/** Shop music: inside a shop house (same rule as the scene: bed "shop" and indoors). Read fresh, no 2.5 s lag. */
function shopHere() {
  return live.house === "shop";
}

/** Cozy house music: inside any non-shop house. */
function houseHere() {
  return Boolean(live.house) && !shopHere();
}

/** Hold the mix while a story reel, talking, the ocarina or a turn-based fight / quiz owns the moment. */
function clipHeld() {
  if (live.story || live.talking || live.ocarina || live.doorMath) return true;
  try {
    const g = useGame.getState();
    if (g.combat || g.doorQuiz) return true;
    if (g.screen !== "overworld") return true;
  } catch {
    /* store not ready */
  }
  return false;
}

function soldierCombat() {
  const n = alertedSoldiers();
  return n > 0 ? Math.min(1, 0.45 + n * 0.18) : 0;
}

function startClipTick() {
  if (clipTick != null || typeof window === "undefined") return;
  clipTick = setInterval(() => {
    if (clipHeld()) return;
    // camp soldiers (the active enemies) count as well as the older foes in live.aggroIds
    const n = live.aggroIds.size + alertedSoldiers();
    const combatN = live.rookFight || n > 0 ? Math.min(1, 0.45 + n * 0.18) : 0;
    clipMusicTick({ combat: combatN, boss: clipBoss(), village: villageHere(), shop: shopHere(), house: houseHere() });
  }, 250);
}

export function setScene(s: MusicScene) {
  // Scene amounts come from distances; never hand a NaN to an AudioParam (setTargetAtTime throws on it).
  const fin = (v: number | undefined) => (Number.isFinite(v) ? (v as number) : 0);
  nightAmt = fin(s.night);
  waterAmt = fin(s.water);
  // Run 457 AMBIENCE: recorded rain / birds / crickets / campfire / chimes / river / waterfall loops and animal calls.
  const isIndoor = Boolean(s.indoor || live.house);
  ambienceScene({ night: nightAmt, water: waterAmt, fall: Math.max(0, fin(s.fall)), fire: Math.max(fireAmt, fireNear), village: fin(s.village), indoor: isIndoor, bed: s.bed });
  fireAmt = fin(s.fire);
  sceneIndoor = Boolean(s.indoor);
  // Run 515 ENEMY_MUSIC: camp soldiers (the active enemies) count too, so the scene update never cuts their music.
  battleAmt = Math.max(fin(s.combat), soldierCombat());
  // Run 456 CLIP_MUSIC: recorded beds. Shop = inside a shop; battle = enemies near; boss = a boss fight (Rook or a hand-built boss).
  // Run 515 VILLAGE_FADE: remember the shop / dungeon flags for the fast music check below.
  clipShop = shopHere() || (s.bed === "shop" && Boolean(s.indoor));
  if (s.world) clipWorld = s.world;
  clipDungeon = s.bed === "dungeon" || Boolean(s.world && s.world !== "meadow" && s.world !== "keep" && s.world !== "arena");
  clipMusicScene({
    shop: clipShop,
    house: houseHere(),
    combat: battleAmt,
    boss: clipBoss(s.bed),
    village: villageHere(),
  });
  startClipTick();
  if (s.world && s.world !== curWorld && (bed === "dungeon" || bed === "forest") && !NO_MUSIC && !muted && player?.current) {
    // Run 134: temple to temple (same "dungeon" bed) never re-picked the theme; each temple has its own now.
    curWorld = s.world;
    player.play(themeForBed(bed, curWorld));
  }
  if (s.world) curWorld = s.world;
  const audio = ac();
  if (audio) {
    ensureGraph(audio);
    ensureWater(audio);
    const now = audio.currentTime;
    if (waterGain) waterGain.gain.setTargetAtTime(isIndoor ? 0 : waterAmt * 0.045, now, 0.25);
    if (fallGain) fallGain.gain.setTargetAtTime(Math.max(0, fin(s.fall)) * 0.09, now, 0.3);
    if (fallPanN) fallPanN.pan.setTargetAtTime(Math.max(-1, Math.min(1, fin(s.fallPan))), now, 0.15);
    if (waterPanN) waterPanN.pan.setTargetAtTime(Math.max(-1, Math.min(1, fin(s.waterPan))), now, 0.15);
    ensureAmbLayers(audio);
    if (amb) {
      const w = s.world ?? curWorld ?? "";
      const tg = ambTargets({ world: w, indoor: isIndoor, night: nightAmt, fire: isIndoor ? 0 : Math.max(fireAmt, fireNear), village: isIndoor ? 0 : fin(s.village), dungeon: s.bed === "dungeon" || (w !== "" && w !== "meadow" && w !== "keep" && w !== "arena"), snow: s.bed === "snow" });
      // Run 456 WIND_CLIPS (Payton: all three perfect): the synthesized wind is off; the three recorded wind loops play outdoors
      // (clipMusic.ts), a little stronger in the snow, and glide down to silence indoors and in dungeons.
      clipWindScene(!isIndoor && tg.wind > 0 ? (s.bed === "snow" ? 1 : 0.6 + 0.4 * (1 - Math.min(1, Math.max(0, nightAmt)))) : 0);
      amb.wind.gain.setTargetAtTime(0, now, 0.8);
      amb.insects.gain.setTargetAtTime(isIndoor ? 0 : tg.insects, now, 1.2);
      amb.village.gain.setTargetAtTime(isIndoor ? 0 : tg.village, now, 0.8);
      amb.fire.gain.setTargetAtTime(isIndoor ? 0 : tg.fire, now, 0.4);
      amb.drone.gain.setTargetAtTime(tg.drone, now, 1.2);
      amb.droneO.frequency.setTargetAtTime(tg.droneHz, now, 0.5);
      amb.droneF.frequency.setTargetAtTime(tg.droneBand, now, 0.5);
      // Run 79 listen-check: the last scene's ambient layer targets, for probes (DEV only).
      if (import.meta.env?.DEV && typeof window !== "undefined") (window as unknown as { __amb?: unknown }).__amb = { bed: s.bed, world: w, indoor: Boolean(s.indoor), night: +nightAmt.toFixed(2), water: +(waterAmt * 0.045).toFixed(4), fall: +(Math.max(0, fin(s.fall)) * 0.09).toFixed(4), ...tg };
    }
  }
  let want = s.bed;
  // Hysteresis on the derived beds: dusk and the cook fire hover around their thresholds.
  const cur = pendingTheme ?? bed;
  // Riding at night stays on the night theme too, so mounting after dusk doesn't swap songs.
  if ((want === "field" || want === "ride") && nightAmt > (cur === "night" ? 0.45 : 0.55)) want = "night";
  else if (want === "field" && fireAmt > (cur === "cook" ? 0.6 : 0.72)) want = "cook";
  // Dwell: a bed must be asked for steadily before the music changes. Walking the village edge, the snow line
  // or past a stall used to flip town/field every interval tick, and each flip faded out and restarted the phrase.
  // Danger switches at once; leaving a fight and ordinary boundaries wait.
  const t = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (want !== wantBed) {
    wantBed = want;
    wantSince = t;
  }
  const urgent = s.now || cur === "none" || want === "battle" || want === "boss";
  const dwell = cur === "battle" || cur === "boss" ? 2600 : 1600;
  if (want === cur) {
    /* already playing (or fading in) */
  } else if (cur !== "none" && themeForBed(want, curWorld) === themeForBed(cur, curWorld)) {
    bed = want; // same theme (mount/dismount, stalls, dusk): nothing to restart
  } else if (urgent || t - wantSince >= dwell) playTheme(want);
  if (verbGain && ctx) verbGain.gain.setTargetAtTime(want === "dungeon" ? 0.52 : s.indoor ? 0.38 : 0.2, ctx.currentTime, 0.08);
  if (air && ctx) air.frequency.setTargetAtTime(s.indoor || want === "dungeon" ? 2400 : want === "battle" ? 4800 : 5200, ctx.currentTime, 0.1);
}

/** NUM-136: recorded musical cues (round 13 CUE-*), used instead of the soft swish while the score is off (NO_MUSIC). */
const cueBufs = new Map<string, Promise<AudioBuffer | null>>();
function loadCue(audio: AudioContext, name: string) {
  let p = cueBufs.get(name);
  if (!p) {
    p = fetch("/game/sfx/" + name + ".mp3")
      .then((r) => r.arrayBuffer())
      .then((b) => audio.decodeAudioData(b))
      .catch(() => null);
    cueBufs.set(name, p);
  }
  return p;
}
function playRecordedCue(name: string, vol: number) {
  const audio = ac();
  if (!audio || muted) return;
  ensureGraph(audio);
  void loadCue(audio, name).then((buf) => {
    if (!buf || muted) return;
    const src = audio.createBufferSource();
    const g = audio.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(g).connect(sfxBus ?? audio.destination);
    src.start();
  });
}
const FANFARE_CLIP: Record<FanfareKind, [string, number]> = {
  sparkle: ["cue-treasure", 0.55],
  short: ["cue-treasure", 0.75],
  full: ["fanfare-big", 0.8],
  jewel: ["cue-victory", 0.8],
  sun: ["cue-treasure", 0.85],
  fire: ["cue-treasure", 0.85],
  water: ["cue-treasure", 0.85],
};
type CueName = "oak" | "secret" | "home" | "fear" | "victory" | "ending" | "veyr" | "sword" | "sorrow" | "reunion";
const CUE_CLIP: Record<CueName, [string, number]> = {
  oak: ["cue-mystery", 0.6],
  secret: ["cue-mystery", 0.7],
  home: ["cue-treasure", 0.7],
  fear: ["cue-mystery", 0.6],
  victory: ["cue-victory", 0.8],
  ending: ["cue-victory", 0.8],
  veyr: ["cue-mystery", 0.65],
  sword: ["cue-treasure", 0.85],
  sorrow: ["cue-sad", 0.7],
  reunion: ["cue-victory", 0.65],
};

export type FanfareKind = "sparkle" | "short" | "full" | "jewel" | "sun" | "fire" | "water";

export function playFanfare(kind: FanfareKind = "full") {
  if (muted) return;
  if (NO_MUSIC) {
    const [clip, vol] = FANFARE_CLIP[kind] ?? FANFARE_CLIP.full;
    playRecordedCue(clip, vol); // NUM-136: recorded jingle instead of the soft swish
    return;
  }
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  const now = audio.currentTime;
  setMusicDuck(true);
  fanfareUntil = performance.now() + (kind === "sparkle" ? 420 : kind === "short" ? 1100 : kind === "full" ? 2400 : 3600);
  window.setTimeout(() => setMusicDuck(false), kind === "sparkle" ? 480 : kind === "short" ? 1200 : kind === "full" ? 2500 : 3800);
  const dest = sfxBus ?? audio.destination;
  const seq: [number, number, number][] =
    kind === "sparkle"
      ? [[0, A5, 0.09], [0.08, D5 * 2, 0.16]]
      : kind === "short"
        ? [[0, A4, 0.1], [0.1, D5, 0.1], [0.2, Fs5, 0.12], [0.34, A5, 0.38]]
        : kind === "sun"
          ? [[0, D4, 0.14], [0.14, A4, 0.14], [0.28, D5, 0.16], [0.46, Fs5, 0.2], [0.7, A5, 0.24], [1.0, D5 * 2, 0.7]]
          : kind === "fire"
            ? [[0, D4, 0.12], [0.12, G4, 0.12], [0.24, B4, 0.16], [0.42, D5, 0.2], [0.66, G4, 0.16], [0.86, B4, 0.18], [1.1, D5, 0.7]]
            : kind === "water"
              ? [[0, A3, 0.18], [0.18, E4, 0.18], [0.38, A4, 0.22], [0.64, E5, 0.28], [1.0, A5, 0.4], [1.4, E5, 0.7]]
              : kind === "jewel"
                ? [[0, D4, 0.14], [0.14, A4, 0.14], [0.3, D5, 0.18], [0.52, Fs5, 0.22], [0.8, A5, 0.28], [1.16, D5, 0.22], [1.42, Fs5, 0.22], [1.7, A5, 0.9]]
                : [
                    [0, A4, 0.1],
                    [0.1, D5, 0.1],
                    [0.2, Fs5, 0.12],
                    [0.34, A5, 0.16],
                    [0.52, D5 * 2, 0.22],
                    [0.78, A5, 0.18],
                    [1.0, D5 * 2, 0.85],
                  ];
  const loud = kind === "sparkle" ? 0.08 : 0.14;
  for (const [t, f, d] of seq) {
    spawn(audio, dest, f, now + t, d, "lead", loud);
    spawn(audio, dest, f * 2, now + t, d * 0.7, "chime", loud * 0.45);
    spawn(audio, dest, f * 0.5, now + t, d * 1.05, "horn", loud * 0.4);
  }
}

export function playCeremony(gem: "emerald" | "ruby" | "sapphire" | "all") {
  if (muted) return;
  live.ceremony = { gem, t: 0 };
  playTheme("chamber");
  ceremonyUntil = performance.now() + 9200;
  window.setTimeout(() => playFanfare(gem === "emerald" ? "sun" : gem === "ruby" ? "fire" : gem === "all" ? "jewel" : "water"), 2800);
  window.setTimeout(() => {
    playTheme("keep");
    spawnThemeBurst();
  }, 6200);
}

function spawnThemeBurst() {
  if (NO_MUSIC) return;
  const audio = ac();
  if (!audio || !musicBus || muted) return;
  const now = audio.currentTime;
  for (const [t, f, d] of THEME.slice(0, 8)) {
    spawn(audio, musicBus, f, now + t * 0.35, d * 0.8, "horn", 0.05);
    spawn(audio, musicBus, f * 0.5, now + t * 0.35, d, "choir", 0.02);
  }
}

export function playCue(name: CueName) {
  // Run 32e probe: every cue request, even muted or before audio unlocks.
  if (typeof window !== "undefined") ((window as unknown as { __cueLog?: string[] }).__cueLog ??= []).push(name);
  if (muted) return;
  if (NO_MUSIC) {
    const [clip, vol] = CUE_CLIP[name] ?? CUE_CLIP.secret;
    playRecordedCue(clip, vol); // NUM-136: recorded cue instead of the soft swish
    return;
  }
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  const dest = sfxBus ?? audio.destination;
  const now = audio.currentTime;
  const phrases: Record<string, [number, number, number][]> = {
    oak: [[0, G3, 0.4], [0.4, D4, 0.5], [0.95, A4, 0.9]],
    secret: [[0, Fs5, 0.12], [0.12, A5, 0.12], [0.26, D5 * 2, 0.28]],
    home: [[0, D4, 0.28], [0.3, Fs4, 0.28], [0.62, A4, 0.7]],
    fear: [[0, D3, 0.5], [0.2, Fs3 * 0.94, 0.7], [0.5, A3 * 0.94, 0.9]],
    victory: [[0, D4, 0.16], [0.16, Fs4, 0.16], [0.32, A4, 0.18], [0.54, D5, 0.7]],
    ending: THEME.map(([t, f, d]) => [t * 0.45, f, d] as [number, number, number]),
    veyr: [[0, A3, 0.3], [0.3, D4, 0.35], [0.7, Fs4 * 0.94, 0.8]],
    sword: [[0, D4, 0.14], [0.14, A4, 0.16], [0.34, D5, 0.5]],
    // Run 32d, original: a slow falling minor line for sad story moments (choir).
    sorrow: [[0, D4, 0.6], [0.6, F4, 0.6], [1.2, E4, 0.4], [1.6, D4, 0.4], [2.0, A3, 1.0], [3.0, 233.08, 0.6], [3.6, A3, 0.6], [4.2, G3, 0.4], [4.6, A3, 1.4]],
    // Run 32d, original: the home phrase grown up, rising to the high D, for meeting old friends again.
    reunion: [[0, D4, 0.3], [0.3, Fs4, 0.3], [0.6, A4, 0.5], [1.1, G4, 0.3], [1.4, Fs4, 0.3], [1.7, E4, 0.4], [2.1, Fs4, 0.3], [2.4, A4, 0.3], [2.7, D5, 1.2]],
  };
  for (const [t, f, d] of phrases[name] ?? []) spawn(audio, dest, f, now + t, d, name === "fear" || name === "veyr" || name === "sorrow" ? "choir" : "lead", name === "sorrow" || name === "reunion" ? 0.04 : 0.05);
  if (name === "sorrow" || name === "reunion") {
    // A soft low drone under the line, and the field music ducks while it plays.
    spawn(audio, dest, name === "sorrow" ? D3 : D3 * 2, now, name === "sorrow" ? 5.8 : 3.8, "choir", 0.022);
    setMusicDuck(true);
    window.setTimeout(() => setMusicDuck(false), name === "sorrow" ? 5600 : 3600);
  }
}

type Accent = { name: string; chance: number; play: (audio: AudioContext, dest: AudioNode, now: number) => void };

/** One short filtered-noise burst (clicks, puffs) into dest. */
function noiseHit(audio: AudioContext, dest: AudioNode, when: number, dur: number, gain: number, type: BiquadFilterType, hz: number, q = 1) {
  const src = audio.createBufferSource();
  src.buffer = noiseBuf(audio);
  const f = audio.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + Math.min(0.01, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(when, Math.random() * 0.2);
  src.stop(when + dur + 0.02);
}

/** A soft sine blip with a pitch glide (bubbles, gear chimes). */
function blip(audio: AudioContext, dest: AudioNode, when: number, f0: number, f1: number, dur: number, gain: number) {
  const o = audio.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(f0, when);
  o.frequency.exponentialRampToValueAtTime(f1, when + dur);
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g);
  g.connect(dest);
  o.start(when);
  o.stop(when + dur + 0.02);
}

/** A swell of looped, filtered noise (wind, sand, hiss) whose band glides from hz0 to hz1 and on to hz2. */
function noiseSwell(audio: AudioContext, dest: AudioNode, now: number, dur: number, gain: number, type: BiquadFilterType, q: number, hz0: number, hz1: number, hz2: number) {
  const src = audio.createBufferSource();
  src.buffer = noiseBuf(audio);
  src.loop = true;
  const f = audio.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(hz0, now);
  f.frequency.linearRampToValueAtTime(hz1, now + dur * 0.42);
  f.frequency.linearRampToValueAtTime(hz2, now + dur);
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(now, Math.random() * 0.25);
  src.stop(now + dur + 0.05);
}

/** A bell-like sine with a long soft tail (glass, crystal, coins). */
function ring(audio: AudioContext, dest: AudioNode, when: number, hz: number, dur: number, gain: number, attack = 0.006) {
  const o = audio.createOscillator();
  o.type = "sine";
  o.frequency.value = hz;
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g);
  g.connect(dest);
  o.start(when);
  o.stop(when + dur + 0.02);
}

/** A short feedback echo into dest, for sounds that should feel far off in a big room; torn down after `life` s. */
function roomEcho(audio: AudioContext, dest: AudioNode, delay: number, fb: number, life: number): AudioNode {
  const d = audio.createDelay(1);
  d.delayTime.value = delay;
  const f = audio.createGain();
  f.gain.value = fb;
  const lp = audio.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2200;
  d.connect(lp);
  lp.connect(f);
  f.connect(d);
  lp.connect(dest);
  window.setTimeout(() => {
    d.disconnect();
    f.disconnect();
    lp.disconnect();
  }, life * 1000);
  return d;
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const ACCENTS: Record<string, Accent> = {
  // Run 134: the last five cave-drip temples get their own accents too (all under the old drip's level).
  // Sun Waste: a dry sand hiss blowing past, high and thin (the ridge gust is low and broad).
  waste: {
    name: "sand",
    chance: 0.45,
    play: (audio, dest, now) => {
      const up = 3200 + Math.random() * 1400;
      noiseSwell(audio, dest, now, 2.2 + Math.random() * 1.2, 0.024, "bandpass", 0.9, up * 0.8, up, up * 0.7);
    },
  },
  // Glass Swamp: two to four glass chimes on a bright scale, now and then a small water plip.
  fen: {
    name: "chime",
    chance: 0.5,
    play: (audio, dest, now) => {
      const n = 2 + Math.floor(Math.random() * 3);
      let t = now;
      for (let i = 0; i < n; i++) {
        const hz = pick([1568, 1760, 2093, 2349, 2637, 3136]);
        ring(audio, dest, t, hz, 1.3, 0.006);
        ring(audio, dest, t, hz * 2.76, 0.4, 0.0015);
        t += 0.14 + Math.random() * 0.3;
      }
      if (Math.random() < 0.45) blip(audio, dest, t + 0.2, 520 + Math.random() * 200, 1400, 0.07, 0.006);
    },
  },
  // Gold Vault: far-off coins settling (two or three metal clinks), or slow footsteps in another hall; both echo.
  vault: {
    name: "vault",
    chance: 0.45,
    play: (audio, dest, now) => {
      const echo = roomEcho(audio, dest, 0.31, 0.35, 3.5);
      if (Math.random() < 0.55) {
        const n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          const t = now + i * (0.09 + Math.random() * 0.14);
          const hz = 3000 + Math.random() * 900;
          for (const out of [dest, echo]) {
            ring(audio, out, t, hz, 0.16, out === dest ? 0.022 : 0.015, 0.002);
            ring(audio, out, t, hz * 1.47, 0.1, out === dest ? 0.013 : 0.009, 0.002);
          }
        }
      } else {
        const n = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const t = now + i * 0.56;
          const fade = 1 - i / (n + 1);
          noiseHit(audio, dest, t, 0.09, 0.045 * fade, "lowpass", 320);
          noiseHit(audio, echo, t, 0.09, 0.035 * fade, "lowpass", 320);
        }
      }
    },
  },
  // Echo Caves: a crystal humming up and fading, two close tones beating slowly, with a faint fifth above.
  echo: {
    name: "hum",
    chance: 0.4,
    play: (audio, dest, now) => {
      const hz = pick([660, 740, 880, 990]);
      const dur = 3 + Math.random() * 1.5;
      ring(audio, dest, now, hz, dur, 0.0035, 0.8);
      ring(audio, dest, now, hz + 2.5 + Math.random() * 2, dur, 0.0035, 0.8);
      ring(audio, dest, now + 0.3, hz * 1.5, dur * 0.7, 0.0012, 0.6);
    },
  },
  // Gravewatch: a low wind through the halls, sometimes an old beam or door creaking (short and woody).
  grave: {
    name: "creak",
    chance: 0.45,
    play: (audio, dest, now) => {
      noiseSwell(audio, dest, now, 2.6 + Math.random(), 0.035, "bandpass", 1.1, 220, 420 + Math.random() * 120, 260);
      if (Math.random() < 0.35) {
        const t = now + 0.6 + Math.random() * 0.8;
        const o = audio.createOscillator();
        o.type = "sawtooth";
        const f0 = 120 + Math.random() * 50;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.linearRampToValueAtTime(f0 * 0.8, t + 0.25);
        o.frequency.linearRampToValueAtTime(f0 * 0.9, t + 0.45);
        const bp = audio.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 900;
        bp.Q.value = 2.5;
        const g = audio.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.006, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(bp);
        bp.connect(g);
        g.connect(dest);
        o.start(t);
        o.stop(t + 0.52);
      }
    },
  },
  // A run of 4-7 tick-tocks (high/low clicks at a clock's half second), now and then a low gear chime.
  spire: {
    name: "tick",
    chance: 0.6,
    play: (audio, dest, now) => {
      const n = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) noiseHit(audio, dest, now + i * 0.5, 0.035, 0.03, "bandpass", i % 2 ? 1700 : 2500, 4);
      if (Math.random() < 0.2) {
        blip(audio, dest, now + n * 0.5, 196, 194, 1.4, 0.0035);
        blip(audio, dest, now + n * 0.5 + 0.02, 294, 292, 1.1, 0.002);
      }
    },
  },
  // A gust: band-passed noise that swells and its pitch rises then falls over ~2.5 s.
  ridge: {
    name: "gust",
    chance: 0.4,
    play: (audio, dest, now) => {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf(audio);
      src.loop = true;
      const f = audio.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(420, now);
      f.frequency.linearRampToValueAtTime(1100 + Math.random() * 400, now + 1.1);
      f.frequency.linearRampToValueAtTime(520, now + 2.6);
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.04, now + 1.0);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      src.start(now, Math.random() * 0.25);
      src.stop(now + 2.75);
    },
  },
  // Run 177 DUNGEON_ID: the five temples that still shared the cave drip get their own too.
  // Blue Lake: water lapping on stone - two or three soft low swells, now and then a bright drip into deep water.
  lake: {
    name: "lap",
    chance: 0.6,
    play: (audio, dest, now) => {
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const t = now + i * (0.55 + Math.random() * 0.4);
        noiseSwell(audio, dest, t, 0.9 + Math.random() * 0.5, 0.02, "lowpass", 0.7, 380, 620, 300);
      }
      if (Math.random() < 0.5) blip(audio, dest, now + 1.6 + Math.random(), 900, 1500, 0.09, 0.012);
    },
  },
  // Green Forest: creaking wood and a rustle of leaves high up.
  grove: {
    name: "creak",
    chance: 0.5,
    play: (audio, dest, now) => {
      blip(audio, dest, now, 140 + Math.random() * 40, 190 + Math.random() * 60, 0.5 + Math.random() * 0.4, 0.01);
      noiseSwell(audio, dest, now + 0.4, 1.4, 0.012, "bandpass", 0.6, 1800, 2600, 1500);
    },
  },
  // Thunder Hollow: a far roll of thunder, low and long.
  hollow: {
    name: "thunder",
    chance: 0.35,
    play: (audio, dest, now) => {
      noiseSwell(audio, dest, now, 3.2 + Math.random() * 1.5, 0.05, "lowpass", 0.8, 90, 180, 60);
      noiseHit(audio, dest, now + 0.1, 0.25, 0.02, "lowpass", 300);
    },
  },
  // One to three thick lava bubbles: a low rising blip with a soft dull pop.
  crater: {
    name: "bubble",
    chance: 0.55,
    play: (audio, dest, now) => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const t = now + i * (0.18 + Math.random() * 0.25);
        const f0 = 70 + Math.random() * 40;
        blip(audio, dest, t, f0, f0 * 2.2, 0.16, 0.02);
        noiseHit(audio, dest, t + 0.13, 0.06, 0.012, "lowpass", 500);
      }
    },
  },
};

/** The temple's own ambient accent (replaces the shared cave drip), if it has one. */
export function templeAccent(world: string | null | undefined): Accent | null {
  return (world && ACCENTS[world]) || null;
}

function startAmbience() {
  if (ambTimer != null || typeof window === "undefined") return;
  ambTimer = window.setInterval(() => {
    if (muted || hidden || !ctx || !ambBus) return;
    if (bed === "none" || bed === "chamber" || bed === "title" || bed === "files" || bed === "keep" || bed === "battle" || bed === "boss") return;
    const audio = ctx;
    ensureGraph(audio);
    const now = audio.currentTime;
    const shots = import.meta.env?.DEV ? (((window as unknown as { __ambShots?: string[] }).__ambShots ??= [])) : null;
    // Run 132: every temple dripped the same cave drip. Three now have their own quiet accent instead
    // (irregular bursts, never a steady loop): clock ticks in the spire, wind gusts on the ridge, lava bubbles in the crater.
    // Gains are set so the band-passed bursts land a few dB under the old drip ping (0.055 sine).
    const accent = bed === "dungeon" ? templeAccent(curWorld) : null;
    if (accent) {
      if (Math.random() < accent.chance) {
        accent.play(audio, ambBus, now);
        shots?.push(`${accent.name}:${curWorld ?? ""}`);
      }
    } else if (bed === "dungeon" && Math.random() < 0.5) {
      playCaveDrip(1);
      shots?.push(`drip:${curWorld ?? ""}`);
    }
    const outside = bed === "town" || bed === "field" || bed === "forest" || bed === "night" || bed === "shop" || bed === "ride";
    // The grove/hollow temples run the "forest" bed and village houses the "town" one: no birdsong indoors.
    if (outside && !sceneIndoor && nightAmt < 0.45 && Math.random() < 0) { // Run 457: off, replaced by the recorded birds loop (ambience.ts)
      // Run 358: morning birdsong. Three little species (trill, two-note whistle, chirp run) at slightly different
      // pitches and a random pan, louder in full daylight and fading as dusk comes.
      const day = 1 - nightAmt / 0.45;
      const kind = Math.floor(Math.random() * 3);
      const base = 1500 + Math.random() * 1300;
      const notes = kind === 0 ? 7 + Math.floor(Math.random() * 5) : kind === 1 ? 2 : 3 + Math.floor(Math.random() * 3);
      const pan = audio.createStereoPanner();
      pan.pan.value = Math.random() * 1.6 - 0.8;
      pan.connect(ambBus);
      let t0 = now + Math.random() * 0.3;
      for (let i = 0; i < notes; i++) {
        const o = audio.createOscillator();
        o.type = "sine";
        const dur = kind === 0 ? 0.045 : kind === 1 ? 0.28 : 0.1;
        const f0 = kind === 1 ? base * (i ? 0.84 : 1) : base * (1 + (i % 2) * 0.09);
        o.frequency.setValueAtTime(f0, t0);
        o.frequency.exponentialRampToValueAtTime(f0 * (kind === 1 ? (i ? 0.9 : 1.15) : 1.18), t0 + dur);
        const g = audio.createGain();
        const peak = 0.0075 * (0.5 + 0.5 * day);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
        o.connect(g);
        g.connect(pan);
        o.start(t0);
        o.stop(t0 + dur + 0.04);
        t0 += dur + (kind === 0 ? 0.035 : kind === 1 ? 0.08 : 0.12);
      }
      shots?.push(`bird:${bed}`);
    }
    if ((bed === "forest" || bed === "field" || bed === "night") && !sceneIndoor && Math.random() < 0.35) {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf(audio);
      const f = audio.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = bed === "forest" ? 700 : 480;
      f.Q.value = 0.5;
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.003, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      src.connect(f);
      f.connect(g);
      g.connect(ambBus);
      src.start(now);
      src.stop(now + 1.15);
      shots?.push(`rustle:${bed}`);
    }
    const crack = Math.max(fireAmt, fireNear);
    if (crack > 0.45 && Math.random() < 0.4) {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf(audio);
      const f = audio.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 900;
      const g = audio.createGain();
      g.gain.setValueAtTime(0.004 * crack, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(f);
      f.connect(g);
      g.connect(ambBus);
      src.start(now);
      src.stop(now + 0.18);
      shots?.push(`crackle:${bed}`);
    }
  }, 2600 + Math.floor(Math.random() * 1800));
}

export function sting(kind: "yes" | "pickup" | "treasure" | "key") {
  if (muted) return;
  if (NO_MUSIC) {
    noteSfx(kind === "treasure" ? 0.6 : kind === "key" ? 0.4 : 0.25);
    return;
  }
  const audio = ac();
  if (!audio) return;
  ensureGraph(audio);
  const dest = sfxBus ?? audio.destination;
  const now = audio.currentTime;
  const D4 = 293.66, Fs4 = 369.99, A4 = 440, D5 = 587.33, G4 = 392, B4 = 493.88;
  if (kind === "yes") {
    voiceOf(audio, dest, D4, now, 0.22, "pluck", 0.05);
    voiceOf(audio, dest, Fs4, now + 0.12, 0.22, "pluck", 0.045);
    voiceOf(audio, dest, A4, now + 0.24, 0.28, "pluck", 0.05);
    voiceOf(audio, dest, D5, now + 0.4, 0.45, "lead", 0.03);
    return;
  }
  if (kind === "pickup") {
    voiceOf(audio, dest, G4, now, 0.16, "pluck", 0.04);
    voiceOf(audio, dest, B4, now + 0.1, 0.28, "pluck", 0.038);
    return;
  }
  if (kind === "key") {
    const src = audio.createBufferSource();
    src.buffer = noiseBuf(audio);
    const f = audio.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 1800;
    const g = audio.createGain();
    g.gain.setValueAtTime(0.03, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + 0.07);
    voiceOf(audio, dest, A4, now + 0.05, 0.2, "pluck", 0.04);
    voiceOf(audio, dest, D5, now + 0.16, 0.35, "lead", 0.028);
    return;
  }
  voiceOf(audio, dest, D4, now, 0.2, "pluck", 0.04);
  voiceOf(audio, dest, Fs4, now + 0.14, 0.22, "pluck", 0.04);
  voiceOf(audio, dest, A4, now + 0.28, 0.24, "pluck", 0.042);
  voiceOf(audio, dest, D5, now + 0.46, 0.7, "lead", 0.032);
  voiceOf(audio, dest, A4, now + 0.46, 0.7, "pad", 0.016);
}

export function currentBed() {
  return bed;
}

export const BEDS: Bed[] = [
  "title",
  "field",
  "night",
  "town",
  "forest",
  "water",
  "battle",
  "boss",
  "dungeon",
  "keep",
  "cook",
  "chamber",
  "ride",
  "shop",
  "ending",
  "files",
];

/** Probe/debug view of the score player (bed, theme, tracks alive, sources scheduled). */
export function musicDebug() {
  return { amb: amb ? { wind: amb.wind.gain.value, insects: amb.insects.gain.value, village: amb.village.gain.value, fire: amb.fire.gain.value, drone: amb.drone.gain.value, fall: fallGain?.gain.value ?? 0, water: waterGain?.gain.value ?? 0 } : null, mix: { music: Math.sqrt(musicMix), sfx: Math.sqrt(sfxMix), talk: Math.sqrt(talkMix), amb: Math.sqrt(ambMix) }, bed, theme: player?.current ?? null, tracks: player?.trackCount ?? 0, sources: player?.sources ?? 0, ctx: ctx?.state ?? "none" };
}
if (typeof window !== "undefined" && import.meta.env?.DEV) (window as unknown as { __music: unknown }).__music = { debug: musicDebug, unlock: unlockMusic };
