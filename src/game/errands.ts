/**
 * Run 430 ERRANDS (Payton 12/9: "count them yourself, then talk again, she says did you count? ... three numbers,
 * pick the right one, she says thanks and gives you something" + "things like that should happen all the time").
 *
 * A reusable villager mini-quest: ASK (they ask a favour; you say "Sure!" or "Maybe later"), you go and do it,
 * COME BACK ("Did you ...?" Yes / Not yet), PICK one of 3 answers (the right one plus two near misses, shuffled),
 * REWARD (thanks + rupees and/or a snack). A wrong pick gets a friendly "count again?" and you can retry any time.
 * Progress lives in quests[`errand:<id>`]: 0 = not asked, 1 = taken, 2 = done. To add one, push an Errand below.
 * Answers come from the real world data (e.g. Ringhold's house list), so counting in game gives the right number.
 */
import type { TalkLine, TalkPick } from "./dialogue";
import type { PantryId } from "./pantry";
import { useGame } from "./store";
import { cityHouses, GATES, RADIALS } from "./world3d/cityShape";
import { HOUSES, OAKSTEAD_ACTIVE } from "./world3d/house";
import { FOLK_SITES } from "./world3d/folkSites";
import { SCENE_KIDS } from "./sceneFolk";

export type Errand = {
  id: string;
  /** Who asks (NPC or passer-by id) and their speaking name. */
  npc: string;
  who: string;
  /** The favour (last line gets the Sure / Later picks). */
  ask: string[];
  /** What they say back when you take it, or put it off. */
  took: string;
  later: string;
  /** Coming back: "Did you count?" */
  check: string;
  notYet: string;
  /** "So, how many?" then the 3 choices. */
  howMany: string;
  answer: () => number;
  /** Near misses: offsets from the answer (two are picked). */
  misses: number[];
  right: string;
  wrong: string;
  reward: { coins?: number; snack?: PantryId; text: string };
  /** After it is done. */
  after: string;
};

export const ERRANDS: Errand[] = [
  {
    id: "wynn-houses",
    npc: "ring-folk-3",
    who: "Wynn",
    ask: ["Count the houses for me, {name}? I got to sixty-two and a cat walked by.", "Every house in Ringhold, all the way round the rings. Will you count them for me?"],
    took: "Oh, thank you! Count every single one, and come tell me. No cats allowed!",
    later: "That's all right. The houses aren't going anywhere. ...I hope.",
    check: "{name}! Did you count the houses?",
    notYet: "No rush! Start at a gate and go all the way round. Watch out for cats.",
    howMany: "Ooh! So how many houses are there?",
    answer: () => cityHouses().length,
    misses: [-6, -3, 4, 7],
    right: "That's it! I KNEW it was more than sixty-two. Thank you, {name}! Here, take this.",
    wrong: "Hmm... that doesn't sound right. Count again? Maybe a cat got you too.",
    reward: { coins: 15, snack: "bakedApple", text: "Wynn gave you 15 glimmers and a warm Baked Apple!" },
    after: "Every house, counted! Now I'm counting lanterns. Don't tell the cat.",
  },
  {
    id: "marlo-streets",
    npc: "ring-folk-7",
    who: "Marlo",
    ask: ["The fountain's in the very middle. Everything in Ringhold points to it.", "How many streets meet at the fountain, {name}? I spin around and lose count. Can you check?"],
    took: "Wonderful! Stand by the fountain and count the streets going out. No spinning!",
    later: "Fine, fine. I'll just keep spinning, then.",
    check: "Back already, {name}? Did you count the streets?",
    notYet: "Stand right by the fountain and turn slowly. Not fast like me!",
    howMany: "So how many streets meet at the fountain?",
    answer: () => RADIALS.length,
    misses: [-2, -1, 1, 2],
    right: "Yes! That's the number! My head feels better already. Here, for your trouble.",
    wrong: "Hmm, are you sure? Go have another look. Slowly!",
    reward: { coins: 10, text: "Marlo gave you 10 glimmers!" },
    after: "All those streets, one fountain. I still spin sometimes. For fun.",
  },
  {
    id: "tamsin-gates",
    npc: "ring-folk-1",
    who: "Tamsin",
    ask: ["I walk the whole ring road every morning. Forty laps! ...Fine. Four.", "Say, {name}, how many big gates does the city wall have? I always walk past them too fast."],
    took: "Thanks! Walk round the wall and count the big gates. Ready, set, go!",
    later: "Okay! I'll go do another lap. Or half a lap.",
    check: "{name}! Did you count the gates in the big wall?",
    notYet: "Walk round the outside of the wall. The gates are the big openings with towers!",
    howMany: "How many big gates?",
    answer: () => GATES.length,
    misses: [-1, 1, 2],
    right: "That's right! I'll wave at each one on my laps now. Here, have a snack for the road!",
    wrong: "Hmm, I don't think so. Walk round once more?",
    reward: { coins: 5, snack: "banana", text: "Tamsin gave you 5 glimmers and a Banana!" },
    after: "Lap number five today! ...Okay, lap number two.",
  },
  {
    id: "cole-oakstead",
    npc: "oak1",
    who: "Cole",
    ask: ["Ahh, Oakstead is small, {name}. Nice and quiet.", "Say, how many houses are there around our well, counting the shop and the farm? I always lose count after my nap. Will you count them for me?"],
    took: "Thanks, {name}. Walk round the square and count every house. Slowly. Like a nap, but walking.",
    later: "Mm. Later is fine. Later is my favourite time.",
    check: "{name}? Did you count the houses?",
    notYet: "Take your time. Start by the well and go round.",
    howMany: "So how many houses?",
    answer: () => HOUSES.filter((h) => (!h.world || h.world === "meadow") && OAKSTEAD_ACTIVE.has(h.id) && !["yours", "keep-hall", "jail", "sum-shrine"].includes(h.id)).length,
    misses: [-2, -1, 1, 2],
    right: "Ah, that's the number. Now I can go back to my nap knowing. Here, a little something for you.",
    wrong: "Hmm, that doesn't sound right. Have another wander round?",
    reward: { coins: 10, snack: "bakedApple", text: "Cole gave you 10 glimmers and a Baked Apple!" },
    after: "All counted. Zzz... oh, sorry. Still here.",
  },
  {
    id: "bramble-scarecrows",
    npc: "bramble",
    who: "Bramble",
    ask: ["My garden keeps losing to crows, {name}.", "Can you count the scarecrows and garden folk out in the fields for me? I want to know if I have enough helpers."],
    took: "Good, good! Look for the folk digging and sweeping in the fields.",
    later: "All right. The crows can wait. They won't, but they can.",
    check: "Well, {name}? Did you count them?",
    notYet: "They're out in the fields, hoeing and sweeping.",
    howMany: "How many helpers are out there?",
    answer: () => FOLK_SITES.length,
    misses: [-2, -1, 1, 2],
    right: "That's all of them! Good eyes, {name}. Take this for your trouble.",
    wrong: "Hmm, I don't think that's it. Go and look again?",
    reward: { coins: 8, snack: "roastMeat", text: "Bramble gave you 8 glimmers and a Roast Meat!" },
    after: "My helpers are all out there. The crows are nervous.",
  },
  {
    id: "wren-littles",
    npc: "wren",
    who: "Wren",
    ask: ["Wipe your feet, {name}! ...Oh, you did. Good.", "The little ones keep tracking mud through the square. Can you count how many tiny people are playing around Oakstead? I need to know how many towels to hang out."],
    took: "Thank you! Look around the square, and by the fences. They're small, they're fast, and they giggle.",
    later: "Fine, fine. The mud can wait. Mud always waits.",
    check: "Well, {name}? Did you count the little ones?",
    notYet: "Look near the fences and the lamp posts. Listen for giggling.",
    howMany: "How many little ones are playing?",
    answer: () => SCENE_KIDS.length,
    misses: [-2, -1, 1, 2],
    right: "That's the number! Three towels it is. Here, for your trouble.",
    wrong: "Hmm, that doesn't sound right. Go and listen for giggling again?",
    reward: { coins: 6, snack: "banana", text: "Wren gave you 6 glimmers and a Banana!" },
    after: "Towels are out. The mud is nervous.",
  },
];

const byNpc = new Map(ERRANDS.map((e) => [e.npc, e]));
export const errandFor = (npc: string) => byNpc.get(npc);
const stage = (e: Errand) => useGame.getState().quests?.[`errand:${e.id}`] ?? 0;

/** Three choices: the answer plus two near misses (never below 1), shuffled. `r` is a 0..1 random source. */
export function errandChoices(answer: number, misses: number[], r: () => number = Math.random): number[] {
  const pool = misses.map((m) => answer + m).filter((n) => n >= 1 && n !== answer);
  const picked: number[] = [];
  while (picked.length < 2 && pool.length) picked.push(pool.splice(Math.floor(r() * pool.length), 1)[0]!);
  const out = [answer, ...picked];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The talk for an errand at its current stage, or null when this person has no errand. */
export function errandTalk(npc: string, hero: string): TalkLine[] | null {
  const e = byNpc.get(npc);
  if (!e) return null;
  const f = (t: string) => t.replaceAll("{name}", hero);
  const L = (text: string, picks?: TalkPick[]): TalkLine => ({ speaker: e.who, text: f(text), picks });
  const st = stage(e);
  if (st >= 2) return [L(e.after)];
  if (st <= 0) {
    const lines = e.ask.map((t) => L(t));
    lines[lines.length - 1]!.picks = [
      { label: "Sure, I'll do it!", act: `errand:${e.id}:take`, say: [L(e.took)] },
      { label: "Maybe later.", say: [L(e.later)] },
    ];
    return lines;
  }
  const n = e.answer();
  const nums = errandChoices(n, e.misses);
  return [
    L(e.check, [
      {
        label: "Yes!",
        say: [
          L(
            e.howMany,
            nums.map((k) => (k === n ? { label: String(k), act: `errand:${e.id}:right`, say: [L(e.right)] } : { label: String(k), say: [L(e.wrong)] })),
          ),
        ],
      },
      { label: "Not yet.", say: [L(e.notYet)] },
    ]),
  ];
}

/** Talk acts from errand picks (chronicle.ts applyTalkAct hands "errand:..." here). Returns a hint line or null. */
export function applyErrandAct(act: string): string | null {
  const [, id, what] = act.split(":");
  const e = ERRANDS.find((q) => q.id === id);
  if (!e) return null;
  const g = useGame.getState();
  if (what === "take") {
    if (stage(e) < 1) g.setQuest(`errand:${e.id}`, 1);
    return null;
  }
  if (what === "right" && stage(e) < 2) {
    g.setQuest(`errand:${e.id}`, 2);
    if (e.reward.coins) g.addCoins(e.reward.coins);
    if (e.reward.snack) g.addPantry(e.reward.snack);
    return e.reward.text;
  }
  return null;
}
