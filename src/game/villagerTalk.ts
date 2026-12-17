/**
 * Run 551 LIVING_TALK (NUM-92, Kal t1545u-t1546u): villagers don't say the same thing every time, and Tibby's birthday is
 * one day, not every day. PURE apart from reading the live clock / positions, so node tests can load it.
 */
import { live, gameClock } from "./world3d/live";
import { OAK_TERRACES, OAK_HOUSE_SIZE, OAK_HILL } from "./world3d/oakHill";

export type TimeBand = "morning" | "afternoon" | "dusk" | "evening";
export function timeBand(hour: number): TimeBand {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 11.5) return "morning";
  if (h >= 11.5 && h < 17) return "afternoon";
  if (h >= 17 && h < 20.25) return "dusk";
  return "evening";
}

export type PlaceKind = "running" | "door" | "path";
/** Where a villager is standing: running (the running kids), near a house doorstep, or out on the village path. */
export function placeKind(id: string, runs: boolean | undefined, x: number, z: number): PlaceKind {
  if (runs) return "running";
  for (const t of OAK_TERRACES) {
    const sz = OAK_HOUSE_SIZE[t.id]!;
    if (Math.abs(x - t.x) < sz.w / 2 + 2 && z > t.z + sz.d / 2 - 0.5 && z < t.z1 + 1.2) return "door";
  }
  void id;
  return "path";
}

/** Whole in-game days since the world began (live.dayCycle counts days, fractions included). */
export function gameDay(dayCycle = live.dayCycle) {
  return Math.floor(Math.max(0, dayCycle) + 1e-6);
}
/** Tibby's birthday: one day in every thirty (day 1, 31, 61...). */
export const birthdayDay = (day: number) => ((day % 30) + 30) % 30 === 1;
export const dayAfterBirthday = (day: number) => ((day % 30) + 30) % 30 === 2;

export type KidLine = { speaker: string; text: string };
export function tibbyLines(name: string, day: number, turn: number): KidLine[] {
  if (birthdayDay(day))
    return [
      { speaker: name, text: "Whoa, whoa! What the heck are you doing, running around like that?" },
      { speaker: "Tibby", text: "Don't you know?! Don't you KNOW?! Today's my birthday! I'm turning THREE!" },
      { speaker: "Tibby", text: "Three is this many! ...No, wait. THIS many. I'm practising." },
      { speaker: "Tibby", text: "Nana's making a cake with a whole egg in it. A WHOLE one! Bye! I have to go be three now!" },
    ];
  if (dayAfterBirthday(day))
    return [
      { speaker: "Tibby", text: "Yesterday was my birthday! I'm three now!" },
      { speaker: "Tibby", text: "Being three is GREAT. I can run even faster. Watch!" },
    ];
  const sets: KidLine[][] = [
    [{ speaker: "Tibby", text: "Bet you can't race me to the big oak!" }, { speaker: "Tibby", text: "On your marks... I'm already gone!" }],
    [{ speaker: "Tibby", text: "I saw a frog by the stairs. It hopped away!" }, { speaker: "Tibby", text: "It went hop, hop, SPLASH. Frogs are so fast. Not as fast as me, though." }],
    [{ speaker: "Tibby", text: "Watch how fast I can run!" }, { speaker: "Tibby", text: "Did you see? Did you SEE? That was my fastest!" }],
    [{ speaker: "Tibby", text: `Hi, ${name}! I'm not stopping, I'm just talking while running!` }, { speaker: "Tibby", text: "My shoes go tippy-tap, tippy-tap. Bye!" }],
  ];
  return sets[((turn % sets.length) + sets.length) % sets.length]!;
}
export function wimLines(day: number, turn: number): KidLine[] {
  const head: KidLine[] = [
    { speaker: "Wim", text: "Can't stop! I'm a horse! Horses don't stop to talk!" },
    { speaker: "Wim", text: "...Okay. Horses stop a LITTLE. Neigh. That means hello." },
  ];
  if (birthdayDay(day)) return [...head, { speaker: "Wim", text: "Tibby's turning three today. She's told everybody. She told a chicken. Twice." }];
  const tail = [
    "Neigh! That means move, please, I'm galloping.",
    "If I gallop up the stairs, does that make me a mountain horse?",
    "Tibby says she's faster than me. Horses are faster. Everybody knows that.",
  ];
  return [...head, { speaker: "Wim", text: tail[((turn % tail.length) + tail.length) % tail.length]! }];
}

/** One conversation = one turn: the count only goes up when a talk with this villager starts. */
const turns = new Map<string, { n: number; open: boolean }>();
export function talkTurn(id: string, talking: boolean, talkingId: string | null | undefined) {
  const st = turns.get(id) ?? { n: -1, open: false };
  const open = talking && talkingId === id;
  if (open && !st.open) st.n += 1;
  st.open = open;
  turns.set(id, st);
  return Math.max(0, st.n);
}

const LINES: Record<TimeBand, Record<PlaceKind, string[]>> = {
  morning: {
    path: ["Morning, {name}! The dew's still on the grass.", "Up with the sun today? Me too. Bread's baking somewhere.", "Good morning! The hens were up before all of us."],
    door: ["Morning! I was just shaking out the rugs.", "Good morning. Come by later, the kettle's on.", "Morning, {name}. Mind the step, it's still damp."],
    running: ["Morning! Can't chat, I'm in a hurry!", "Good morning! Watch me go!"],
  },
  afternoon: {
    path: ["Lovely afternoon for a walk, isn't it?", "Afternoon, {name}. The path's busy today.", "Have you been up to the top of the hill yet? The view's lovely.", "Strange mist hangs over the tall stone spire out west — folks say it stays sealed until you're ready."],
    door: ["Afternoon! Just popping in for a bite.", "Hello there. Were you looking for someone at this door?", "Afternoon, {name}. Mind the flower boxes, they're freshly watered."],
    running: ["Afternoon! No time to stop!", "Wheee! Out of my way, please!"],
  },
  dusk: {
    path: ["Getting late. I'm heading home soon.", "The sky's turning pink. Time to go in.", "Evening's coming, {name}. Don't stay out too late.", "The old sealed stones north of the meadow hum softly when the wind turns."],
    door: ["Just heading in for supper.", "Almost home. Good night soon, {name}.", "The lamps will be lit in a bit."],
    running: ["One more lap before supper!", "Gotta get home before dark!"],
  },
  evening: {
    path: ["It's dark out. Most folk are inside by now.", "Evening, {name}. Hear the crickets?", "Quiet night, isn't it? Just how I like it."],
    door: ["Shh, everyone's asleep inside.", "Good evening. Are you lost out here so late?", "Evening, {name}. I'm just off to bed."],
    running: ["Night running! Don't tell my mum!", "Almost bedtime... almost!"],
  },
};
const AGAIN = ["Back again, {name}?", "Oh, hello again!", "You again! Nice to see you.", "Couldn't stay away, eh?"];

/**
 * A short living remark for this villager right now, or null. Varies by time of day, place and how many times
 * you've talked to them.
 */
export function livingRemark(id: string, name: string, hero: string, turn: number, hour: number, place: PlaceKind): string | null {
  if (id === "tibby" || id === "wim") return null; // the kids have their own sets
  const band = timeBand(hour);
  const pool = LINES[band][place];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const pick = turn > 0 && turn % 3 === 0 ? AGAIN[(turn / 3 + h) % AGAIN.length]! : pool[(h + turn + Math.floor(hour / 3)) % pool.length]!;
  void name;
  return pick.replaceAll("{name}", hero);
}

/** Current remark for an NPC, reading the clock, its walked position and the talk state. */
export function remarkNow(n: { id: string; name: string; runs?: boolean; x: number; z: number; kind?: string }, hero: string): string | null {
  const p = live.npcPos[n.id] ?? { x: n.x, z: n.z };
  const turn = talkTurn(n.id, Boolean(live.talking), live.talkNpc);
  return livingRemark(n.id, n.name, hero, turn, gameClock().t, placeKind(n.id, n.runs, p.x, p.z));
}
export const onOakHill = (x: number, z: number) => Math.hypot(x - OAK_HILL.x, z - OAK_HILL.z) < OAK_HILL.r + 10;
