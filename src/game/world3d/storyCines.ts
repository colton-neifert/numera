/**
 * Run 420 CUTSCENES (Payton 12/7: "TONS of LONG cutscenes"): the story cutscene library and its pure rules.
 * No imports, so node tests read it directly. StoryCine.tsx plays these in the engine (camera moves, hero acting,
 * letterbox, a wood-and-gold dialogue box) and StoryOverlay.tsx draws the words.
 *
 * Every cutscene plays ONCE: its flag `sc_<id>` is set in the save's quests the moment it starts, so quitting halfway
 * never replays it and old saves keep working (missing flag = not seen). Every one is skippable (Skip, or tap through
 * the lines). Old saves that are already past a beat are quietly marked seen on their first load (see `storyMigrate`),
 * so nobody gets ten cutscenes in a row for things they did last week.
 *
 * Camera keys are around a focus point. For the hero: a = 0 is in FRONT of his face, a = PI is behind him
 * (his facing is (-sin yaw, -cos yaw)). r = distance, h = height over his feet, ly = look height.
 */

export type CamKey = { a: number; r: number; h: number; ly?: number };
/** hero: around the hero. npc: two-shot of hero and the villager. castle/tower: over his shoulder toward it. sky: up. */
export type Focus = "hero" | "npc" | "castle" | "tower" | "sky";
export type Act = "cheer" | "look" | "kick" | "tug" | "lookabout" | "sneeze" | "face" | "turnaway";
export type Fx = "glow" | "spark" | "dark" | "beam" | "fire" | "leaf" | "light" | "wind";
export type Shot = {
  dur: number;
  focus?: Focus;
  from: CamKey;
  to?: CamKey;
  who?: string;
  say?: string;
  act?: Act;
  fx?: Fx;
  title?: { kicker: string; name: string };
  /** 0..1 black fade at this shot (fades in/out across it). */
  fade?: "in" | "out";
  /** Run 420 polish: hold his right hand up in front of him, glowing (First Spark, new powers). */
  hand?: boolean;
  /** NUM-57: the hero's face (and arm gesture) for this shot; see heroExpr.ts. act "cheer" shows "happy" by default. */
  expr?: import("./heroExpr").HeroExprName;
  gesture?: import("./heroExpr").HeroGesture;
  /** NUM-56: show this drawn storybook plate over the screen (storybookCine.ts); the next non-book shot dissolves back to 3D. */
  book?: import("./storybookCine").PlateId;
  /** NUM-56: earthquake strength 0..1 (camera shake). The first quake shot drops rocks, rumbles and plays the quake SFX. */
  quake?: number;
  /** NUM-56: the villager's mood in this shot (scared / surprised body, laugh...). */
  npcMood?: "scared" | "surprised" | "laugh" | "worried" | "happy";
};
export type StoryKind = "intro" | "spark" | "power" | "region" | "spire" | "meet" | "castle" | "ending";
export type StoryState = {
  world: string;
  surface: boolean;
  house: boolean;
  cleared: readonly string[];
  quests: Record<string, number>;
  met: readonly string[];
  /** Metres from the hero to the Field castle (surface only; Infinity elsewhere). */
  castleD: number;
  /** NUM-117: how many of the Three Ancient Jewels the hero holds (0..3). */
  jewels?: number;
};
export type StoryCine = {
  id: string;
  kind: StoryKind;
  title: string;
  /** The villager in the two-shot (meet cutscenes). */
  npc?: string;
  /** Plays only when this is true and the hero is free. Meet cutscenes have no `when`; beginTalk starts them. */
  when?: (s: StoryState) => boolean;
  /** Extra flags to set when it starts (so a sibling cutscene does not repeat the same beat). */
  alsoSeen?: (s: StoryState) => string[];
  /** Early beats are the only ones used for screenshots / pictures to Payton (no late-story spoilers). */
  early?: boolean;
  /**
   * NUM-87 OPENING: play this cutscene with the hero standing at a real scenic spot (Field surface only). He is put back
   * exactly where he was when it ends or is skipped.
   */
  stage?: { x: number; z: number; yaw: number };
  shots: Shot[];
};

export const STORY_PREFIX = "sc_";
/** Set by the Malverak boss fight (NUM-38) when he is beaten. */
export const MALVERAK_BEATEN = "malverakBeaten";
export const STORY_INIT = "scInit";
/** NUM-150: saved once the Golden Harp Song is played after King Malverak falls (same key as harpSong.ts). */
export const QUEST_HARP_ENDING = "harpEndingSong";
export const storyKey = (id: string) => `${STORY_PREFIX}${id}`;
/** Seconds before Skip shows (a stray tap from the last button should not skip it). */
export const STORY_SKIP_AFTER = 0.4;
/** The hero has to be free this long (game seconds) before a cutscene starts, so it never cuts into a landing or a load. */
export const STORY_SETTLE_S = 1.2;
/** Letters per second for the typewriter. */
export const STORY_TYPE_CPS = 38;

export const PLAN_TEMPLES = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"] as const;
export const SKILL_IDS = ["fire", "grow", "light", "dash", "spark"] as const;

const PI = Math.PI;
/** Slow orbit around the hero from angle a0 to a1. */
const orb = (a0: number, a1: number, r: number, h: number, ly = 1.2, r1 = r, h1 = h): Pick<Shot, "from" | "to"> => ({
  from: { a: a0, r, h, ly },
  to: { a: a1, r: r1, h: h1, ly },
});
/** Push in (dolly) toward the hero. */
const push = (a: number, r0: number, r1: number, h0: number, h1: number, ly = 1.3): Pick<Shot, "from" | "to"> => ({
  from: { a, r: r0, h: h0, ly },
  to: { a, r: r1, h: h1, ly },
});
const HERO = "{name}";
const LIGHT = "The Light";
const templesDone = (s: StoryState) => PLAN_TEMPLES.filter((t) => s.cleared.includes(t)).length;

// ------------------------------------------------------------------------------------------------ early story
/**
 * NUM-87 OPENING (Kal t1457u-t1459u): the ONE opening story. The old brick-wall "Three Jewels" title text and the 2D
 * stick-figure storybook are gone from a new game; this live 3D cutscene tells the whole start (the Elderlight, the
 * king, the shadow dragon, Pip's note) while the hero stands at a real, sunny spot in Numeria: the grassy hilltop
 * south of Oakstead (INTRO_STAGE), looking north over the valley to the village. When it ends he is back where his
 * game starts.
 */
export const INTRO_STAGE = { x: -12, z: -20, yaw: 0 } as const;
const INTRO: StoryCine = {
  id: "intro",
  kind: "intro",
  title: "A Morning in Numeria",
  early: true,
  stage: INTRO_STAGE,
  when: (s) => s.surface && !s.house && s.world === "meadow" && templesDone(s) === 0 && !(s.quests.magic >= 1),
  shots: [
    { dur: 5.6, ...orb(PI * 0.82, PI * 1.12, 16, 8.5, 1.6, 12, 6.5), fade: "in", title: { kicker: "The Legend of", name: "Numeria" }, say: "Long ago, the First Ones sealed a glowing tome beneath the great castle of Numeria: the Book of True Names." },
    { dur: 5.2, ...orb(PI * 1.12, PI * 1.32, 7, 2.6, 1.4, 6, 2.2), say: "Inside its golden pages rests the true name of every villager and creature in the vale—and three ancient jewels locked the castle floor trap door above it." },
    { dur: 5.4, focus: "castle", from: { a: 0, r: 4.5, h: 2.4, ly: 14 }, to: { a: 0.25, r: 5.5, h: 2.8, ly: 16 }, act: "look", say: "Now a greedy king named Malverak rules the castle. He wants to open that trap door, seize the Book, and rewrite everyone's true names into his shadow army." },
    { dur: 5.0, focus: "castle", from: { a: 0.25, r: 5.5, h: 2.8, ly: 16 }, to: { a: 0.1, r: 3.6, h: 2.0, ly: 15 }, fx: "dark", say: "He has been hunting the Three Jewels—Forest, Fire, and Water—hidden deep inside Numeria's ancient dungeons." },
    { dur: 5.0, focus: "tower", from: { a: 0, r: 4.6, h: 2.3, ly: 9 }, to: { a: 0.22, r: 5.6, h: 2.7, ly: 11 }, act: "look", fx: "wind", say: "The Three Jewels are the only key to that trap door. Whoever holds all three can open the way down to the Book." },
    { dur: 4.6, ...push(PI * 0.2, 6.5, 3.4, 2.2, 1.7, 1.3), act: "lookabout", say: "This morning, the old oak in Oakstead has only one green leaf left, and it is pointing at you..." },
    { dur: 4.6, ...orb(-PI * 0.18, PI * 0.08, 3.2, 1.7, 1.35), say: "The jewels are hidden in the temples. Whoever finds them first decides what happens to every name in the Book." },
    { dur: 4.2, ...orb(PI * 0.08, PI * 0.2, 4.2, 1.8, 1.35), act: "kick", who: HERO, say: "Then it's up to me! I'll find the three jewels before Malverak does!" },
    { dur: 5.0, ...orb(PI * 0.85, PI * 1.15, 6, 2.6, 1.3, 12, 6), act: "tug", fade: "out", say: "Nobody guessed the hero who would guard the Book of True Names would be an ordinary kid from Oakstead. Your adventure starts now!" },
  ],
};

const FIRST_SPARK: StoryCine = {
  id: "firstSpark",
  kind: "spark",
  title: "The First Spark",
  early: true,
  when: (s) => (s.quests.magic ?? 0) >= 1 && !s.house,
  shots: [
    { dur: 4.6, ...orb(PI * 0.8, PI * 0.55, 7, 3.4, 1.2, 5.5, 2.6), fade: "in", fx: "glow", say: "Deep under the old stones, something has been waiting a very, very long time." },
    { dur: 4.8, ...push(PI * 0.15, 4.4, 2.4, 1.4, 1.2, 1.1), fx: "spark", act: "look", say: "A tiny crystal, gold and blue, wakes up. It is the First Spark, the last piece of the very first Elderlight." },
    { dur: 4.6, ...orb(-PI * 0.25, PI * 0.25, 2.6, 1.5, 1.25), fx: "spark", who: LIGHT, say: "...The light has found someone new..." },
    { dur: 4.4, ...push(PI * 0.05, 2.2, 1.6, 1.4, 1.35, 1.25), fx: "glow", act: "cheer", hand: true, who: HERO, say: "Whoa! My hand is GLOWING! There's a little shape on it, like a star!" },
    { dur: 5.0, ...orb(PI * 0.3, PI * 0.75, 3.8, 2.0, 1.3), fx: "glow", who: LIGHT, say: "Be kind. Be brave. Tell the truth. Use me to help, and I will grow stronger with you." },
    { dur: 4.8, focus: "castle", from: { a: 0, r: 5, h: 2.6, ly: 15 }, to: { a: -0.2, r: 3.4, h: 2.0, ly: 16 }, fx: "dark", act: "look", say: "Far away, in a cold tall castle, a greedy king looks up from his throne. He felt it too." },
    { dur: 4.4, ...orb(PI * 0.9, PI * 1.25, 4.5, 2.2, 1.2, 6, 3.2), act: "face", fx: "glow", say: "Your magic meter is ready. Fill it, then let the Spark do the rest!" },
  ],
};

// ------------------------------------------------------------------------------------------------ powers
const POWER_LINES: Record<(typeof SKILL_IDS)[number], { name: string; fx: Fx; lines: [string, string, string, string] }> = {
  fire: {
    name: "Fire Ring",
    fx: "fire",
    lines: [
      "The First Spark flickers warm and orange, like a campfire on a cold night.",
      "Ooh, it's hot! But it doesn't burn me at all!",
      "A ring of friendly fire jumps out around you. Brambles, ice and grumpy monsters had better watch out.",
      "Fill the magic meter, then use the Fire Ring when things crowd too close.",
    ],
  },
  grow: {
    name: "Grow",
    fx: "leaf",
    lines: [
      "The Spark turns green, and you can hear it: seeds waking up under the ground.",
      "Wait... are the vines... saying hi to me?",
      "The First Ones grew whole bridges out of vines. Now the Spark can help you do it too.",
      "Use Grow on big walls and thickets. Vines will race up, and you can climb right over.",
    ],
  },
  light: {
    name: "Light",
    fx: "light",
    lines: [
      "Shadows lean away. The Spark glows pure white, bright as the morning.",
      "Okay, dark woods. You're not so spooky now!",
      "Some walls are only made of shadow. The Light can melt them away like frost in the sun.",
      "Use Light at dark veils and spooky places. What was hidden will show.",
    ],
  },
  dash: {
    name: "Dash",
    fx: "wind",
    lines: [
      "Wind spins around your boots. The Spark wants to RUN.",
      "Zoom! I feel like I could jump a whole river!",
      "The First Ones raced across gaps on the wind. Now you can too, if you are brave.",
      "Use Dash to zip across big gaps and ravines. Look first, then go!",
    ],
  },
  spark: {
    name: "Spark Jump",
    fx: "spark",
    lines: [
      "Blue lightning crackles up your arms, tickly and bright.",
      "Ha! It feels like my shoes are full of springs!",
      "A burst of Spark power throws you high, much higher than any normal jump.",
      "Use Spark Jump at tall shelves and ledges. Up you go!",
    ],
  },
};
const powerCine = (id: (typeof SKILL_IDS)[number]): StoryCine => {
  const p = POWER_LINES[id];
  return {
    id: `pow_${id}`,
    kind: "power",
    title: p.name,
    early: id === "fire",
    when: (s) => (s.quests[`skill_${id}`] ?? 0) >= 1 && !s.house,
    shots: [
      { dur: 4.4, ...orb(PI * 0.7, PI * 0.35, 6.2, 3.0, 1.2, 4.6, 2.2), fx: p.fx, fade: "in", say: p.lines[0] },
      { dur: 4.0, ...push(PI * 0.1, 3.2, 2.0, 1.5, 1.35, 1.25), fx: p.fx, act: "look", who: HERO, say: p.lines[1] },
      { dur: 4.4, ...orb(-PI * 0.35, PI * 0.35, 4.4, 2.2, 1.15), fx: p.fx, act: "cheer", hand: true, title: { kicker: "New Spark power", name: p.name }, say: p.lines[2] },
      { dur: 4.4, ...orb(PI * 0.9, PI * 1.2, 5.2, 2.6, 1.2, 6.5, 3.4), fx: p.fx, act: "face", say: p.lines[3] },
    ],
  };
};

// ------------------------------------------------------------------------------------------------ regions (temples)
type RegionText = { region: string; place: string; boss: string; lines: [string, string, string, string, string] };
export const REGION_TEXT: Record<(typeof PLAN_TEMPLES)[number], RegionText> = {
  grove: {
    region: "The Ancient Forest",
    place: "Green Forest",
    boss: "Giant Mossy Beetle",
    lines: [
      "The trees here are older than the castle, older than Oakstead, older than anybody's great-great-grandma.",
      "It's so quiet. Even the birds are whispering.",
      "The First Ones built a temple inside these roots. The Elderlight here is weak and tired.",
      "Something big and mossy crunches around in the dark. Its shell is as hard as a rock.",
      "Find the tool hidden in this temple. You will need it later!",
    ],
  },
  cavern: {
    region: "Sun Meadow, Deep Below",
    place: "Sun Hollow",
    boss: "Fire Lion",
    lines: [
      "Under the sunny meadows is a hollow full of old gold light.",
      "It's warm down here. Like standing in a sunbeam.",
      "Mirrors made by the First Ones still catch the light and pass it along, room to room.",
      "But a roar echoes up the halls. Something with a fiery mane does not like visitors.",
      "Bring a lantern, aim the light, and keep your shield up!",
    ],
  },
  lake: {
    region: "The Sunken Reach",
    place: "Blue Lake",
    boss: "Giant Crab",
    lines: [
      "Blue light ripples across the walls. You are standing under the lake now.",
      "I can hear the water going blub... blub... above my head!",
      "The First Ones loved the water. Some of their city sank long ago, and the fish moved in.",
      "Somewhere down here, giant claws go click... click... click.",
      "Look for things that help you swim, and do not be shy about getting wet!",
    ],
  },
  marsh: {
    region: "The Rainy Marsh",
    place: "Reed Crypt",
    boss: "Giant Frog",
    lines: [
      "Reeds rustle. Fog creeps. Every step goes squish.",
      "Ew. EW. Okay. I'm fine. This is fine.",
      "The Drain Spires sucked the light out of this marsh, so now it is grey and gloomy.",
      "Deep in the crypt, something very big goes RIBBIT. The floor shakes a little.",
      "Watch the water, watch the walls, and catch what you throw!",
    ],
  },
  crater: {
    region: "The Ember Mountains",
    place: "Cinder Pit",
    boss: "Rock Giant",
    lines: [
      "The ground is hot. The air shimmers. Far below, lava bubbles like orange soup.",
      "Note to self: do NOT touch the orange stuff.",
      "The mountain's fire used to be calm. Malverak's Spires made it angry.",
      "And at the bottom of the pit, a giant made of rock is waking up, one boulder at a time.",
      "Cracked walls hate bombs. Big rocks hate big hammers. Go get them!",
    ],
  },
  grave: {
    region: "The Edge of the Shadowlands",
    place: "Night Grave",
    boss: "Silly Skeleton King",
    lines: [
      "It is always night here. The moon looks down, a little worried.",
      "Okay... nobody panic. Especially not me.",
      "This is where the Shadowlands begin. The light here is very thin, but it is not gone.",
      "They say a skeleton king rules these halls. They also say he tells really bad jokes.",
      "Some things only show up when you look the right way. Keep your eyes open!",
    ],
  },
  ridge: {
    region: "The Frostlands",
    place: "High Ridge",
    boss: "Mountain Yeti",
    lines: [
      "Snow swirls. Wind howls. Your breath puffs out in little clouds.",
      "Brrr! Next adventure, I'm packing mittens. Two pairs.",
      "The First Ones built towers up here to watch over the whole kingdom.",
      "Something huge and furry stomps in the snow. Its footprints are as big as a bathtub.",
      "High places need a way up. Look for something you can hook onto!",
    ],
  },
  spire: {
    region: "The Old Clockworks",
    place: "Clock Tower",
    boss: "Giant Robot Owl",
    lines: [
      "Tick. Tock. Gears as big as wagon wheels turn all around you.",
      "Whoa. The First Ones built THIS? It's like the inside of a giant watch!",
      "This tower kept time for the whole kingdom. Now it is the hardest temple of all.",
      "At the very top, two big glowing eyes blink... whirr... click... HOOT.",
      "Time is a tool too. Use it wisely, and you can stop anything in its tracks!",
    ],
  },
};
const regionCine = (t: (typeof PLAN_TEMPLES)[number]): StoryCine => {
  const r = REGION_TEXT[t];
  return {
    id: `region_${t}`,
    kind: "region",
    title: r.place,
    early: t === "grove",
    when: (s) => s.world === t,
    // Temple rooms are narrow: short camera arms only (no wide fly-ins that could poke through a wall).
    shots: [
      { dur: 5.0, ...orb(PI * 0.85, PI * 1.15, 4.2, 2.6, 1.5, 3.6, 2.2), fade: "in", title: { kicker: r.region, name: r.place }, say: r.lines[0] },
      { dur: 4.2, ...push(PI * 0.2, 3.0, 2.0, 1.5, 1.4, 1.3), act: "lookabout", who: HERO, say: r.lines[1] },
      { dur: 5.0, ...orb(-PI * 0.4, PI * 0.1, 3.6, 2.2, 1.6), say: r.lines[2] },
      { dur: 5.0, ...push(PI * 0.95, 4.0, 3.0, 1.2, 1.0, 1.9), fx: "dark", act: "look", say: r.lines[3] },
      { dur: 4.6, ...orb(PI * 0.1, PI * 0.45, 3.2, 1.8, 1.25), act: "tug", say: r.lines[4] },
    ],
  };
};

// ------------------------------------------------------------------------------------------------ spires (temple cleared)
const FIRST_SPIRE: StoryCine = {
  id: "spire1",
  kind: "spire",
  title: "The First Spire Falls",
  when: (s) => s.surface && !s.house && templesDone(s) >= 1,
  alsoSeen: (s) => PLAN_TEMPLES.filter((t) => s.cleared.includes(t)).map((t) => storyKey(`clear_${t}`)),
  shots: [
    { dur: 4.6, ...orb(PI * 0.9, PI * 0.6, 7, 3.6, 1.3, 5.5, 2.6), fade: "in", fx: "spark", say: "The temple's boss is beaten. Its heart of stolen light cracks open..." },
    { dur: 5.0, focus: "sky", from: { a: PI, r: 3, h: 1.6, ly: 9 }, to: { a: PI * 0.8, r: 3.4, h: 1.4, ly: 12 }, fx: "beam", say: "...and far away, across the hills, one of Malverak's Drain Spires shudders. CRACK!" },
    { dur: 4.6, focus: "castle", from: { a: 0, r: 5, h: 2.4, ly: 14 }, to: { a: 0.2, r: 4, h: 2.2, ly: 15 }, fx: "beam", act: "look", say: "The dark tower groans, sparks fly off its top, and then... it goes quiet. For good." },
    { dur: 4.6, ...orb(PI * 0.2, PI * 0.5, 4, 1.8, 1.2), fx: "glow", say: "Golden Elderlight spills back into the land like water from a broken dam." },
    { dur: 4.2, ...push(PI * 0.1, 3, 2, 1.4, 1.3, 1.3), act: "cheer", who: HERO, say: "YES! Did you see that? We did it! We actually did it!" },
    { dur: 5.0, ...orb(PI * 0.5, PI * 0.8, 5, 2.6, 1.2), fx: "leaf", say: "Grass stands up taller. A flower opens. Somewhere a bird starts singing again." },
    { dur: 4.8, focus: "castle", from: { a: -0.2, r: 6, h: 3, ly: 15 }, to: { a: 0.15, r: 4.5, h: 2.2, ly: 16 }, fx: "dark", say: "In his castle, Malverak frowns at his map. One Spire dark. He did not think anyone could do that." },
    { dur: 4.4, ...orb(PI * 1.0, PI * 1.25, 5, 2.4, 1.2, 7, 3.6), act: "face", who: LIGHT, say: "One Spire down. More to go. The Spark grows with every brave thing you do." },
  ],
};
const CLEAR_LINES: Record<(typeof PLAN_TEMPLES)[number], [string, string, string]> = {
  grove: ["The Ancient Forest breathes out. The old trees stretch their branches like they just woke up from a nap.", "The forest says thank you. I think. It was a very leafy sound.", "Another Drain Spire goes dark. The Ancient Forest is green again."],
  cavern: ["Gold light pours up out of Sun Hollow and runs across Sun Meadow like a sunrise.", "The flowers just turned toward me. All of them. That is a little weird. And awesome!", "Another Drain Spire goes dark. Sun Meadow shines again."],
  lake: ["Blue Lake sparkles. Fish jump. The water is clear all the way to the bottom.", "Hey, fish! You're welcome! ...They are ignoring me. Typical fish.", "Another Drain Spire goes dark. The Sunken Reach is waking up."],
  marsh: ["The fog lifts off the marsh. Little frogs sing a happy croaky song.", "Okay, I'll admit it. The marsh is actually kind of pretty now.", "Another Drain Spire goes dark. The marsh glows green and gold."],
  crater: ["The volcano rumbles... and then calms down, like a dragon going back to sleep.", "Good mountain. Nice mountain. Stay calm, mountain.", "Another Drain Spire goes dark. The Ember Mountains glow warm, not angry."],
  grave: ["For the first time in years, a little sunrise peeks over the Night Grave.", "The skeletons are waving at me! ...That's nice. I think.", "Another Drain Spire goes dark. Light is creeping back into the Shadowlands."],
  ridge: ["The snow sparkles like sugar. Far off, someone's sled goes WHEEE down a hill.", "Mittens. Seriously. Next time. Mittens.", "Another Drain Spire goes dark. The Frostlands are bright and clear."],
  spire: ["The great clock chimes. BONG. BONG. BONG. Every gear spins smooth and happy.", "Ha! Even the clock is cheering!", "The last of the temple Spires goes dark. Only one place still holds the stolen light..."],
};
const clearCine = (t: (typeof PLAN_TEMPLES)[number]): StoryCine => {
  const l = CLEAR_LINES[t];
  return {
    id: `clear_${t}`,
    kind: "spire",
    title: `${REGION_TEXT[t].place} Restored`,
    when: (s) => s.surface && !s.house && s.cleared.includes(t) && (s.quests[storyKey("spire1")] ?? 0) >= 1,
    shots: [
      { dur: 4.8, ...orb(PI * 0.8, PI * 0.5, 6.5, 3.2, 1.3, 5, 2.4), fade: "in", fx: "glow", title: { kicker: "Light returns", name: REGION_TEXT[t].region }, say: l[0] },
      { dur: 4.2, ...push(PI * 0.15, 3, 2.1, 1.5, 1.35, 1.3), act: "cheer", who: HERO, say: l[1] },
      { dur: 4.8, focus: "castle", from: { a: 0, r: 5, h: 2.6, ly: 14 }, to: { a: 0.2, r: 4, h: 2.2, ly: 15 }, fx: "beam", act: "look", say: l[2] },
    ],
  };
};

// ------------------------------------------------------------------------------------------------ meeting villagers
const MEETS: StoryCine[] = [
  {
    id: "meet_gale",
    kind: "meet",
    title: "Gale the Sky Captain",
    npc: "gale",
    early: true,
    shots: [
      { dur: 4.4, focus: "npc", from: { a: -0.5, r: 8, h: 3.6, ly: 1.6 }, to: { a: -0.2, r: 6, h: 2.4, ly: 1.6 }, fade: "in", act: "face", say: "A tall woman in a green hat is checking ropes, humming a windy little tune." },
      { dur: 4.6, focus: "npc", from: { a: 0.3, r: 4.4, h: 1.9, ly: 1.7 }, to: { a: 0.5, r: 3.8, h: 1.8, ly: 1.7 }, act: "face", who: "Gale", say: "Ho there, {name}! Gale's the name. Sky's the game. You ever been up in the clouds?" },
      { dur: 4.2, focus: "npc", from: { a: -0.4, r: 4, h: 1.8, ly: 1.5 }, to: { a: -0.6, r: 3.6, h: 1.7, ly: 1.5 }, act: "face", who: HERO, say: "Up in the clouds? Like, ON purpose?" },
      { dur: 5.2, focus: "npc", from: { a: 0.1, r: 5.5, h: 2.6, ly: 1.7 }, to: { a: 0.4, r: 5, h: 2.4, ly: 1.7 }, act: "face", who: "Gale", say: "From up high you can see the whole kingdom. And lately... the dark Spires poking up like thorns." },
      { dur: 4.6, focus: "npc", from: { a: 0.5, r: 3.8, h: 1.8, ly: 1.7 }, to: { a: 0.3, r: 4.4, h: 2.0, ly: 1.7 }, act: "face", who: "Gale", say: "Come find me anytime. A map is good. A map from the sky is better!" },
    ],
  },
  {
    id: "meet_rook",
    kind: "meet",
    title: "Rook",
    npc: "rook",
    shots: [
      { dur: 4.4, focus: "npc", from: { a: 0.6, r: 7, h: 2.8, ly: 1.7 }, to: { a: 0.35, r: 5.2, h: 2.2, ly: 1.7 }, fade: "in", act: "face", say: "A tall stranger in a grey coat leans on a fence, watching everybody like a hawk." },
      { dur: 4.4, focus: "npc", from: { a: -0.3, r: 3.6, h: 1.8, ly: 1.8 }, to: { a: -0.45, r: 3.2, h: 1.75, ly: 1.8 }, act: "face", who: "Rook", say: "{name}. I've heard about you. The kid who keeps poking around." },
      { dur: 4.0, focus: "npc", from: { a: 0.5, r: 3.6, h: 1.7, ly: 1.4 }, to: { a: 0.6, r: 3.4, h: 1.6, ly: 1.4 }, act: "face", who: HERO, say: "Poking around is basically my job now." },
      { dur: 4.8, focus: "npc", from: { a: -0.1, r: 5, h: 2.3, ly: 1.7 }, to: { a: 0.15, r: 4.6, h: 2.1, ly: 1.7 }, act: "face", who: "Rook", say: "Heh. Then keep your sword sharp. Monsters get bolder after dark. So do I." },
    ],
  },
  {
    id: "meet_flint",
    kind: "meet",
    title: "Flint the Miner",
    npc: "flint",
    // NUM-56 (Kal): Flint tells the story of the day the mountain woke up (storybook plates), then the ground REALLY shakes:
    // an earthquake hits mid-cutscene, rocks crash and roll around, both look about scared (knees bent, hands out) and
    // Flint keeps talking the hero through it.
    shots: [
      { dur: 4.2, focus: "npc", from: { a: -0.6, r: 7, h: 3, ly: 1.5 }, to: { a: -0.3, r: 5, h: 2.2, ly: 1.5 }, fade: "in", act: "face", say: "Clink. Clink. CLONK. A dusty miner wipes his forehead and grins." },
      { dur: 4.6, focus: "npc", from: { a: 0.35, r: 4, h: 1.8, ly: 1.6 }, to: { a: 0.5, r: 3.6, h: 1.75, ly: 1.6 }, act: "face", who: "Flint", say: "Flint's my name, rocks are my game. Did you know the First Ones carved their roads right out of mountains?" },
      { dur: 4.0, focus: "npc", from: { a: -0.45, r: 3.8, h: 1.7, ly: 1.4 }, to: { a: -0.6, r: 3.4, h: 1.7, ly: 1.4 }, act: "face", who: HERO, expr: "surprised", say: "Right out of the mountains? With what, giant spoons?" },
      { dur: 4.4, focus: "npc", from: { a: 0, r: 5, h: 2.3, ly: 1.6 }, to: { a: 0.25, r: 4.6, h: 2.1, ly: 1.6 }, act: "face", who: "Flint", npcMood: "laugh", say: "Ha! With Elderlight, kid. Sit down. Let me tell you about the day the mountain woke up." },
      { dur: 5.2, focus: "npc", from: { a: 0.1, r: 5.5, h: 2.4, ly: 1.6 }, act: "face", book: "mineRoad", who: "Flint", say: "Long ago, the First Ones carved a road deep into the mountain, all the way down to the warm, glowing rock." },
      { dur: 5.2, focus: "npc", from: { a: 0.1, r: 5.5, h: 2.4, ly: 1.6 }, act: "face", book: "mineShake", who: "Flint", say: "When I was a young miner, the whole mountain shook. Rocks came tumbling down. BOOM! BOOM! BOOM!" },
      { dur: 5.2, focus: "npc", from: { a: 0.1, r: 5.5, h: 2.4, ly: 1.6 }, act: "face", book: "mineGlow", who: "Flint", say: "When the dust cleared, the cracked wall was glowing gold. The shake had opened a whole vein of Elderlight!" },
      { dur: 4.6, focus: "npc", from: { a: 0.1, r: 5.5, h: 2.4, ly: 1.6 }, to: { a: 0.35, r: 4.2, h: 1.9, ly: 1.6 }, act: "face", who: "Flint", say: "These old mountains still grumble now and then. Why, some days the ground goes..." },
      { dur: 4.2, ...orb(PI * 0.15, PI * 0.4, 5.2, 2.4, 1.2, 4.4, 2.0), quake: 1, expr: "scared", gesture: "handsOut", npcMood: "scared", act: "lookabout", who: HERO, say: "Whoa, whoa, WHOA! The ground is moving!" },
      { dur: 4.6, focus: "npc", from: { a: -0.2, r: 6, h: 2.6, ly: 1.5 }, to: { a: 0.1, r: 5.2, h: 2.3, ly: 1.5 }, quake: 0.8, expr: "scared", gesture: "handsOut", npcMood: "scared", who: "Flint", say: "Easy, kid! Stay clear of the rolling rocks! Knees bent, arms out, like you're riding a wobbly log!" },
      { dur: 4.0, ...push(PI * 0.1, 3.6, 2.8, 1.6, 1.45, 1.3), quake: 0.35, expr: "surprised", gesture: "handsOut", npcMood: "surprised", who: HERO, say: "Is it... is it stopping?" },
      { dur: 4.8, focus: "npc", from: { a: 0, r: 5, h: 2.3, ly: 1.6 }, to: { a: 0.25, r: 4.6, h: 2.1, ly: 1.6 }, act: "face", expr: "happy", npcMood: "laugh", who: "Flint", say: "Ha! See? Just the mountain clearing its throat. Bring me good rocks and I'll make you something special." },
    ],
  },
  {
    id: "meet_juniper",
    kind: "meet",
    title: "Juniper by the Water",
    npc: "juniper",
    shots: [
      { dur: 4.4, focus: "npc", from: { a: 0.5, r: 7, h: 2.8, ly: 1.5 }, to: { a: 0.3, r: 5, h: 2.1, ly: 1.5 }, fade: "in", act: "face", say: "Juniper sits by the water, looking at it like it is a puzzle with a missing piece." },
      { dur: 4.6, focus: "npc", from: { a: -0.35, r: 3.8, h: 1.7, ly: 1.5 }, to: { a: -0.5, r: 3.4, h: 1.7, ly: 1.5 }, act: "face", who: "Juniper", say: "Oh! Hello, {name}. Do you ever think the water is hiding something?" },
      { dur: 4.0, focus: "npc", from: { a: 0.45, r: 3.8, h: 1.7, ly: 1.4 }, to: { a: 0.6, r: 3.4, h: 1.6, ly: 1.4 }, act: "face", who: HERO, say: "Like... a fish? Fish are pretty sneaky." },
      { dur: 4.8, focus: "npc", from: { a: 0, r: 5, h: 2.2, ly: 1.5 }, to: { a: 0.2, r: 4.6, h: 2.1, ly: 1.5 }, act: "face", who: "Juniper", say: "Bigger than a fish. The First Ones left doors in strange places. Even under water." },
    ],
  },
  {
    id: "meet_mira",
    kind: "meet",
    title: "Mira in the Orchard",
    npc: "mira",
    early: true,
    // NUM-56 (Kal): Mira tells Gran's story of the golden orchard as storybook plates, then back to the live orchard.
    shots: [
      { dur: 4.2, focus: "npc", from: { a: -0.5, r: 7, h: 2.8, ly: 1.5 }, to: { a: -0.25, r: 5, h: 2.0, ly: 1.5 }, fade: "in", act: "face", say: "Mira is picking apples, but there are fewer apples every week." },
      { dur: 4.6, focus: "npc", from: { a: 0.35, r: 3.8, h: 1.7, ly: 1.5 }, to: { a: 0.5, r: 3.4, h: 1.65, ly: 1.5 }, act: "face", who: "Mira", say: "Hi, {name}! Look at this apple. It's tiny! Last year they were as big as my fist." },
      { dur: 4.0, focus: "npc", from: { a: -0.4, r: 3.8, h: 1.7, ly: 1.4 }, to: { a: -0.55, r: 3.4, h: 1.65, ly: 1.4 }, act: "face", who: HERO, say: "Is that because of the... light stuff? The Drain stuff?" },
      { dur: 4.2, focus: "npc", from: { a: 0.05, r: 5, h: 2.2, ly: 1.5 }, act: "face", who: "Mira", say: "Gran has a story about that. She tells it every night. Want to hear it?" },
      { dur: 5.0, focus: "npc", from: { a: 0.05, r: 5, h: 2.2, ly: 1.5 }, act: "face", book: "orchardGold", who: "Mira", say: "When Gran was little, this whole orchard was gold. The apples were as big as pumpkins!" },
      { dur: 5.0, focus: "npc", from: { a: 0.05, r: 5, h: 2.2, ly: 1.5 }, act: "face", book: "orchardGlow", who: "Mira", say: "At night the trees glowed, soft and warm, like they were full of sunshine. Gran says that was the Elderlight." },
      { dur: 5.0, focus: "npc", from: { a: 0.05, r: 5, h: 2.2, ly: 1.5 }, act: "face", book: "orchardGrey", who: "Mira", say: "Then the light started drifting away, a little more every year. And the apples got smaller and smaller." },
      { dur: 4.8, focus: "npc", from: { a: 0.05, r: 5, h: 2.2, ly: 1.5 }, to: { a: 0.25, r: 4.5, h: 2.0, ly: 1.5 }, act: "face", who: "Mira", say: "Gran says somebody brave will fix it. I hope they hurry. I'm hungry!" },
    ],
  },
];

// ------------------------------------------------------------------------------------------------ late story
const CASTLE: StoryCine = {
  id: "castle",
  kind: "castle",
  title: "Numeria Castle",
  when: (s) => s.surface && !s.house && s.castleD < 70 && ((s.jewels ?? 0) >= 3 || templesDone(s) >= PLAN_TEMPLES.length),
  shots: [
    { dur: 5.0, focus: "castle", from: { a: 0.3, r: 9, h: 4, ly: 12 }, to: { a: 0.05, r: 6, h: 2.6, ly: 16 }, fade: "in", fx: "dark", title: { kicker: "The Sealed Floor", name: "Numeria Castle" }, say: "There it stands—Numeria Castle. Right in the middle of its great floor lies the locked trap door." },
    { dur: 4.8, focus: "castle", from: { a: -0.25, r: 4, h: 2.0, ly: 18 }, to: { a: -0.1, r: 3.4, h: 1.8, ly: 22 }, fx: "beam", act: "look", say: "Three jewels from three dungeons. Forest, Fire, and Water. No other key in the world can open the stand." },
    { dur: 4.6, ...push(PI * 0.15, 3.4, 2.2, 1.5, 1.4, 1.3), act: "tug", who: HERO, say: "Deep breath. I've braved dark roots, fire pits, sunken crypts, and way too many grumpy monsters..." },
    { dur: 4.6, ...orb(-PI * 0.3, PI * 0.1, 3.2, 1.6, 1.3), act: "kick", who: HERO, say: "I've got all three jewels right here. Time to open that trap door before King Malverak beats me to the Book!" },
    { dur: 5.0, ...orb(PI * 0.4, PI * 0.75, 4.2, 2.2, 1.2), fx: "glow", who: LIGHT, say: "The Book of True Names answers only to a true heart. Stand fast, even when shadows follow behind you." },
    { dur: 4.8, focus: "castle", from: { a: 0.15, r: 6, h: 3, ly: 15 }, to: { a: 0, r: 9, h: 4.5, ly: 14 }, fx: "glow", act: "look", say: "Step inside the great hall, place the three jewels in the stand, and descend into the Underground Vault." },
  ],
};
const ENDING: StoryCine = {
  id: "ending",
  kind: "ending",
  title: "The Book of True Names",
  // NUM-38 (Malverak boss) sets quests.malverakBeaten = 1 when the king is beaten; the ending plays right after.
  // NUM-150: the ending also waits for the Golden Harp Song, played any time after the king falls.
  when: (s) => (s.quests[MALVERAK_BEATEN] ?? 0) >= 1 && (s.quests[QUEST_HARP_ENDING] ?? 0) >= 1 && !s.house,
  shots: [
    { dur: 5.0, ...orb(PI * 0.9, PI * 0.6, 8, 4.5, 1.3, 6, 3), fade: "in", fx: "glow", say: "And just like that, the shadow breaks. Inside the Underground Vault, the Book of True Names shines with warm golden light." },
    { dur: 5.2, focus: "sky", from: { a: PI, r: 3.5, h: 1.6, ly: 10 }, to: { a: PI * 1.2, r: 3.8, h: 1.5, ly: 14 }, fx: "beam", say: "Golden pages flutter open, sending every true name singing across the forests, lakes, mountains, and meadows of Numeria." },
    { dur: 5.0, focus: "castle", from: { a: 0, r: 5, h: 2.4, ly: 14 }, to: { a: 0.2, r: 4.2, h: 2.2, ly: 15 }, fx: "beam", act: "look", say: "Every creature Malverak tried to twist remembers who they really are, and his dark spells crumble into harmless dust." },
    { dur: 5.0, ...orb(PI * 0.2, PI * 0.5, 3.4, 1.7, 1.3), fx: "glow", say: "And the king? Without the Book, he is just Malverak again—tired, sorry, and finally ready to put down his heavy crown." },
    { dur: 4.4, ...push(PI * 0.1, 3, 2, 1.4, 1.3, 1.3), act: "cheer", who: HERO, say: "We did it! The Book is safe, and everyone is free! Gran is going to make SO much soup!" },
    { dur: 5.0, ...orb(PI * 0.6, PI * 1.0, 4.4, 2.2, 1.2), fx: "glow", who: LIGHT, say: "You were never a prince or a famous hero. You were kind, faithful, and brave. That was always your truest name." },
    { dur: 5.2, ...orb(PI * 1.0, PI * 1.6, 7, 3.5, 1.2, 14, 9), fx: "leaf", act: "face", say: "Flowers bloom. Rivers sing. And Oakstead throws the biggest, warmest feast Numeria has ever seen." },
    { dur: 4.6, ...orb(PI * 1.6, PI * 1.8, 14, 9, 1.2, 18, 12), fade: "out", fx: "glow", title: { kicker: "The Legend of Numeria", name: "Thank you for playing!" }, say: "The End." },
  ],
};

/** The whole library, in priority order (when two are ready at once, the earlier one plays first). */
export const STORY_CINES: StoryCine[] = [
  INTRO,
  FIRST_SPARK,
  ...SKILL_IDS.map(powerCine),
  ...PLAN_TEMPLES.map(regionCine),
  FIRST_SPIRE,
  ...PLAN_TEMPLES.map(clearCine),
  ...MEETS,
  CASTLE,
  ENDING,
];
export const STORY_BY_ID: Record<string, StoryCine> = Object.fromEntries(STORY_CINES.map((c) => [c.id, c]));

/** Each line gets time to type out and then ~2.4 s to read (kids read slower; tap reads on sooner). */
export const READ_PAD_S = 2.4;
export const shotDur = (s: Shot) => Math.max(s.dur, s.say ? s.say.length / STORY_TYPE_CPS + 0.15 + READ_PAD_S : 0);
export const cineLength = (c: StoryCine) => c.shots.reduce((s, x) => s + shotDur(x), 0);
export const isSeen = (q: Record<string, number> | null | undefined, id: string) => ((q ?? {})[storyKey(id)] ?? 0) >= 1;

/** The first unseen cutscene whose story beat is ready now (automatic ones only; meets start from beginTalk). */
export function nextStory(s: StoryState): StoryCine | null {
  for (const c of STORY_CINES) {
    if (!c.when || isSeen(s.quests, c.id)) continue;
    if (c.when(s)) return c;
  }
  return null;
}

/**
 * First load of an old save: every automatic beat that is already true is marked seen (no backlog of cutscenes).
 * A brand-new game has no progress, so nothing is marked and the intro plays. Returns the quest keys to set.
 */
export function storyMigrate(s: StoryState): string[] {
  if ((s.quests[STORY_INIT] ?? 0) >= 1) return [];
  const progressed = s.cleared.length > 0 || (s.quests.magic ?? 0) >= 1 || s.met.length >= 3 || (s.quests.onyxFieldSwoop ?? 0) >= 1;
  const keys = [STORY_INIT];
  if (!progressed) return keys;
  // A save that has progressed has long since seen the opening; later beats may depend on earlier ones, so grow a copy.
  const q = { ...s.quests, [storyKey("intro")]: 1 };
  keys.push(storyKey("intro"));
  for (const c of STORY_CINES) {
    if (isSeen(q, c.id)) continue;
    if (c.when ? c.when({ ...s, quests: q }) : s.met.includes(c.npc ?? "")) {
      keys.push(storyKey(c.id));
      q[storyKey(c.id)] = 1;
    }
  }
  return keys;
}

export type StoryAt = { shot: Shot; index: number; u: number; start: number; done: boolean };
/** Which shot is on screen at time t, and how far through it (0..1). */
export function storyAt(c: StoryCine, t: number): StoryAt {
  let start = 0;
  for (let i = 0; i < c.shots.length; i++) {
    const s = c.shots[i]!;
    const d = shotDur(s);
    if (t < start + d) return { shot: s, index: i, u: Math.max(0, (t - start) / d), start, done: false };
    start += d;
  }
  const last = c.shots[c.shots.length - 1]!;
  return { shot: last, index: c.shots.length - 1, u: 1, start: start - shotDur(last), done: true };
}

/** Where the next shot starts (tap to read on). */
export function nextShotT(c: StoryCine, t: number): number {
  const a = storyAt(c, t);
  return a.start + shotDur(a.shot);
}

const ease = (u: number) => u * u * (3 - 2 * u);
/** Blend two camera keys (eased), shortest way round the circle. */
export function camBlend(a: CamKey, b: CamKey | undefined, u: number): CamKey {
  if (!b) return a;
  const k = ease(Math.max(0, Math.min(1, u)));
  let da = b.a - a.a;
  while (da > PI) da -= PI * 2;
  while (da < -PI) da += PI * 2;
  return { a: a.a + da * k, r: a.r + (b.r - a.r) * k, h: a.h + (b.h - a.h) * k, ly: (a.ly ?? 1.2) + ((b.ly ?? 1.2) - (a.ly ?? 1.2)) * k };
}

/** Letters to show for the current line (typewriter). */
export function typedChars(text: string, tInShot: number) {
  return Math.min(text.length, Math.floor(Math.max(0, tInShot - 0.15) * STORY_TYPE_CPS));
}
export const fillName = (text: string, name: string) => text.replace(/\{name\}/g, name || "friend");
/** Speaker plate: the hero's own name, or "You" before he has one. Narration has no plate. */
export const speakerName = (who: string | undefined, name: string) => (!who ? "" : who === HERO ? name || "You" : who);
