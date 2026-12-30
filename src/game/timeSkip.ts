/**
 * NUM-59 HERO_TIMESKIP (Kal): the hero grows from 8 to 15 in ONE time-skip moment (not gradual growth).
 *
 *   The knockout: a really hard hit -> his ears ring with a heartbeat -> his eyes go blurry and half-blink slowly while
 *   he lies on the ground -> black for a moment -> he wakes up in his bed, Nana says "You've been sleeping for seven
 *   years!" -> he stands up as the 15-year-old (a little taller, broader shoulders, longer hair with locks in front of
 *   the ears, a lower voice). After the skip the village has aged (the kids are taller, new kids and grown-ups live
 *   there) and everything he planted before has grown into big trees, blooms and crops with rewards.
 *
 * Pure rules and data only (no imports), so the hero rig, the cutscene director, the village and the node tests share
 * them. quests.years >= 3 has meant "the years went by" since Brief 20 (dialogue, hearts, years.tsx); the knockout
 * sets it to SKIP_YEARS (7), so every old after-the-years hook still fires.
 */

export type HeroAge = "young" | "teen";
export type Quests = Readonly<Record<string, number>> | null | undefined;

/** How many years go by. */
export const SKIP_YEARS = 7;
export const YOUNG_AGE = 8;
export const TEEN_AGE = YOUNG_AGE + SKIP_YEARS;
/** quests.years at or above this = the years have gone by (Brief 20's old three-year marker, kept for saves). */
export const YEARS_ON = 3;

export function yearsGone(q: Quests) {
  return (q?.years ?? 0) >= YEARS_ON;
}
export function heroAgeOf(q: Quests): HeroAge {
  return yearsGone(q) ? "teen" : "young";
}
export function ageYears(age: HeroAge) {
  return age === "teen" ? TEEN_AGE : YOUNG_AGE;
}

// ------------------------------------------------------------------------------------------------ hero build
/**
 * Body build per age, as multipliers on the current (young) hero rig. The teen is a little taller (whole rig), more
 * muscly: broader shoulders (shoulder joints move out), a wider chest (torso shell), thicker arms and legs; his head is
 * a touch smaller for his height (a 15-year-old's head is a smaller share of his body than an 8-year-old's).
 */
export type AgeBuild = {
  tall: number;
  shoulder: number;
  chest: number;
  chestDepth: number;
  arm: number;
  leg: number;
  hip: number;
  head: number;
  /** NUM-248: leg LENGTH (1 = the rig's own legs). Shorter legs also lower the body so the boots stay planted. */
  legLen: number;
  hair: "short" | "long";
  hairColor: string;
};
export const AGE_BUILD: Readonly<Record<HeroAge, AgeBuild>> = {
  // The current hero (Run 432: modestly lighter warm brown, short spiky hair). All 1 = no change from today.
  // NUM-248 (Kal): the young hero should look about 9-10, not a slim 12-14-year-old: bigger head (~1:6), shorter
  // legs, narrower shoulders and hips, slimmer arms, a little shorter overall.
  young: { tall: 0.95, shoulder: 0.92, chest: 0.95, chestDepth: 0.97, arm: 0.9, leg: 0.93, hip: 0.94, head: 1.15, legLen: 0.88, hair: "short", hairColor: "#6e4a2d" },
  // The 15-year-old: hair grown out and a little darker (the original darker brown before Run 432 lightened the kid).
  // NUM-248: unchanged. These are absolute multipliers on the base rig (not relative to the young build), so the
  // 15-year-old keeps exactly his old look; legLen 1 = the rig's own legs.
  teen: { tall: 1.08, shoulder: 1.13, chest: 1.12, chestDepth: 1.07, arm: 1.12, leg: 1.07, hip: 1.05, head: 0.94, legLen: 1, hair: "long", hairColor: "#5a3b24" },
};
export function buildFor(age: HeroAge): AgeBuild {
  return AGE_BUILD[age];
}

/**
 * The teen's longer hair, added on top of the short cut (heroProposal hairGeos). Each lock follows the skull from
 * (a0, e0) to (a1, e1): a = degrees round the head (0 = his face, + = his left side as seen from the front, 90 = the
 * ear), e = degrees up from the eye line (negative = below it). l0 / l1 = lift off the skull at the root / tip, r =
 * root radius. "front" locks hang IN FRONT of the ears (|a| < 90) down past the cheek to the jaw, as Kal asked.
 */
export type HairLock = { a0: number; e0: number; a1: number; e1: number; l0: number; l1: number; r: number; front?: boolean; nape?: boolean };
export const TEEN_HAIR_LOCKS: readonly HairLock[] = (() => {
  const out: HairLock[] = [];
  for (const sd of [-1, 1]) {
    // Locks in front of the ears: three per side, the front one longest, down to the jaw line.
    const FRONT: [number, number, number][] = [
      [56, -44, 0.026],
      [64, -38, 0.025],
      [72, -30, 0.023],
    ];
    for (const [a, e1, r] of FRONT) out.push({ a0: sd * (a - 4), e0: 46, a1: sd * (a + 3), e1, l0: 0.017, l1: 0.024, r, front: true });
    // A longer layer over the ears and behind them, so the side reads as grown-out hair, not a short cut.
    for (const [a, e1] of [
      [86, -24],
      [100, -28],
      [116, -32],
    ] as const)
      out.push({ a0: sd * a, e0: 40, a1: sd * (a + 6), e1, l0: 0.018, l1: 0.022, r: 0.026 });
    // The nape: hair down over the back of the neck.
    for (const [a, e1] of [
      [134, -40],
      [152, -46],
      [170, -44],
    ] as const)
      out.push({ a0: sd * a, e0: 34, a1: sd * (a + 4), e1, l0: 0.018, l1: 0.02, r: 0.028, nape: true });
  }
  return out;
})();
/** The teen's bangs reach this many degrees lower over the forehead (still above the eyes: the lowest bang ends above e = 0). */
export const TEEN_BANG_DROP = 4;
/** The top spikes calm down (longer hair lies flatter): their lift is multiplied by this. */
export const TEEN_SPIKE_K = 0.72;

// ------------------------------------------------------------------------------------------------ voice
/** The teen voice clips (public/game/sfx): the same takes Kal picked for the kid, re-pitched lower and darker. */
export const TEEN_VOICE_CLIPS = [
  "hero-jump-1",
  "hero-jump-2",
  "hero-jump-3",
  "hero-swing-1",
  "hero-swing-2",
  "hero-swing-3",
  "hero-babble",
  "hero-gasp",
] as const;
/** How much lower the teen's voice clips are than the kid's, in semitones (the files are made with this). */
export const TEEN_VOICE_SEMITONES = -4;
/** The clip to play for a hero voice clip at this age: the teen plays "hero-teen-*" instead of "hero-*". */
export function heroClipFor(name: string, age: HeroAge): string {
  if (age !== "teen") return name;
  if (!(TEEN_VOICE_CLIPS as readonly string[]).includes(name)) return name;
  return name.replace(/^hero-/, "hero-teen-");
}

// ------------------------------------------------------------------------------------------------ the cutscene
export const SKIP_LINE = "You've been sleeping for seven years!";
export const SKIP_SPEAKER = "Nana";
/** Beat times (seconds from the hit). */
export const SKIP_T = {
  hit: 0,
  down: 0.75, // he has fallen onto his back
  ring: 0.35, // the ringing + heartbeat clip starts
  blurIn: 0.7,
  blinks: 1.4, // slow half-blinks from here
  close: 5.0, // the eyes close
  black: 5.6, // fully black
  swap: 6.2, // (in the dark) seven years go by: the world and the hero change, he is put in his bed
  wake: 7.8, // black starts to lift, eyes open slowly in bed
  clear: 9.6, // the blur is gone
  line: 9.2, // Nana's line
  lineEnd: 13.9, // the voiced line is ~4.4 s
  rise: 13.5, // he gets up
  stood: 14.9,
  end: 15.3,
} as const;
/** The heartbeat thumps (seconds): slowing down as he drifts off. */
export const HEARTBEATS: readonly number[] = [0.55, 1.35, 2.25, 3.25, 4.4];
export type SkipPhase = "hit" | "ground" | "dark" | "bed" | "rise" | "done";
export type SkipView = {
  phase: SkipPhase;
  /** 0 standing .. 1 flat on his back. */
  lie: number;
  where: "ground" | "bed";
  /** CSS blur, px. */
  blur: number;
  /** Eyelids: 0 open .. 1 shut. */
  lid: number;
  /** Black over everything: 0..1. */
  black: number;
  /** Heartbeat pulse 0..1 (vignette throb). */
  pulse: number;
  /** Camera shake 0..1. */
  shake: number;
  /** Nana's line is on screen. */
  line: boolean;
  /** The 15-year-old is shown. */
  teen: boolean;
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** Slow half-blinks: lids drift between ~0.3 and ~0.75 shut, each blink slower than the last, then close. */
function lidAt(t: number) {
  if (t < SKIP_T.blinks) return 0.18 * ease((t - SKIP_T.blurIn) / (SKIP_T.blinks - SKIP_T.blurIn));
  if (t < SKIP_T.close) {
    const u = (t - SKIP_T.blinks) / (SKIP_T.close - SKIP_T.blinks);
    const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 2 * 2.5); // 2.5 slow blinks
    return 0.22 + u * 0.3 + wave * (0.32 + 0.12 * u);
  }
  if (t < SKIP_T.black) return 0.84 + 0.16 * ease((t - SKIP_T.close) / (SKIP_T.black - SKIP_T.close));
  if (t < SKIP_T.wake) return 1;
  // Waking: open slowly, one heavy half-blink, then open.
  if (t < SKIP_T.clear + 0.6) {
    const u = (t - SKIP_T.wake) / (SKIP_T.clear + 0.6 - SKIP_T.wake);
    return clamp01(1 - ease(u) + 0.35 * Math.sin(Math.PI * clamp01(u * 1.6 - 0.35)) * (1 - u));
  }
  return 0;
}
/** What the knockout-to-wake cutscene shows t seconds after the hit. */
export function skipView(t: number): SkipView {
  const T = SKIP_T;
  const phase: SkipPhase = t < T.down ? "hit" : t < T.black ? "ground" : t < T.wake ? "dark" : t < T.rise ? "bed" : t < T.end ? "rise" : "done";
  const where = t < T.swap ? "ground" : "bed";
  let lie: number;
  if (t < T.swap) lie = ease(t / T.down);
  else if (t < T.rise) lie = 1;
  else lie = 1 - ease((t - T.rise) / (T.stood - T.rise));
  let blur = 0;
  if (t < T.black) blur = 7 * ease((t - T.blurIn) / (T.close - T.blurIn));
  else if (t < T.wake) blur = 7;
  else blur = 7 * (1 - ease((t - T.wake) / (T.clear - T.wake)));
  const black = t < T.close ? 0 : t < T.black ? ease((t - T.close) / (T.black - T.close)) : t < T.wake ? 1 : 1 - ease((t - T.wake) / 1.3);
  let pulse = 0;
  for (const b of HEARTBEATS) {
    const d = t - b;
    if (d >= 0 && d < 0.5) pulse = Math.max(pulse, Math.exp(-d * 9) * (1 - (b / 6) * 0.5));
  }
  const shake = t < 0.6 ? 1 - t / 0.6 : 0;
  return {
    phase,
    lie,
    where,
    blur: Math.max(0, blur),
    lid: clamp01(lidAt(t)),
    black: clamp01(black),
    pulse,
    shake,
    line: t >= T.line && t < T.lineEnd,
    teen: t >= T.swap,
  };
}

// ------------------------------------------------------------------------------------------------ planting
export type PlantKind = "apple" | "blossom" | "sunflower" | "pumpkin" | "berry";
export type PlotStage = "empty" | "sprout" | "grown" | "picked";
export type Plot = { id: number; kind: PlantKind; dx: number; dz: number };
/**
 * Soil patches in Oakstead's garden (offsets from the old years-garden spot, years.tsx GARDEN). Each patch grows one
 * kind, so the garden turns into a little orchard: two fruit trees, a blossom tree, a bed of sunflowers, pumpkins.
 */
export const PLOTS: readonly Plot[] = [
  { id: 0, kind: "apple", dx: -4.2, dz: 2.6 },
  { id: 1, kind: "sunflower", dx: -1.4, dz: 3.6 },
  { id: 2, kind: "blossom", dx: 1.6, dz: 3.8 },
  { id: 3, kind: "pumpkin", dx: 4.4, dz: 2.8 },
  { id: 4, kind: "berry", dx: 6.6, dz: 0.6 },
];
export const PLANT_NAME: Readonly<Record<PlantKind, string>> = {
  apple: "apple seed",
  blossom: "blossom seed",
  sunflower: "sunflower seeds",
  pumpkin: "pumpkin seeds",
  berry: "berry seed",
};
/** Stand on a patch this long (seconds) with a seed to plant it. */
export const PLANT_DWELL = 0.6;
export const PLOT_R = 1.05;
export const plotKey = (id: number) => "plot" + id;
export const pickKey = (id: number) => "plotPick" + id;
export function plotStage(q: Quests, id: number): PlotStage {
  const planted = (q?.[plotKey(id)] ?? 0) > 0;
  if (!planted) return "empty";
  if (!yearsGone(q)) return "sprout";
  return (q?.[pickKey(id)] ?? 0) > 0 ? "picked" : "grown";
}
/** You can plant before the years go by, on an empty patch, with a seed in your bag. */
export function canPlant(q: Quests, id: number, seeds: number) {
  return !yearsGone(q) && plotStage(q, id) === "empty" && seeds > 0;
}
export type PlantReward = { apples: number; coins: number; heal: boolean; say: string };
/** What a grown plant gives the first time you walk up to it after the years. */
export const PLANT_REWARD: Readonly<Record<PlantKind, PlantReward>> = {
  apple: { apples: 3, coins: 0, heal: false, say: "Your apple seed is a big apple tree now. Three apples drop!" },
  blossom: { apples: 0, coins: 25, heal: false, say: "Your blossom tree is huge and pink. A coin purse was tucked in its roots. 25 coins!" },
  sunflower: { apples: 0, coins: 10, heal: true, say: "Your sunflowers are taller than you. They smell like summer. Hearts full, and 10 coins!" },
  pumpkin: { apples: 0, coins: 20, heal: false, say: "Your pumpkins are giant! Someone paid for one. 20 coins!" },
  berry: { apples: 2, coins: 5, heal: false, say: "Your berry bush is full. You pick a handful, and two apples from the next tree." },
};
/** Grown size (metres-ish scale of the mature plant) per kind; the sprout is the same tiny two-leaf shoot for all. */
export const GROWN_SCALE: Readonly<Record<PlantKind, number>> = { apple: 1.05, blossom: 1.15, sunflower: 1.0, pumpkin: 1.0, berry: 0.9 };
export const SPROUT_SCALE = 0.32;

// ------------------------------------------------------------------------------------------------ the village after
/** The village kids are taller after seven years (a visual scale on the kid rig; their games still work). */
export const KID_GROWN_K = 1.17;
export function kidScale(q: Quests, kid: boolean) {
  return kid && yearsGone(q) ? KID_GROWN_K : 1;
}
export type NewFolk = { id: string; kid: boolean; dx: number; dz: number; facing: number; look: { tunic: string; hair: string; skin: string; pants?: string; longHair?: boolean }; say: string };
/** New people in Oakstead after the skip (offsets from Oakstead's centre, VX / VZ). Spoiler-free small talk. */
export const NEW_FOLK: readonly NewFolk[] = [
  { id: "yr-tam", kid: true, dx: -9, dz: 6, facing: 0.8, look: { tunic: "#d08a3a", hair: "#3a2416", skin: "#e0b48e" }, say: "A little boy you have never met. \"Are you the one who slept seven years? Whoa.\"" },
  { id: "yr-wren", kid: true, dx: -7.4, dz: 7.6, facing: 2.2, look: { tunic: "#8fb5d8", hair: "#a8642c", skin: "#f0c8a4", longHair: true }, say: "A small girl with a jump rope. \"I'm Wren. I was born after you fell asleep!\"" },
  { id: "yr-bram", kid: false, dx: 12, dz: 9, facing: -2.4, look: { tunic: "#6a7a4a", hair: "#2a1c12", skin: "#c49a7a", pants: "#4a3a2a" }, say: "A new farmer. \"Moved here five years back. Your garden kept growing the whole time.\"" },
  { id: "yr-hazel", kid: false, dx: 9, dz: -8, facing: 1.4, look: { tunic: "#a85a6a", hair: "#6a4226", skin: "#e8c0a0", longHair: true }, say: "A woman with a basket. \"Nana told us all about you. Welcome back.\"" },
  { id: "yr-pim", kid: true, dx: 3.5, dz: 11, facing: 3.0, look: { tunic: "#7ab86a", hair: "#1e1410", skin: "#9a6a4a" }, say: "A tiny kid stares up at you. \"You're really tall.\"" },
];

// ------------------------------------------------------------------------------------------------ shared run-time hooks
/** Armed by a fight that should end in the knockout (store.hurtField reads it: the hit that would faint him starts
 *  the time skip instead). request is set by that hit; the director (world3d/timeSkipLive.ts) picks it up. */
export const skipArm = { on: false, reason: "", request: false };
/** The hero's age right now (kept in sync with the save by timeSkipLive), read by audio.ts for the voice swap. */
export const heroAgeNow: { age: HeroAge } = { age: "young" };
/** The lying-down pose the hero rig shows: k 0 standing .. 1 flat on his back; y lift (m) so his back rests on top. */
export const heroLie = { k: 0, y: 0.13 };

