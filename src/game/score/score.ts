/**
 * Numeria score: original procedural themes, all derived from one main-theme motif.
 * Pure data + note generation (no Web Audio here) so it can be unit-tested in node.
 *
 * Main motif (scale degrees in major, beats): 1 . 2 5 — ♯4 5 | 3 — — 2 3 1
 * The leap to the fifth is the "adventure", the raised fourth leaning back into it is the "wonder/mystery",
 * and the fall to the third is the warmth. Every area theme re-harmonises, re-modes or re-rhythms it.
 */

export type Inst = "flute" | "pluck" | "harp" | "bell" | "piano" | "pad" | "strings" | "brass" | "bass" | "kick" | "shaker" | "timp" | "snare";
export type Ev = { t: number; midi: number; d: number; v: number; inst: Inst; minLoop?: number };
export type ThemeId = "title" | "oakstead" | "field" | "forest" | "night" | "clearing" | "castle" | "water" | "fire" | "dark" | "snow" | "boss" | "combat" | TempleTheme;
/** Run 134: per-temple variants of the shared temple themes (same motif, own key, lead and tempo). */
export type TempleTheme = "water_reed" | "water_glass" | "fire_sand" | "snow_clock" | "forest_root" | "dark_grave" | "dark_echo" | "dark_vault";
export type Theme = { id: ThemeId; bpm: number; beats: number; events: Ev[]; gain: number; desc: string };

// ---- Motif ---------------------------------------------------------------------------------------------
/** [beat, major-scale semitone offset, beats]. 2 bars of 4/4. */
export const MOTIF: [number, number, number][] = [
  [0, 0, 1], [1, 2, 0.5], [1.5, 7, 1.5], [3, 6, 0.5], [3.5, 7, 0.5],
  [4, 4, 2], [6, 2, 0.5], [6.5, 4, 0.5], [7, 0, 1],
];
/** Full main theme: A (motif), A' (motif a third up, open ending), B (falling sequence), A'' (climb home). 8 bars. */
export const MAIN: [number, number, number][] = [
  ...MOTIF,
  [8, 4, 1], [9, 5, 0.5], [9.5, 9, 1.5], [11, 8, 0.5], [11.5, 9, 0.5], [12, 7, 3], [15, 2, 1],
  [16, 9, 1], [17, 7, 0.5], [17.5, 4, 1.5], [19, 2, 1], [20, 7, 1], [21, 5, 0.5], [21.5, 2, 1.5], [23, -1, 1],
  [24, 0, 1], [25, 2, 0.5], [25.5, 7, 1.5], [27, 6, 0.5], [27.5, 7, 0.5], [28, 11, 1], [29, 12, 3],
];

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const MODES: Record<string, number[]> = {
  major: MAJOR,
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};
/** Re-mode a major-scale offset (chromatic notes keep their offset from the nearest degree below). */
export function remode(semi: number, mode: number[]): number {
  const oct = Math.floor(semi / 12);
  const r = semi - oct * 12;
  let deg = 0;
  for (let i = 0; i < 7; i++) if (MAJOR[i] <= r) deg = i;
  return oct * 12 + mode[deg] + (r - MAJOR[deg]);
}
type Line = [number, number, number][];
const shift = (l: Line, beats: number): Line => l.map(([t, s, d]) => [t + beats, s, d]);
const stretch = (l: Line, k: number): Line => l.map(([t, s, d]) => [t * k, s, d * k]);
const mode = (l: Line, m: number[]): Line => l.map(([t, s, d]) => [t, remode(s, m), d]);

/** chord = [beat, root offset from tonic, quality offsets] */
type Chord = [number, number, number[]];
const MAJ = [0, 4, 7], MIN = [0, 3, 7], SUS = [0, 5, 7], MAJ7 = [0, 4, 7, 11], MIN7 = [0, 3, 7, 10], ADD9 = [0, 4, 7, 14];

function melody(l: Line, tonic: number, inst: Inst, v: number, extra: Partial<Ev> = {}): Ev[] {
  return l.map(([t, s, d]) => ({ t, midi: tonic + s, d, v, inst, ...extra }));
}
function pads(chords: Chord[], beats: number, tonic: number, inst: Inst, v: number, extra: Partial<Ev> = {}): Ev[] {
  const out: Ev[] = [];
  chords.forEach(([t, r, q], i) => {
    const end = i + 1 < chords.length ? chords[i + 1][0] : beats;
    for (const s of q.slice(0, 3)) out.push({ t, midi: tonic - 12 + r + s, d: end - t, v, inst, ...extra });
  });
  return out;
}
function bassLine(chords: Chord[], beats: number, tonic: number, inst: Inst, v: number, every: number, extra: Partial<Ev> = {}): Ev[] {
  const out: Ev[] = [];
  chords.forEach(([t, r], i) => {
    const end = i + 1 < chords.length ? chords[i + 1][0] : beats;
    for (let b = t; b < end - 0.01; b += every) out.push({ t: b, midi: tonic - 24 + r, d: Math.min(every, end - b) * 0.9, v, inst, ...extra });
  });
  return out;
}
/** Arpeggio over each chord: pattern of chord-tone indices (3 = octave of root, 4 = octave third) at `step` beats. */
function arp(chords: Chord[], beats: number, tonic: number, inst: Inst, v: number, step: number, pat: number[], oct = 0, extra: Partial<Ev> = {}): Ev[] {
  const out: Ev[] = [];
  let k = 0;
  chords.forEach(([t, r, q], i) => {
    const end = i + 1 < chords.length ? chords[i + 1][0] : beats;
    for (let b = t; b < end - 0.01; b += step) {
      const p = pat[k++ % pat.length];
      const s = p < q.length ? q[p] : q[p % q.length] + 12;
      out.push({ t: b, midi: tonic + oct * 12 + r + s, d: step * 1.6, v, inst, ...extra });
    }
  });
  return out;
}
function perc(beats: number, inst: Inst, v: number, hits: number[], bar = 4, extra: Partial<Ev> = {}): Ev[] {
  const out: Ev[] = [];
  for (let b = 0; b < beats; b += bar) for (const h of hits) out.push({ t: b + h, midi: 0, d: 0.2, v, inst, ...extra });
  return out;
}

// ---- Themes --------------------------------------------------------------------------------------------
const D4 = 62, F4 = 65, E4 = 64, A4 = 69, Bb3 = 58, C4 = 60, B3 = 59, G4 = 67, D5 = 74;

function title(): Theme {
  const k = D4, beats = 32;
  const ch: Chord[] = [[0, 0, ADD9], [4, -3, MIN7], [8, 5, MAJ], [12, 7, SUS], [16, 9, MIN], [20, 7, MAJ], [24, 5, MAJ7], [28, 7, MAJ]];
  return {
    id: "title", bpm: 84, beats, gain: 1, desc: "Main theme. D major, 84 bpm. Flute melody (full MAIN), harp arpeggios, warm strings, soft bass.",
    events: [...melody(MAIN, k, "flute", 0.9), ...arp(ch, beats, k, "harp", 0.42, 0.5, [0, 1, 2, 3, 2, 1], -1), ...pads(ch, beats, k, "strings", 0.32), ...bassLine(ch, beats, k, "bass", 0.5, 4)],
  };
}
function oakstead(): Theme {
  // 3/4 village waltz in F: motif rhythm folded into 3-beat bars, plucked lute + piano, no drums, cozy.
  const k = F4, beats = 36;
  const waltz: Line = [[0, 0, 1], [1, 2, 1], [2, 7, 1], [3, 6, 0.5], [3.5, 7, 0.5], [4, 4, 2], [6, 2, 1], [7, 4, 1], [8, 0, 1], [9, 4, 1], [10, 5, 1], [11, 9, 1], [12, 7, 3], [15, 9, 1], [16, 7, 1], [17, 4, 1], [18, 5, 1.5], [19.5, 4, 0.5], [20, 2, 1], [21, 4, 3], [24, 0, 1], [25, 2, 1], [26, 7, 1], [27, 6, 0.5], [27.5, 7, 0.5], [28, 9, 2], [30, 7, 1], [31, 4, 1], [32, 2, 1], [33, 0, 3]];
  const ch: Chord[] = [[0, 0, MAJ], [3, 5, MAJ], [6, 7, MAJ], [9, 0, MAJ], [12, -3, MIN], [15, 5, MAJ], [18, 2, MIN], [21, 7, MAJ], [24, 0, MAJ], [27, 5, MAJ], [30, 7, SUS], [33, 0, MAJ]];
  return {
    id: "oakstead", bpm: 108, beats, gain: 1.2, desc: "Oakstead. F major waltz (3/4), 108 bpm. Piano melody, plucked lute oom-pah-pah, soft bass. Motif folded into 3-beat bars.",
    events: [...melody(waltz, k + 12, "piano", 0.6), ...bassLine(ch, beats, k, "bass", 0.45, 3), ...arp(ch, beats, k, "pluck", 0.3, 1, [9, 1, 2], 0).filter((e) => e.t % 3 !== 0)],
  };
}
function field(): Theme {
  // Expansive: D lydian, motif stretched over long bars, strings swell, flowing pluck, light shaker.
  const k = D4, beats = 64;
  const mel = mode(stretch(MAIN, 2), MODES.lydian);
  const ch: Chord[] = [[0, 0, ADD9], [8, 2, MAJ], [16, 0, ADD9], [24, 2, MAJ], [32, -3, MIN7], [40, 7, MAJ], [48, 5, MAJ7], [56, 7, SUS]];
  return {
    id: "field", bpm: 112, beats, gain: 0.95, desc: "Open field. D lydian, 112 bpm (half-time feel). Flute melody = MAIN at double length, strings, flowing pluck 8ths, shaker.",
    events: [...melody(mel, k, "flute", 0.85), ...pads(ch, beats, k, "strings", 0.3), ...arp(ch, beats, k, "pluck", 0.28, 0.5, [0, 1, 2, 3, 4, 3, 2, 1], -1), ...bassLine(ch, beats, k, "bass", 0.45, 4), ...perc(beats, "shaker", 0.12, [0.5, 1.5, 2.5, 3.5])],
  };
}
function forest(): Theme {
  // Mysterious, delicate: E dorian, motif broken into fragments with rests, harp + bell, very light.
  const k = E4, beats = 32;
  const frag: Line = [[0, 0, 1], [1, 2, 0.5], [1.5, 7, 2.5], [6, 6, 0.5], [6.5, 7, 1.5], [12, 4, 1], [13, 2, 0.5], [13.5, 0, 2.5], [20, 7, 1], [21, 9, 0.5], [21.5, 7, 1.5], [23, 6, 1], [24, 4, 4]];
  const ch: Chord[] = [[0, 0, MIN7], [8, 5, MAJ], [16, 0, MIN7], [24, 3, MAJ]];
  return {
    id: "forest", bpm: 76, beats, gain: 1.25, desc: "Forest. E dorian, 76 bpm. Bell (FM) motif fragments with rests, slow harp arpeggio, airy pad.",
    events: [...melody(mode(frag, MODES.dorian), k + 12, "bell", 0.5), ...arp(ch, beats, k, "harp", 0.3, 1, [0, 2, 3, 1], -1), ...pads(ch, beats, k, "pad", 0.22)],
  };
}
function night(): Theme {
  // Night in the vale: the motif slowed and in D dorian (the warm third turns wistful), a soft piano alone over
  // a held pad and one low harp note per bar. Lots of space; crickets in the ambience fill the rests.
  const k = D4, beats = 32;
  const mel = mode(stretch(MOTIF, 2), MODES.dorian);
  const ch: Chord[] = [[0, 0, MIN7], [8, -2, MAJ], [16, 5, MAJ7], [24, 7, SUS]];
  return {
    id: "night", bpm: 64, beats, gain: 1.3, desc: "Night. D dorian, 64 bpm. Piano carries the motif at half speed, slow pad, one low harp note per bar. Shares the field motif so dusk feels like the same place, quieter.",
    events: [...melody(mel, k + 12, "piano", 0.42), ...pads(ch, beats, k, "pad", 0.2), ...arp(ch, beats, k, "harp", 0.22, 4, [0, 2], -1)],
  };
}
function clearing(): Theme {
  const k = A4, beats = 24;
  return {
    id: "clearing", bpm: 60, beats, gain: 1.5, desc: "Hidden clearing. A lydian, 60 bpm. Only the motif's first three notes on bells, echoing, over a held pad.",
    events: [...melody(mode([[0, 0, 2], [2, 2, 1], [3, 7, 5], [12, 7, 2], [14, 6, 1], [15, 7, 5]], MODES.lydian), k, "bell", 0.45), ...pads([[0, 0, MAJ7], [12, 2, MAJ]], beats, k, "pad", 0.2)],
  };
}
function castle(): Theme {
  // Grand but restrained: Bb major, motif in augmentation on brass, strings sustain, timpani on downbeats.
  const k = Bb3, beats = 32;
  const ch: Chord[] = [[0, 0, MAJ], [4, 5, MAJ], [8, -3, MIN], [12, 7, SUS], [16, 0, MAJ], [20, 3, MAJ], [24, 5, MAJ], [28, 7, MAJ]];
  return {
    id: "castle", bpm: 72, beats, gain: 0.9, desc: "Castle. Bb major, 72 bpm. Gentle brass carries the motif (augmented), strings answer, timpani on bar downbeats.",
    events: [...melody(stretch(MOTIF, 2), k + 12, "brass", 0.55), ...melody(shift(stretch(MOTIF, 2).map(([t, s, d]) => [t, s + 7, d] as [number, number, number]), 16), k + 12, "strings", 0.45), ...pads(ch, beats, k, "strings", 0.28), ...bassLine(ch, beats, k, "bass", 0.4, 4), ...perc(beats, "timp", 0.35, [0])],
  };
}
function water(): Theme {
  const k = A4 - 12, beats = 32;
  const ch: Chord[] = [[0, 0, MIN7], [8, -4, MAJ7], [16, -7, MAJ], [24, -5, SUS]];
  return {
    id: "water", bpm: 84, beats, gain: 1.2, desc: "Water temple. A aeolian, 84 bpm. Rippling harp 16ths, FM bell motif (aeolian, slowed), watery pad.",
    events: [...arp(ch, beats, k, "harp", 0.26, 0.25, [0, 1, 2, 3, 4, 3, 2, 1], 0), ...melody(mode(stretch(MOTIF, 2), MODES.aeolian), k + 12, "bell", 0.42), ...pads(ch, beats, k, "pad", 0.25), ...bassLine(ch, beats, k, "bass", 0.35, 8)],
  };
}
function fire(): Theme {
  // Tense, rhythmic, low: C phrygian ostinato in 3+3+2, motif low on brass.
  const k = C4 - 12, beats = 16;
  const ost: Ev[] = [];
  for (let b = 0; b < beats; b += 4) for (const [o, s] of [[0, 0], [0.75, 0], [1.5, 1], [2.25, 0], [3, 3], [3.5, 1]] as [number, number][]) ost.push({ t: b + o, midi: k + s, d: 0.4, v: 0.5, inst: "pluck" });
  return {
    id: "fire", bpm: 118, beats, gain: 0.85, desc: "Fire temple. C phrygian, 118 bpm. Low plucked 3+3+2 ostinato, brass motif in phrygian, kick + snare pattern.",
    events: [...ost, ...bassLine([[0, 0, MIN], [8, 1, MAJ]], beats, k + 12, "bass", 0.5, 2), ...melody(mode(MOTIF, MODES.phrygian), k + 12, "brass", 0.42, { minLoop: 1 }), ...melody(shift(mode(MOTIF, MODES.phrygian).map(([t, s, d]) => [t, s + 3, d] as [number, number, number]), 8), k + 12, "brass", 0.4, { minLoop: 1 }), ...perc(beats, "kick", 0.45, [0, 0.75, 1.5]), ...perc(beats, "snare", 0.2, [3])],
  };
}
function dark(): Theme {
  // Sparse, eerie: B harmonic minor fragments, long silences, never loud.
  const k = B3, beats = 48;
  return {
    id: "dark", bpm: 54, beats, gain: 1.5, desc: "Shadow temple. B harmonic minor, 54 bpm. Two-note motif shards on low bell with long rests, a single low pad breath per phrase.",
    events: [...melody(mode([[0, 0, 2], [2, 7, 4], [16, 6, 1], [17, 7, 5], [32, 4, 2], [34, 2, 1.5], [35.5, 0, 6]], MODES.harmonic), k, "bell", 0.35), { t: 0, midi: k - 12, d: 12, v: 0.2, inst: "pad" }, { t: 24, midi: k - 11, d: 12, v: 0.18, inst: "pad" }],
  };
}
function snow(): Theme {
  const k = E4 + 12, beats = 32;
  const ch: Chord[] = [[0, 0, MAJ7], [8, 2, MAJ], [16, -3, MIN7], [24, 2, ADD9]];
  return {
    id: "snow", bpm: 66, beats, gain: 1.35, desc: "Snowfields. E lydian, 66 bpm. High bells (motif, lydian ♯4 ringing), wide slow pad, celesta-like piano sparkles.",
    events: [...melody(mode(MOTIF, MODES.lydian), k, "bell", 0.42), ...melody(shift(mode(MOTIF, MODES.lydian), 16), k + 7, "bell", 0.32), ...pads(ch, beats, k - 12, "pad", 0.25), ...arp(ch, beats, k, "piano", 0.18, 2, [0, 2, 1, 3], 0)],
  };
}
function boss(): Theme {
  // Building, not a wall: loop 0 bass+drums, loop 1 adds brass motif (D minor), loop 2 adds strings counter.
  const k = D4 - 12, beats = 16;
  const mel = mode(MOTIF, MODES.harmonic);
  const ch: Chord[] = [[0, 0, MIN], [4, -2, MAJ], [8, -4, MAJ], [12, -5, MAJ]];
  return {
    id: "boss", bpm: 136, beats, gain: 0.95, desc: "Boss. D harmonic minor, 136 bpm. 8th-note bass ostinato + kick/snare from the start; brass motif joins on loop 2, strings counter-line on loop 3.",
    events: [...bassLine(ch, beats, k + 12, "bass", 0.6, 0.5), ...perc(beats, "kick", 0.5, [0, 1.5, 2]), ...perc(beats, "snare", 0.28, [1, 3]), ...melody(mel, k + 24, "brass", 0.5, { minLoop: 1 }), ...melody(shift(mel, 8).map((e) => e), k + 29, "brass", 0.45, { minLoop: 1 }), ...pads(ch, beats, k + 24, "strings", 0.28, { minLoop: 2 })],
  };
}
function combat(): Theme {
  const k = A4 - 12, beats = 8;
  return {
    id: "combat", bpm: 144, beats, gain: 0.9, desc: "Combat layer. A minor, 144 bpm, 2-bar loop. Driving pluck ostinato, motif head (3 notes) on brass, kick/snare.",
    events: [...arp([[0, 0, MIN], [4, -2, MAJ]], beats, k, "pluck", 0.35, 0.5, [0, 0, 2, 0, 1, 0, 2, 3], 0), ...melody([[0, 0, 0.5], [0.5, 2, 0.5], [1, 7, 1.5]].map(([t, s, d]) => [t, remode(s, MODES.aeolian), d] as [number, number, number]), k + 12, "brass", 0.42), ...bassLine([[0, 0, MIN], [4, -2, MAJ]], beats, k, "bass", 0.5, 1), ...perc(beats, "kick", 0.45, [0, 2]), ...perc(beats, "snare", 0.25, [1, 3])],
  };
}

/**
 * Run 134: temples in a group (water, fire, snow, forest, dark) all played one identical theme. Each extra temple
 * now gets a variant of its group's theme: transposed to its own key, the lead (and some accompaniment) on another
 * instrument, its own tempo. Same original motif, so the family still holds.
 */
type Variant = { base: () => Theme; semi: number; bpm: number; swap: Partial<Record<Inst, Inst>>; desc: string };
const VARIANTS: Record<TempleTheme, Variant> = {
  water_reed: { base: water, semi: -2, bpm: 78, swap: { bell: "flute", harp: "pluck" }, desc: "Reed Crypt. G aeolian, 78 bpm. The water motif on a breathy flute over plucked ripples." },
  water_glass: { base: water, semi: 3, bpm: 90, swap: { bell: "piano" }, desc: "Glass Swamp. C aeolian, 90 bpm. Bright piano carries the motif over the harp ripples." },
  fire_sand: { base: fire, semi: 2, bpm: 104, swap: { brass: "flute", snare: "shaker" }, desc: "Sun Waste. D phrygian, 104 bpm. A desert flute on the motif, shaker instead of snare." },
  snow_clock: { base: snow, semi: -4, bpm: 80, swap: { bell: "pluck", piano: "harp" }, desc: "Clock Tower. C lydian, 80 bpm. Plucked, clockwork-like motif over harp; a touch quicker than the ridge." },
  forest_root: { base: forest, semi: -5, bpm: 70, swap: { bell: "flute", harp: "pluck" }, desc: "Rootdeep Hollow. B dorian, 70 bpm. Low flute fragments, plucked roots, the same airy pad." },
  dark_grave: { base: dark, semi: -3, bpm: 50, swap: { bell: "strings" }, desc: "Gravewatch. G# harmonic minor, 50 bpm. The shards on soft low strings, slower and gentler." },
  dark_echo: { base: dark, semi: 5, bpm: 58, swap: { bell: "harp" }, desc: "Echo Caves. E harmonic minor, 58 bpm. The shards on a ringing harp, a fourth higher." },
  dark_vault: { base: dark, semi: 2, bpm: 62, swap: { bell: "piano" }, desc: "Gold Vault. C# harmonic minor, 62 bpm. The shards on piano, a little brisker." },
};
function variant(id: TempleTheme): Theme {
  const v = VARIANTS[id];
  const b = v.base();
  return {
    id,
    bpm: v.bpm,
    beats: b.beats,
    gain: b.gain,
    desc: v.desc,
    events: b.events.map((e) => ({ ...e, inst: v.swap[e.inst] ?? e.inst, midi: e.midi ? e.midi + v.semi : e.midi })),
  };
}

const BUILDERS: Record<ThemeId, () => Theme> = {
  title, oakstead, field, night, forest, clearing, castle, water, fire, dark, snow, boss, combat,
  ...(Object.fromEntries((Object.keys(VARIANTS) as TempleTheme[]).map((id) => [id, () => variant(id)])) as Record<TempleTheme, () => Theme>),
};
const cache = new Map<ThemeId, Theme>();
export function theme(id: ThemeId): Theme {
  let t = cache.get(id);
  if (!t) {
    t = BUILDERS[id]();
    t.events.sort((a, b) => a.t - b.t);
    cache.set(id, t);
  }
  return t;
}
export const THEME_IDS = Object.keys(BUILDERS) as ThemeId[];
void D5; void G4;

// ---- Area -> theme -------------------------------------------------------------------------------------
const WATER_WORLDS = new Set(["lake", "marsh", "fen"]);
const FIRE_WORLDS = new Set(["crater", "waste"]);
const SNOW_WORLDS = new Set(["ridge", "spire"]);
/** Run 134: temples with their own variant of the group theme (lake, crater, ridge, grove, cavern keep the base). */
const TEMPLE_THEME: Record<string, TempleTheme> = { marsh: "water_reed", fen: "water_glass", waste: "fire_sand", spire: "snow_clock", hollow: "forest_root", grave: "dark_grave", echo: "dark_echo", vault: "dark_vault" };

/** Which theme a music bed plays. Beds that share a theme (ride/field/night, town/shop/cook) never restart. */
export function themeForBed(bed: string, world?: string | null): ThemeId | null {
  switch (bed) {
    case "none": return null;
    case "title": case "files": case "ending": return "title";
    case "town": case "shop": case "cook": return "oakstead";
    case "field": case "ride": return "field";
    case "night": return "night";
    case "forest": return world === "hollow" ? "forest_root" : "forest"; // grove/hollow temples run the forest bed
    case "chamber": return "clearing";
    case "keep": return "castle";
    case "snow": return "snow";
    case "water": return "water";
    case "battle": return "combat";
    case "boss": return "boss";
    case "dungeon":
      if (world && TEMPLE_THEME[world]) return TEMPLE_THEME[world];
      if (world && WATER_WORLDS.has(world)) return "water";
      if (world && FIRE_WORLDS.has(world)) return "fire";
      if (world && SNOW_WORLDS.has(world)) return "snow";
      if (world === "grove" || world === "hollow") return "forest";
      return "dark";
    default: return "field";
  }
}

// ---- Crossfade -----------------------------------------------------------------------------------------
/** Seconds to fade between two themes: danger comes in fast, leaving a fight and area changes are gentle. */
export function fadeSeconds(from: ThemeId | null, to: ThemeId | null): number {
  if (!from) return 1.2;
  if (!to) return 1.2;
  if (to === "combat" || to === "boss") return 0.8;
  if (from === "combat" || from === "boss") return 3;
  return 2.6;
}
/** Equal-power crossfade at progress p (0..1): out = cos, in = sin. Each <= 1, power sum = 1. */
export function xfade(p: number): { out: number; in: number } {
  const q = Math.max(0, Math.min(1, p));
  return { out: Math.cos((q * Math.PI) / 2), in: Math.sin((q * Math.PI) / 2) };
}
export function curve(from: number, to: number, n = 24, fadeIn = to > from): Float32Array {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = xfade(i / (n - 1));
    const k = fadeIn ? x.in : x.out;
    c[i] = fadeIn ? from + (to - from) * k : to + (from - to) * k;
  }
  return c;
}
export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
