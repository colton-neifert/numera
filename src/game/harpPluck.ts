// NUM-116 PLUCKABLE_HARP: tiny shared pluck pulses. The hero's Harp (and a harp-playing song teacher) records
// every note here; the 3D harp props and the plucking-hand IK read it each frame to flick the hand, shimmer the
// plucked string and pop a floating note. Kept free of imports so audio, input and the 3D rigs can all use it.
export type SongInstrument = "flute" | "ocarina" | "harp" | "trumpet";

/** Which instrument each song teacher pulls out (matches actors.tsx SONG_PROPS). Everyone else plays a flute. */
export function teacherInstrument(teacher: string | null | undefined): SongInstrument {
  if (teacher === "mira") return "harp";
  if (teacher === "nana" || teacher === "willow" || teacher === "hal") return "ocarina";
  if (teacher === "tallow" || teacher === "bram") return "trumpet";
  return "flute";
}

export const HARP_STRINGS = 6;
const NOTE_STRING: Record<string, number> = { A: 0, S: 1, D: 2, F: 3, G: 4, H: 5 };
export function stringForNote(note: string): number {
  return NOTE_STRING[note] ?? 2;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export const harpPluck = {
  /** performance.now() of the hero's last pluck (-1e9 = never). */
  at: -1e9,
  note: "",
  string: 2,
  seq: 0,
  /** performance.now() of the last note a harp-playing teacher plucked. */
  teacherAt: -1e9,
  teacherString: 2,
  teacherSeq: 0,
};

export function markHarpPluck(note = "") {
  harpPluck.at = now();
  harpPluck.note = note;
  harpPluck.string = stringForNote(note);
  harpPluck.seq += 1;
}

export function markTeacherPluck(note = "") {
  harpPluck.teacherAt = now();
  harpPluck.teacherString = stringForNote(note);
  harpPluck.teacherSeq += 1;
}

/** Seconds since a pluck timestamp. */
export function pluckAge(at: number): number {
  return (now() - at) / 1000;
}

/** 0..1 flick envelope of the plucking hand: snaps out in ~60 ms, eases back by ~300 ms. */
export function pluckFlick(age: number): number {
  if (age < 0 || age > 0.3) return 0;
  if (age < 0.06) return age / 0.06;
  const k = (age - 0.06) / 0.24;
  return (1 - k) * (1 - k);
}
