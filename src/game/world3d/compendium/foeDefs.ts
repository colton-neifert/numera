/**
 * Run 177 COMPENDIUM: Payton's "Numeria Enemy Compendium" foes (docs/enemy-compendium.md). Original names only.
 * Pure data, shared by the brain (foeBrain.ts), the models (foeModels.tsx) and the tests.
 */
export type FoeAi = "charger" | "flyer" | "brute" | "biter" | "hopper" | "archer";
export type SpeciesId =
  | "tuskrump" | "flitwing" | "frostwing" | "cinderwing" | "grubgob" | "snapvine" | "hopplegs" | "emberhop"
  | "stingtail" | "gritant" | "shellbug" | "webskitter" | "hisslet" | "rookbeak"
  | "hogbrute" | "rattlebones" | "needlewasp" | "ropesnap" | "dashclaw" | "brambleback"
  | "ironback" | "snapshell" | "boulderback" | "coilcrusher" | "broodweaver" | "hangspinner"
  | "maskedgob" | "stonesentry" | "lanternwisp" | "buzzbee" | "gulpblob" | "shambler"
  | "reedarcher" | "bonesarcher" | "gloomknight" | "cragmaw" | "cragpup" | "gildedhang"
  | "glimmerbub" | "hexrobe" | "duskmage" | "wrapwalker" | "tombshuffler" | "ironhulk"
  | "glowgulper" | "snapfin" | "sentinelnight" | "maskedcolossus" | "gullbrig" | "fusemouse"
  | "blastbloom" | "bomblet" | "blazejelly" | "frostjelly" | "tidemage" | "stonemage"
  | "whirlgust" | "bubbleclutch" | "finfolk" | "finfolkspear" | "mossgolem" | "thornhulk"
  | "rubblehulk" | "cairntitan" | "magmahulk";
export type DropKind = "coin" | "heart" | "seed" | "arrow";

export type Species = {
  id: SpeciesId;
  name: string;
  /** Sheet card (concept-sheet label) this foe comes from; for the compendium only, never shown in game. */
  card: string;
  ai: FoeAi;
  hp: number;
  /** Hero damage per hit (quarter hearts). */
  dmg: number;
  /** Notice range (m). */
  sight: number;
  /** Move speed (m/s). */
  speed: number;
  /** Body radius (m) for hits and pushes. */
  r: number;
  /** Visual scale. */
  scale: number;
  /** In-game hint shown the first time you meet one (teaches the weakness). */
  tip: string;
  /** [kind, n, weight] drop table; one roll on defeat. */
  drops: [DropKind | "none", number, number][];
  /** What the defeat poof looks like. */
  poof: "dust" | "leaf" | "ash" | "frost" | "spark";
  /** Front guarded (pincers / shell): sword hits from the front glance unless it is open (recover / stun). */
  guard?: boolean;
};

export const SPECIES: Record<SpeciesId, Species> = {
  tuskrump: {
    id: "tuskrump", name: "Tuskrump", card: "Wild Boar", ai: "charger", hp: 4, dmg: 4, sight: 15, speed: 10.5, r: 0.95, scale: 1,
    tip: "Tuskrump! It charges straight. Step aside or raise your shield, then cut it while it's dizzy.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["coin", 1, 2]], poof: "dust",
  },
  flitwing: {
    id: "flitwing", name: "Flitwing", card: "Keese", ai: "flyer", hp: 1, dmg: 2, sight: 12, speed: 4.6, r: 0.55, scale: 1,
    tip: "Flitwing! One cut, or a slingshot seed, knocks it out of the air.",
    drops: [["none", 0, 3], ["coin", 1, 3], ["heart", 1, 1]], poof: "dust",
  },
  frostwing: {
    id: "frostwing", name: "Frostwing", card: "Blue Keese", ai: "flyer", hp: 1, dmg: 2, sight: 12, speed: 4.2, r: 0.55, scale: 1.05,
    tip: "Frostwing! Its touch is icy and slows you. Cut it before it swoops.",
    drops: [["none", 0, 2], ["coin", 1, 3], ["heart", 1, 1]], poof: "frost",
  },
  cinderwing: {
    id: "cinderwing", name: "Cinderwing", card: "Red Keese", ai: "flyer", hp: 1, dmg: 3, sight: 13, speed: 5.4, r: 0.55, scale: 1.05,
    tip: "Cinderwing! Fast and hot. Raise your shield as it dives, then cut.",
    drops: [["none", 0, 2], ["coin", 5, 1], ["coin", 1, 2]], poof: "ash",
  },
  grubgob: {
    id: "grubgob", name: "Grubgob", card: "Bokoblin", ai: "brute", hp: 4, dmg: 4, sight: 13, speed: 2.7, r: 0.75, scale: 1,
    tip: "Grubgob! Watch its club go up. Shield the swing, then hit it while it wobbles.",
    drops: [["coin", 5, 3], ["coin", 1, 3], ["heart", 1, 2], ["seed", 5, 1]], poof: "dust",
  },
  snapvine: {
    id: "snapvine", name: "Snapvine", card: "Deku Baba", ai: "biter", hp: 2, dmg: 3, sight: 4.6, speed: 0, r: 0.8, scale: 1,
    tip: "Snapvine! It lunges to bite. Back off, then cut the stem while it's stretched out.",
    drops: [["seed", 5, 3], ["coin", 1, 2], ["heart", 1, 1]], poof: "leaf",
  },
  hopplegs: {
    id: "hopplegs", name: "Hopplegs", card: "Tektite", ai: "hopper", hp: 2, dmg: 3, sight: 15, speed: 6, r: 0.75, scale: 1,
    tip: "Hopplegs! You can't hit it in the air. Cut it right after it lands.",
    drops: [["coin", 1, 3], ["coin", 5, 1], ["heart", 1, 2]], poof: "spark",
  },
  emberhop: {
    id: "emberhop", name: "Ember Hopplegs", card: "Tektite (Red)", ai: "hopper", hp: 3, dmg: 4, sight: 17, speed: 8, r: 0.8, scale: 1.1,
    tip: "Ember Hopplegs! It jumps farther. Wait for the landing, then strike.",
    drops: [["coin", 5, 2], ["coin", 1, 2], ["heart", 1, 2]], poof: "ash",
  },
  // ---- batch 2: critters of the dry road, the woods and the farms
  stingtail: {
    id: "stingtail", name: "Stingtail", card: "Scorpion", ai: "brute", hp: 3, dmg: 4, sight: 11, speed: 2.4, r: 0.85, scale: 1, guard: true,
    tip: "Stingtail! Its pincers guard its face. Cut its side, or strike right after its tail stabs the ground.",
    drops: [["coin", 5, 3], ["coin", 1, 2], ["heart", 1, 2]], poof: "dust",
  },
  gritant: {
    id: "gritant", name: "Grit Ant", card: "Giant Ant", ai: "brute", hp: 1, dmg: 2, sight: 12, speed: 3.6, r: 0.6, scale: 1,
    tip: "Grit Ants come in a line. One cut each, but don't let them surround you.",
    drops: [["none", 0, 3], ["coin", 1, 3], ["seed", 5, 1]], poof: "dust",
  },
  shellbug: {
    id: "shellbug", name: "Shellbug", card: "Beetle", ai: "charger", hp: 2, dmg: 3, sight: 12, speed: 8, r: 0.7, scale: 1,
    tip: "Shellbug! Its shell is too hard from the front. Let it ram your shield and flip over, then strike.",
    drops: [["coin", 1, 3], ["coin", 5, 1], ["heart", 1, 2]], poof: "spark",
  },
  webskitter: {
    id: "webskitter", name: "Webskitter", card: "Spider", ai: "hopper", hp: 2, dmg: 3, sight: 13, speed: 6.5, r: 0.8, scale: 1,
    tip: "Webskitter! It pounces. Step back as it jumps, then cut it when it lands.",
    drops: [["coin", 1, 3], ["coin", 5, 1], ["heart", 1, 2]], poof: "dust",
  },
  hisslet: {
    id: "hisslet", name: "Hisslet", card: "Snake", ai: "biter", hp: 2, dmg: 3, sight: 10, speed: 2.2, r: 0.7, scale: 1,
    tip: "Hisslet! When it rears up it will strike. Shield or step back, then cut it while it's stretched out.",
    drops: [["coin", 1, 3], ["heart", 1, 2], ["seed", 5, 1]], poof: "leaf",
  },
  rookbeak: {
    id: "rookbeak", name: "Rookbeak", card: "Crow", ai: "flyer", hp: 1, dmg: 2, sight: 15, speed: 5, r: 0.6, scale: 1.05,
    tip: "Rookbeak! It circles high, then swoops. Cut it on the way down, or knock it out with a seed.",
    drops: [["none", 0, 2], ["coin", 1, 3], ["coin", 5, 1]], poof: "dust",
  },
  // ---- batch 3: field brutes, bones, and quick little biters
  hogbrute: {
    id: "hogbrute", name: "Hogbrute", card: "Moblin", ai: "brute", hp: 6, dmg: 6, sight: 14, speed: 2.3, r: 1.0, scale: 1.15, guard: true,
    tip: "Hogbrute! Its spear guards the front. Dodge the thrust, then hit it while it's stuck out, or go round its back.",
    drops: [["coin", 20, 1], ["coin", 5, 3], ["heart", 1, 3]], poof: "dust",
  },
  rattlebones: {
    id: "rattlebones", name: "Rattlebones", card: "Stalfos", ai: "brute", hp: 4, dmg: 4, sight: 12, speed: 3, r: 0.8, scale: 1, guard: true,
    tip: "Rattlebones blocks with its shield! Shield its chop so it staggers, then cut. Or slip round to its side.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "dust",
  },
  needlewasp: {
    id: "needlewasp", name: "Needlewasp", card: "Stinger", ai: "flyer", hp: 1, dmg: 3, sight: 13, speed: 5.5, r: 0.55, scale: 1,
    tip: "Needlewasp! It dives stinger-first. Raise your shield, then cut it as it pulls up.",
    drops: [["none", 0, 2], ["coin", 1, 3], ["heart", 1, 1]], poof: "spark",
  },
  ropesnap: {
    id: "ropesnap", name: "Ropesnap", card: "Rope", ai: "charger", hp: 1, dmg: 2, sight: 11, speed: 9, r: 0.55, scale: 1,
    tip: "Ropesnap! It darts straight at you when you line up. Side-step, then cut it.",
    drops: [["coin", 1, 3], ["heart", 1, 2], ["none", 0, 1]], poof: "leaf",
  },
  dashclaw: {
    id: "dashclaw", name: "Dashclaw", card: "Raptor", ai: "hopper", hp: 3, dmg: 4, sight: 16, speed: 8, r: 0.85, scale: 1.05,
    tip: "Dashclaw! It leaps at you. You can't hit it mid-air: step aside, then strike as it lands.",
    drops: [["coin", 5, 3], ["coin", 1, 2], ["heart", 1, 2]], poof: "dust",
  },
  brambleback: {
    id: "brambleback", name: "Brambleback", card: "Thorny", ai: "charger", hp: 3, dmg: 4, sight: 11, speed: 6.5, r: 0.95, scale: 1,
    tip: "Brambleback! Spines out means don't touch. Wait until it tucks them in after it rolls, then strike.",
    drops: [["seed", 5, 3], ["coin", 5, 2], ["heart", 1, 2]], poof: "leaf",
  },

  // ---- batch 4: hard shells, coils, and hanging cave spiders
  ironback: {
    id: "ironback", name: "Ironback Beetle", card: "Iron Beetle", ai: "charger", hp: 4, dmg: 4, sight: 12, speed: 7, r: 0.85, scale: 1.1, guard: true,
    tip: "Ironback Beetle! Its steel shell shrugs off front cuts. Let it ram your shield and flip, or crack it with a bomb, then strike the belly.",
    drops: [["coin", 5, 3], ["coin", 1, 2], ["heart", 1, 2]], poof: "spark",
  },
  snapshell: {
    id: "snapshell", name: "Snapshell", card: "Turtle", ai: "charger", hp: 3, dmg: 3, sight: 11, speed: 6.5, r: 0.85, scale: 1, guard: true,
    tip: "Snapshell! Its shell is hard from the front. Raise your shield as it rushes, flip it, then cut the soft belly.",
    drops: [["coin", 1, 3], ["heart", 1, 2], ["seed", 5, 1]], poof: "dust",
  },
  boulderback: {
    id: "boulderback", name: "Boulderback", card: "Giant Turtle", ai: "brute", hp: 8, dmg: 5, sight: 12, speed: 1.8, r: 1.35, scale: 1.2, guard: true,
    tip: "Boulderback! Walk around and hit its soft legs, or place a bomb under it so it tips and shows its belly.",
    drops: [["coin", 20, 1], ["coin", 5, 3], ["heart", 1, 3]], poof: "dust",
  },
  coilcrusher: {
    id: "coilcrusher", name: "Coilcrusher", card: "Giant Snake", ai: "biter", hp: 5, dmg: 5, sight: 12, speed: 2.6, r: 1.0, scale: 1.15,
    tip: "Coilcrusher! When it rears up it will strike. Back off, then cut the head while it is stretched out.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["seed", 5, 1]], poof: "leaf",
  },
  broodweaver: {
    id: "broodweaver", name: "Broodweaver", card: "Giant Spider", ai: "hopper", hp: 4, dmg: 4, sight: 14, speed: 6.2, r: 1.05, scale: 1.15,
    tip: "Broodweaver! Shoot the glowing gem on its back, or cut it right after it lands from a pounce.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "dust",
  },
  hangspinner: {
    id: "hangspinner", name: "Hangspinner", card: "Skulltula", ai: "hopper", hp: 3, dmg: 3, sight: 13, speed: 5.8, r: 0.9, scale: 1, guard: true,
    tip: "Hangspinner! Its hard back shrugs off front cuts. Wait until it drops and turns, then hit the soft pale belly.",
    drops: [["coin", 1, 3], ["coin", 5, 1], ["heart", 1, 2]], poof: "spark",
  },
  // ---- batch 5 (scary from the start)
  maskedgob: {
    id: "maskedgob", name: "Masked Grubgob", card: "Mask Moblin", ai: "brute", hp: 5, dmg: 5, sight: 13, speed: 2.8, r: 0.8, scale: 1.05, guard: true,
    tip: "Masked Grubgob! Its war mask turns your sword. Dodge the spiked club, then cut while it's off balance, or from the side.",
    drops: [["coin", 5, 3], ["coin", 20, 1], ["heart", 1, 2]], poof: "dust",
  },
  stonesentry: {
    id: "stonesentry", name: "Stonesentry", card: "Armos", ai: "hopper", hp: 4, dmg: 5, sight: 5, speed: 4, r: 0.9, scale: 1, guard: true,
    tip: "Stonesentry! The statue wakes when you come close. Its front is solid stone: strike right after it thumps down, or hit the glowing gem on its back.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "dust",
  },
  lanternwisp: {
    id: "lanternwisp", name: "Lanternwisp", card: "Poe", ai: "flyer", hp: 2, dmg: 4, sight: 14, speed: 3.6, r: 0.6, scale: 1.05,
    tip: "Lanternwisp! It drifts in and swoops with its lantern. Shield the swoop, then cut it as it rises.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  buzzbee: {
    id: "buzzbee", name: "Buzzblade Bee", card: "Peahat", ai: "flyer", hp: 2, dmg: 3, sight: 13, speed: 5, r: 0.7, scale: 1.05,
    tip: "Buzzblade Bee! Its wings are a blur up high. Wait for its dive, then strike.",
    drops: [["coin", 1, 3], ["seed", 5, 1], ["heart", 1, 1]], poof: "spark",
  },
  gulpblob: {
    id: "gulpblob", name: "Gulpblob", card: "Like Like", ai: "brute", hp: 5, dmg: 4, sight: 8, speed: 1.2, r: 0.95, scale: 1.1,
    tip: "Gulpblob! Back off when its toothy maw opens wide, then cut it while it chews on nothing.",
    drops: [["coin", 5, 3], ["heart", 1, 3], ["coin", 20, 1]], poof: "leaf",
  },
  shambler: {
    id: "shambler", name: "Shambler", card: "Redead", ai: "brute", hp: 5, dmg: 5, sight: 9, speed: 1.4, r: 0.75, scale: 1, guard: true,
    tip: "Shambler! Slow, but its grab hurts. Circle behind it and cut, or strike after it lunges.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "ash",
  },
  // ---- batch 6
  reedarcher: {
    id: "reedarcher", name: "Reedscale Archer", card: "Lizalfos Archer", ai: "archer", hp: 3, dmg: 3, sight: 18, speed: 3.2, r: 0.7, scale: 1,
    tip: "Reedscale Archer! Raise your shield to catch its arrows, then close the gap and cut.",
    drops: [["arrow", 5, 3], ["coin", 5, 2], ["heart", 1, 2]], poof: "leaf",
  },
  bonesarcher: {
    id: "bonesarcher", name: "Rattlebones Archer", card: "Stalfos Archer", ai: "archer", hp: 3, dmg: 3, sight: 17, speed: 2.8, r: 0.7, scale: 1,
    tip: "Rattlebones Archer! Shield its bone arrows, then rush in while it nocks another.",
    drops: [["arrow", 5, 3], ["coin", 5, 2], ["heart", 1, 1]], poof: "dust",
  },
  gloomknight: {
    id: "gloomknight", name: "Gloomknight", card: "Darknut", ai: "brute", hp: 8, dmg: 6, sight: 13, speed: 2.0, r: 1.0, scale: 1.15, guard: true,
    tip: "Gloomknight! Its armour shrugs off front cuts. Chip the plates off, then slip behind it and strike.",
    drops: [["coin", 20, 2], ["heart", 1, 3], ["coin", 5, 2]], poof: "spark",
  },
  cragmaw: {
    id: "cragmaw", name: "Cragmaw", card: "Dodongo", ai: "biter", hp: 6, dmg: 5, sight: 12, speed: 2.4, r: 1.15, scale: 1.2, guard: true,
    tip: "Cragmaw! When it opens its jaws, feed it a bomb. The blast leaves it open — then cut.",
    drops: [["coin", 20, 1], ["coin", 5, 3], ["heart", 1, 3]], poof: "ash",
  },
  cragpup: {
    id: "cragpup", name: "Cragpup", card: "Dodongo Jr.", ai: "charger", hp: 2, dmg: 3, sight: 11, speed: 7.5, r: 0.65, scale: 0.85,
    tip: "Cragpup! A quick sword cut stops it, or toss a bomb and let it run into the blast.",
    drops: [["coin", 1, 3], ["heart", 1, 2], ["none", 0, 1]], poof: "ash",
  },
  gildedhang: {
    id: "gildedhang", name: "Gilded Hangspinner", card: "Gold Skulltula", ai: "hopper", hp: 3, dmg: 3, sight: 12, speed: 5.5, r: 0.85, scale: 1, guard: true,
    tip: "Gilded Hangspinner! Wait until it turns and shows its soft belly, then cut — it leaves a golden token.",
    drops: [["coin", 20, 4], ["coin", 5, 2], ["heart", 1, 1]], poof: "spark",
  },
  // ---- batch 7
  glimmerbub: {
    id: "glimmerbub", name: "Glimmerbub", card: "Bubble", ai: "flyer", hp: 2, dmg: 3, sight: 13, speed: 4.2, r: 0.6, scale: 1.05,
    tip: "Glimmerbub! Raise your shield to knock out its glow, then cut the dark skull.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  hexrobe: {
    id: "hexrobe", name: "Hexrobe", card: "Wizzrobe", ai: "archer", hp: 3, dmg: 4, sight: 16, speed: 2.6, r: 0.7, scale: 1.05,
    tip: "Hexrobe! It blinks away. Shield its spell, then cut it right after it reappears.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "spark",
  },
  duskmage: {
    id: "duskmage", name: "Duskmage", card: "Dark Wizard", ai: "archer", hp: 4, dmg: 5, sight: 15, speed: 2.2, r: 0.75, scale: 1.1,
    tip: "Duskmage! Reflect its dark orb with your shield, then rush in while it reels.",
    drops: [["coin", 20, 1], ["coin", 5, 2], ["heart", 1, 2]], poof: "frost",
  },
  wrapwalker: {
    id: "wrapwalker", name: "Wrapwalker", card: "Gibdo", ai: "brute", hp: 5, dmg: 4, sight: 10, speed: 1.6, r: 0.8, scale: 1, guard: true,
    tip: "Wrapwalker! Its wraps shrug off front cuts. A bomb burns them off — then strike.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "ash",
  },
  tombshuffler: {
    id: "tombshuffler", name: "Tomb Shuffler", card: "Mummy", ai: "brute", hp: 4, dmg: 4, sight: 9, speed: 1.3, r: 0.8, scale: 1.05,
    tip: "Tomb Shuffler! Slow and stiff. Circle behind it, or crack it with a bomb, then cut.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["none", 0, 1]], poof: "dust",
  },
  ironhulk: {
    id: "ironhulk", name: "Ironhulk", card: "Iron Knuckle", ai: "brute", hp: 10, dmg: 7, sight: 12, speed: 1.7, r: 1.15, scale: 1.25, guard: true,
    tip: "Ironhulk! Huge axe sweep — dodge or shield it. Chip the armour off, then hit after the swing or from behind.",
    drops: [["coin", 20, 2], ["heart", 1, 3], ["coin", 5, 2]], poof: "spark",
  },
  // ---- batch 8
  glowgulper: {
    id: "glowgulper", name: "Glowgulper", card: "Lantern Fish", ai: "flyer", hp: 2, dmg: 3, sight: 14, speed: 4.0, r: 0.7, scale: 1.1,
    tip: "Glowgulper! Cut the glowing lure on its head, or slash it as it swoops.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  snapfin: {
    id: "snapfin", name: "Snapfin", card: "Fish", ai: "flyer", hp: 1, dmg: 2, sight: 12, speed: 7, r: 0.55, scale: 0.95,
    tip: "Snapfin! It leaps from the water. Cut it mid-air or right as it lands.",
    drops: [["none", 0, 2], ["coin", 1, 3], ["heart", 1, 1]], poof: "frost",
  },
  sentinelnight: {
    id: "sentinelnight", name: "Sentinel Knight", card: "Armos Knight", ai: "hopper", hp: 5, dmg: 5, sight: 6, speed: 3.5, r: 1.0, scale: 1.1, guard: true,
    tip: "Sentinel Knight! Shoot the glowing gem in its eye, or strike right after it thumps down.",
    drops: [["coin", 5, 3], ["arrow", 5, 2], ["heart", 1, 2]], poof: "dust",
  },
  maskedcolossus: {
    id: "maskedcolossus", name: "Masked Colossus", card: "Giant Masked Man", ai: "brute", hp: 8, dmg: 6, sight: 12, speed: 1.8, r: 1.2, scale: 1.3, guard: true,
    tip: "Masked Colossus! Knock the mask off with a bomb or arrow, then cut while it reels.",
    drops: [["coin", 20, 2], ["heart", 1, 3], ["coin", 5, 2]], poof: "dust",
  },
  gullbrig: {
    id: "gullbrig", name: "Gullbrig", card: "Pirate", ai: "brute", hp: 4, dmg: 4, sight: 13, speed: 2.9, r: 0.75, scale: 1,
    tip: "Gullbrig! Watch the cutlass wind-up. Shield the swing, then strike while it wobbles.",
    drops: [["coin", 5, 3], ["coin", 20, 1], ["heart", 1, 2]], poof: "dust",
  },
  fusemouse: {
    id: "fusemouse", name: "Fuse Mouse", card: "Bombchu", ai: "charger", hp: 1, dmg: 5, sight: 14, speed: 9.5, r: 0.5, scale: 0.9,
    tip: "Fuse Mouse! It charges with a lit fuse. Side-step and let it hit a wall, or cut it before it reaches you.",
    drops: [["none", 0, 2], ["coin", 1, 2], ["heart", 1, 1]], poof: "ash",
  },


  // ---- batch 9
  blastbloom: {
    id: "blastbloom", name: "Blastbloom", card: "Bomb Flower", ai: "biter", hp: 1, dmg: 1, sight: 5.0, speed: 0, r: 0.7, scale: 1,
    tip: "Blastbloom! Pick the bomb fruit and throw it — a plant, not a foe.",
    drops: [["none", 0, 2], ["coin", 1, 2], ["heart", 1, 1]], poof: "ash",
  },
  bomblet: {
    id: "bomblet", name: "Bomblet", card: "Mini Bomb", ai: "charger", hp: 1, dmg: 4, sight: 12, speed: 8.5, r: 0.45, scale: 0.85,
    tip: "Bomblet! Kick it away or cut it before the fuse burns down.",
    drops: [["none", 0, 2], ["coin", 1, 2], ["heart", 1, 1]], poof: "ash",
  },
  blazejelly: {
    id: "blazejelly", name: "Blaze Jelly", card: "Flame Chuchu", ai: "hopper", hp: 2, dmg: 4, sight: 12, speed: 5.5, r: 0.7, scale: 1, guard: true,
    tip: "Blaze Jelly! Wait for the flame to go out, then cut it.",
    drops: [["coin", 1, 2], ["coin", 5, 1], ["heart", 1, 2]], poof: "ash",
  },
  frostjelly: {
    id: "frostjelly", name: "Frost Jelly", card: "Ice Chuchu", ai: "hopper", hp: 2, dmg: 3, sight: 12, speed: 5.0, r: 0.7, scale: 1, guard: true,
    tip: "Frost Jelly! Melt it with fire, then cut.",
    drops: [["coin", 1, 2], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  tidemage: {
    id: "tidemage", name: "Tidemage", card: "Water Wizzrobe", ai: "flyer", hp: 3, dmg: 4, sight: 14, speed: 3.6, r: 0.7, scale: 1,
    tip: "Tidemage! Reflect its water orb with your shield, then strike.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["arrow", 5, 1]], poof: "frost",
  },
  stonemage: {
    id: "stonemage", name: "Stonemage", card: "Earth Wizzrobe", ai: "flyer", hp: 3, dmg: 4, sight: 14, speed: 3.2, r: 0.75, scale: 1.05,
    tip: "Stonemage! Hit it while it raises rocks — that is when its guard is down.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["coin", 1, 2]], poof: "dust",
  },



  // ---- batch 10
  whirlgust: {
    id: "whirlgust", name: "Whirlgust", card: "Tornado", ai: "flyer", hp: 3, dmg: 4, sight: 14, speed: 5.5, r: 0.9, scale: 1.15,
    tip: "Whirlgust! The funnel shrugs off cuts — wait until it thins after a swoop, or yank it with the hookshot.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  bubbleclutch: {
    id: "bubbleclutch", name: "Bubble Clutch", card: "Bubbles", ai: "flyer", hp: 3, dmg: 2, sight: 12, speed: 3.2, r: 0.7, scale: 1,
    tip: "Bubble Clutch! Pop each bubble — shield or cut them one by one.",
    drops: [["coin", 1, 3], ["heart", 1, 2], ["none", 0, 1]], poof: "frost",
  },
  finfolk: {
    id: "finfolk", name: "Finfolk Raider", card: "Zora", ai: "brute", hp: 3, dmg: 3, sight: 13, speed: 3.2, r: 0.7, scale: 1,
    tip: "Finfolk Raider! Hit it when it surfaces from the water.",
    drops: [["coin", 5, 2], ["heart", 1, 2], ["coin", 1, 2]], poof: "frost",
  },
  finfolkspear: {
    id: "finfolkspear", name: "Finfolk Spearman", card: "Zora Warrior", ai: "brute", hp: 4, dmg: 4, sight: 13, speed: 2.8, r: 0.75, scale: 1.05,
    tip: "Finfolk Spearman! Shield its spear thrust, then cut while it recovers.",
    drops: [["coin", 5, 3], ["heart", 1, 2], ["arrow", 5, 1]], poof: "frost",
  },
  mossgolem: {
    id: "mossgolem", name: "Mossgolem", card: "Plant Golem (moss)", ai: "brute", hp: 6, dmg: 5, sight: 12, speed: 1.6, r: 1.1, scale: 1.15,
    tip: "Mossgolem! Burn it with fire, or cut the glowing core in its chest.",
    drops: [["coin", 5, 2], ["heart", 1, 3], ["seed", 5, 2]], poof: "leaf",
  },
  thornhulk: {
    id: "thornhulk", name: "Thornhulk", card: "Plant Golem (stone-leaf)", ai: "brute", hp: 7, dmg: 5, sight: 12, speed: 1.4, r: 1.15, scale: 1.2,
    tip: "Thornhulk! Strike the glowing core — its stone-leaf shell shrugs off glancing cuts.",
    drops: [["coin", 5, 2], ["heart", 1, 3], ["coin", 20, 1]], poof: "leaf",
  },



  // ---- batch 11
  rubblehulk: {
    id: "rubblehulk", name: "Rubblehulk", card: "Rock Golem", ai: "brute", hp: 6, dmg: 5, sight: 12, speed: 1.5, r: 1.15, scale: 1.2, guard: true,
    tip: "Rubblehulk! Bombs crack its boulder shell, then cut the soft core.",
    drops: [["coin", 5, 2], ["heart", 1, 3], ["coin", 20, 1]], poof: "dust",
  },
  cairntitan: {
    id: "cairntitan", name: "Cairn Titan", card: "Stone Talus", ai: "brute", hp: 8, dmg: 6, sight: 14, speed: 1.3, r: 1.3, scale: 1.35, guard: true,
    tip: "Cairn Titan! Climb or bomb the glowing ore on its back, then strike.",
    drops: [["coin", 20, 2], ["heart", 1, 3], ["coin", 5, 2]], poof: "dust",
  },
  magmahulk: {
    id: "magmahulk", name: "Magmahulk", card: "Volcanic Golem", ai: "brute", hp: 7, dmg: 6, sight: 13, speed: 1.5, r: 1.2, scale: 1.25, guard: true,
    tip: "Magmahulk! Cool it with ice or water, then crack it with bombs.",
    drops: [["coin", 5, 2], ["heart", 1, 3], ["coin", 20, 1]], poof: "ash",
  },


};

export type Spawn = { id: string; sp: SpeciesId; x: number; z: number; region: string };

/**
 * Where they live, in the reachable meadow overworld (inside the border ridge, centre (0,-8), 248 x 188 m).
 * Kept off the village (0,-108, r 64), the castle keep (0, 96) and the main road so Oakstead stays peaceful.
 */
export const SPAWNS: Spawn[] = [
  // Green Vale meadows, south-east and south-west of town: boars in open grass, goblin camp, biting plants at a copse.
  { id: "tusk-0", sp: "tuskrump", x: 112, z: -150, region: "Green Vale" },
  { id: "tusk-1", sp: "tuskrump", x: -128, z: -96, region: "Green Vale" },
  { id: "tusk-2", sp: "tuskrump", x: 150, z: 30, region: "Oakstead Field" },
  { id: "gob-0", sp: "grubgob", x: -150, z: 40, region: "Abandoned camp" },
  { id: "gob-1", sp: "grubgob", x: -142, z: 50, region: "Abandoned camp" },
  { id: "gob-2", sp: "grubgob", x: 170, z: -60, region: "East meadow" },
  { id: "snap-0", sp: "snapvine", x: -58, z: -166, region: "Pond copse" },
  { id: "snap-1", sp: "snapvine", x: -63, z: -172, region: "Pond copse" },
  { id: "snap-2", sp: "snapvine", x: -66, z: -160, region: "Pond copse" },
  { id: "snap-3", sp: "snapvine", x: -200, z: -20, region: "West woods edge" },
  // Bats: the dark west woods edge and the north cliffs (blue = cold north, red = by the hot springs / east crags).
  { id: "bat-0", sp: "flitwing", x: -190, z: -40, region: "West woods edge" },
  { id: "bat-1", sp: "flitwing", x: -186, z: -30, region: "West woods edge" },
  { id: "bat-2", sp: "frostwing", x: -40, z: 150, region: "North cliffs" },
  { id: "bat-3", sp: "frostwing", x: -30, z: 156, region: "North cliffs" },
  { id: "bat-4", sp: "cinderwing", x: 196, z: 90, region: "East crags" },
  { id: "bat-5", sp: "cinderwing", x: 204, z: 82, region: "East crags" },
  // Hopplegs on the rocky rises: blue on the north-west rise, red on the east crags.
  { id: "hop-0", sp: "hopplegs", x: -112, z: 104, region: "Rocky rise" },
  { id: "hop-1", sp: "hopplegs", x: -96, z: 112, region: "Rocky rise" },
  { id: "hop-2", sp: "emberhop", x: 184, z: 104, region: "East crags" },
  // batch 2. Stingtails + Grit Ants on the dry east flats by the Stone Road pass, Shellbugs and Webskitters
  // along the west woods, Hisslets in the long Green Vale grass, Rookbeaks over the farm fields north of town.
  { id: "sting-0", sp: "stingtail", x: 204, z: -28, region: "Stone Road flats" },
  { id: "sting-1", sp: "stingtail", x: 196, z: 12, region: "Stone Road flats" },
  { id: "ant-0", sp: "gritant", x: 182, z: 44, region: "Anthill flats" },
  { id: "ant-1", sp: "gritant", x: 186, z: 50, region: "Anthill flats" },
  { id: "ant-2", sp: "gritant", x: 178, z: 52, region: "Anthill flats" },
  { id: "beetle-0", sp: "shellbug", x: -204, z: -72, region: "West woods edge" },
  { id: "beetle-1", sp: "shellbug", x: -176, z: 8, region: "West woods edge" },
  { id: "spider-0", sp: "webskitter", x: -214, z: -46, region: "West woods" },
  { id: "spider-1", sp: "webskitter", x: -198, z: 0, region: "West woods" },
  { id: "snake-0", sp: "hisslet", x: -194, z: -14, region: "West woods grass" },
  { id: "snake-1", sp: "hisslet", x: -104, z: -140, region: "Green Vale grass" },
  { id: "crow-0", sp: "rookbeak", x: 78, z: -36, region: "Farm fields" },
  { id: "crow-1", sp: "rookbeak", x: -80, z: -30, region: "Farm fields" },
  // batch 3 (spots checked with screenshots/_r177spawns.mjs: dry land, no solids)
  { id: "hog-0", sp: "hogbrute", x: 150, z: -92, region: "East meadow camp" },
  { id: "hog-1", sp: "hogbrute", x: 158, z: -86, region: "East meadow camp" },
  { id: "bones-0", sp: "rattlebones", x: -150, z: 110, region: "Rocky rise ruins" },
  { id: "bones-1", sp: "rattlebones", x: -140, z: 118, region: "Rocky rise ruins" },
  { id: "wasp-0", sp: "needlewasp", x: 120, z: -100, region: "Flower meadow" },
  { id: "wasp-1", sp: "needlewasp", x: 126, z: -108, region: "Flower meadow" },
  { id: "rope-0", sp: "ropesnap", x: 60, z: -150, region: "Green Vale grass" },
  { id: "rope-1", sp: "ropesnap", x: -60, z: -140, region: "Green Vale grass" },
  { id: "raptor-0", sp: "dashclaw", x: -60, z: 120, region: "North foothills" },
  { id: "raptor-1", sp: "dashclaw", x: -50, z: 128, region: "North foothills" },
  { id: "bramble-0", sp: "brambleback", x: -210, z: 30, region: "West woods" },
  { id: "bramble-1", sp: "brambleback", x: -170, z: -110, region: "West woods" },

  // batch 4 (spots checked with screenshots/_r177spawns.mjs: dry land, no solids)
  { id: "iron-0", sp: "ironback", x: 210, z: -40, region: "Stone Road flats" },
  { id: "iron-1", sp: "ironback", x: 216, z: -28, region: "Stone Road flats" },
  { id: "snapsh-0", sp: "snapshell", x: -50, z: -168, region: "Pond bank" },
  { id: "snapsh-1", sp: "snapshell", x: 20, z: -170, region: "Pond bank" },
  { id: "bould-0", sp: "boulderback", x: 80, z: -150, region: "South meadow" },
  { id: "coil-0", sp: "coilcrusher", x: -168, z: -88, region: "West thicket" },
  { id: "coil-1", sp: "coilcrusher", x: -156, z: -70, region: "West thicket" },
  { id: "brood-0", sp: "broodweaver", x: -218, z: -18, region: "West woods hollow" },
  { id: "brood-1", sp: "broodweaver", x: -206, z: 42, region: "West woods hollow" },
  { id: "hang-0", sp: "hangspinner", x: -192, z: 18, region: "West woods" },
  { id: "hang-1", sp: "hangspinner", x: -174, z: -48, region: "West woods" },
  // batch 5 (spots checked with screenshots/_r177spawns.mjs)
  { id: "mgob-0", sp: "maskedgob", x: -158, z: 30, region: "Abandoned camp" },
  { id: "mgob-1", sp: "maskedgob", x: -144, z: 28, region: "Abandoned camp" },
  { id: "sentry-0", sp: "stonesentry", x: 100, z: 40, region: "Old road statues" },
  { id: "sentry-1", sp: "stonesentry", x: 112, z: 40, region: "Old road statues" },
  { id: "wisp-0", sp: "lanternwisp", x: -110, z: 150, region: "Haunted rise" },
  { id: "wisp-1", sp: "lanternwisp", x: -120, z: 140, region: "Haunted rise" },
  { id: "bee-0", sp: "buzzbee", x: 110, z: -80, region: "Flower meadow" },
  { id: "bee-1", sp: "buzzbee", x: 100, z: -74, region: "Flower meadow" },
  { id: "gulp-0", sp: "gulpblob", x: -40, z: -150, region: "Pond hollow" },
  { id: "sham-0", sp: "shambler", x: -100, z: 140, region: "Haunted rise" },
  { id: "sham-1", sp: "shambler", x: -90, z: 150, region: "Haunted rise" },
  // batch 6 (meadow stand-ins for Silverrun / ruins / castle / Fire mountain / hidden walls)
  { id: "rarch-0", sp: "reedarcher", x: -20, z: -150, region: "Silverrun banks" },
  { id: "rarch-1", sp: "reedarcher", x: 40, z: -165, region: "Silverrun banks" },
  { id: "barch-0", sp: "bonesarcher", x: -160, z: 100, region: "Rocky rise ruins" },
  { id: "barch-1", sp: "bonesarcher", x: -130, z: 125, region: "Rocky rise ruins" },
  { id: "gloom-0", sp: "gloomknight", x: 160, z: 50, region: "East keep path" },
  { id: "gloom-1", sp: "gloomknight", x: 170, z: 60, region: "East keep path" },
  { id: "crag-0", sp: "cragmaw", x: 190, z: 110, region: "East crags" },
  { id: "pup-0", sp: "cragpup", x: 200, z: 100, region: "East crags" },
  { id: "pup-1", sp: "cragpup", x: 185, z: 118, region: "East crags" },
  { id: "gild-0", sp: "gildedhang", x: -200, z: 55, region: "West woods hollow" },
  { id: "gild-1", sp: "gildedhang", x: -185, z: -55, region: "West woods" },
  // batch 7
  { id: "bub-0", sp: "glimmerbub", x: -100, z: 130, region: "Haunted rise" },
  { id: "bub-1", sp: "glimmerbub", x: -80, z: 145, region: "Haunted rise" },
  { id: "hex-0", sp: "hexrobe", x: 130, z: -40, region: "Oddwick ruins" },
  { id: "hex-1", sp: "hexrobe", x: 140, z: -50, region: "Oddwick ruins" },
  { id: "dusk-0", sp: "duskmage", x: 175, z: 40, region: "East keep path" },
  { id: "wrap-0", sp: "wrapwalker", x: 210, z: 20, region: "Stone Road flats" },
  { id: "wrap-1", sp: "wrapwalker", x: 205, z: 30, region: "Stone Road flats" },
  { id: "tomb-0", sp: "tombshuffler", x: 195, z: 5, region: "Stone Road flats" },
  { id: "iron-h-0", sp: "ironhulk", x: 155, z: -70, region: "East meadow camp" },
  // batch 8
  { id: "glow-0", sp: "glowgulper", x: -45, z: -155, region: "Pond bank" },
  { id: "snapf-0", sp: "snapfin", x: 15, z: -165, region: "Pond bank" },
  { id: "snapf-1", sp: "snapfin", x: -55, z: -160, region: "Pond bank" },
  { id: "sent-0", sp: "sentinelnight", x: 90, z: 50, region: "Old road statues" },
  { id: "colo-0", sp: "maskedcolossus", x: -145, z: 95, region: "Rocky rise ruins" },
  { id: "gull-0", sp: "gullbrig", x: 165, z: -55, region: "East meadow" },
  { id: "gull-1", sp: "gullbrig", x: 175, z: -45, region: "East meadow" },
  { id: "fuse-0", sp: "fusemouse", x: 215, z: -15, region: "Stone Road flats" },
  { id: "fuse-1", sp: "fusemouse", x: 208, z: 0, region: "Stone Road flats" },
  // batch 9
  { id: "blast-0", sp: "blastbloom", x: 188, z: 95, region: "East crags" },
  { id: "blast-1", sp: "blastbloom", x: 200, z: 88, region: "East crags" },
  { id: "blet-0", sp: "bomblet", x: 220, z: -8, region: "Stone Road flats" },
  { id: "blet-1", sp: "bomblet", x: 212, z: 8, region: "Stone Road flats" },
  { id: "blaze-0", sp: "blazejelly", x: 160, z: -80, region: "East meadow" },
  { id: "blaze-1", sp: "blazejelly", x: 170, z: -90, region: "East meadow" },
  { id: "frost-0", sp: "frostjelly", x: -50, z: 130, region: "Rocky rise" },
  { id: "frost-1", sp: "frostjelly", x: -40, z: 138, region: "Rocky rise" },
  { id: "tide-0", sp: "tidemage", x: 125, z: -35, region: "Oddwick ruins" },
  { id: "tide-1", sp: "tidemage", x: 135, z: -55, region: "Oddwick ruins" },
  { id: "stone-0", sp: "stonemage", x: 95, z: 30, region: "Old road" },
  { id: "stone-1", sp: "stonemage", x: 110, z: 25, region: "Old road" },

  // batch 10
  { id: "whirl-0", sp: "whirlgust", x: 70, z: -120, region: "Windy hills" },
  { id: "whirl-1", sp: "whirlgust", x: -70, z: -100, region: "Windy hills" },
  { id: "clutch-0", sp: "bubbleclutch", x: -90, z: -155, region: "Marsh edge" },
  { id: "clutch-1", sp: "bubbleclutch", x: -75, z: -162, region: "Marsh edge" },
  { id: "fin-0", sp: "finfolk", x: -40, z: -158, region: "Pond bank" },
  { id: "fin-1", sp: "finfolk", x: 25, z: -162, region: "Pond bank" },
  { id: "fins-0", sp: "finfolkspear", x: 5, z: -155, region: "Pond bank" },
  { id: "moss-0", sp: "mossgolem", x: -200, z: 20, region: "West woods" },
  { id: "moss-1", sp: "mossgolem", x: -180, z: -90, region: "West woods" },
  { id: "thorn-0", sp: "thornhulk", x: -210, z: -40, region: "West woods deep" },

  // batch 11
  { id: "rub-0", sp: "rubblehulk", x: 205, z: -35, region: "Stone Road flats" },
  { id: "cairn-0", sp: "cairntitan", x: -100, z: 115, region: "Rocky rise summit" },
  { id: "magma-0", sp: "magmahulk", x: 195, z: 120, region: "East crags" },

];



