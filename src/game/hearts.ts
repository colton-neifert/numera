/**
 * Run 32 character hearts: for each major villager a personality, a dream and a fear (the writers' bible), and an
 * optional "About you?" pick whose last line remembers how far the hero has come. Canon kept: the Oak, the three
 * jewels, Veyr the remainder, Rook, and the time skip (quests.years >= 3; NUM-59: seven years, after the knockout), after which the villagers talk
 * as people seven years older.
 */
import type { TalkCtx, TalkLine, TalkPick } from "./dialogue";
import { useGame } from "./store";

export type Heart = {
  personality: string;
  dream: string;
  fear: string;
  /** In-voice lines for the pick: who they are, what they want, what scares them. */
  say: (name: string) => string[];
  /** One line that remembers progress (worlds cleared, jewels, Rook, the horse, the years). */
  remember: (p: Progress, name: string) => string;
};

export type Progress = { cleared: number; gems: number; rook: boolean; horse: boolean; years: boolean; songs: number };

export function progressOf(ctx: TalkCtx): Progress {
  const g = ctx.gems ?? {};
  const rook = (useGame.getState().defeated?.meadow ?? []).includes("rook");
  return {
    cleared: ctx.cleared?.length ?? 0,
    gems: [g.emerald, g.ruby, g.sapphire].filter(Boolean).length,
    rook,
    horse: Boolean(ctx.hasHorse),
    years: (ctx.quests?.years ?? 0) >= 3,
    songs: ctx.songs?.length ?? 0,
  };
}

export const HEARTS: Record<string, Heart> = {
  mira: {
    personality: "Patient, dry, counts everything twice",
    dream: "To plant an orchard so big nobody can count it",
    fear: "That the apples keep getting smaller while she is up a ladder",
    say: () => [
      "Me? I count apples so the tree knows somebody is paying attention.",
      "One day I want an orchard too big to count. Then I will just sit in it.",
      "What scares me is the apples getting smaller. I count them every morning before I count anything else.",
    ],
    remember: (p, name) =>
      p.years
        ? `Seven years, ${name}, and the apples are still here. I stopped counting every morning. Only most mornings.`
        : p.gems >= 3
          ? "All three jewels. The apples looked bigger today. I counted them twice to be sure."
          : p.gems > 0
            ? `${p.gems} jewel${p.gems > 1 ? "s" : ""} back. That is a start, and I like starts. They are easy to count.`
            : "You have not brought a jewel home yet. That is fine. Apples take a while too.",
  },
  ash: {
    personality: "Brave, loud, secretly practises being calm",
    dream: "To be the one Oakstead calls first when something goes wrong",
    fear: "Freezing up when it matters, and someone getting hurt because of it",
    say: () => [
      "I train every day. Loud on the outside. I am practising being calm on the inside.",
      "I want to be the one the town calls first. Not the strongest. The first.",
      "The thing I am scared of is freezing. Just standing there while it goes wrong. So I swing until I can't freeze.",
    ],
    remember: (p, name) =>
      p.rook
        ? `You beat Rook, ${name}. I watched from the fence and I did not freeze once. I counted my breathing like you do sums.`
        : p.cleared > 0
          ? "You cleared a whole place out there. Next time tell me before, so I can be scared for you on time."
          : "When you go out the gate, look back once. I will be at the fence pretending I am not watching.",
  },
  nora: {
    personality: "Brisk and kind; remembers every errand",
    dream: "To see the low towns down the river, just once",
    fear: "Being forgotten the way the old house was",
    say: () => [
      "I keep track. Who borrowed the basket, who owes Reed a log. Somebody has to.",
      "I would like to see the low towns, down the river. Just once. Then come straight back and tell everyone they were wrong about them.",
      "I am afraid of being like the house past the south rise. Empty, and nobody even wonders.",
    ],
    remember: (p, name) =>
      p.years
        ? `You still walk my errands seven years on, ${name}. I wrote that down too.`
        : p.horse
          ? "You have a horse now. That means my errands get done twice as fast. I am already thinking of new ones."
          : "You still have not run out of my errands. Good. Neither have I.",
  },
  pip: {
    personality: "Fast, loud, sure every noise is a mystery",
    dream: "To solve a real mystery and have it written on Fern's board",
    fear: "The dark under the stairs (it has a glove in it)",
    say: () => [
      "I am a detective!! I find clues!! Mostly gloves!!",
      "My dream is Fern pinning MY mystery on the board. With my name. Big letters.",
      "I am not scared of anything!! Except under the stairs. Which is normal. Ask anybody.",
    ],
    remember: (p, name) =>
      p.years
        ? `I am taller now, ${name}!! Under the stairs is just a cupboard. I checked. Twice. With a lamp.`
        : p.cleared > 0
          ? "You went somewhere real!! Was there a mystery?? Was there a glove??"
          : "When you go on an adventure can I come?? I will be quiet!! Mostly!!",
  },
  nana: {
    personality: "Warm, practical, never wastes a word or a drop",
    dream: "A full pantry for the whole village in the cold year",
    fear: "A winter when the tonic runs out",
    say: () => [
      "I fill bottles. That is my whole story, and it is a good one.",
      "I would like one year where every shelf in Oakstead is full when the cold comes. Just one.",
      "What I fear is the bottom of the pot. A winter when there is no more to pour.",
    ],
    remember: (p, name) =>
      p.years
        ? `The pond froze this year, ${name}. The shelves held. I let myself sit down for a whole afternoon.`
        : `You are drinking my tonic and coming back, ${name}. That is the only review I need.`,
  },
  gran: {
    personality: "Gentle, stubborn, hides worry inside chores",
    dream: "Everyone home at the same table at least once a year",
    fear: "An empty chair that stays empty",
    say: () => [
      "I keep the soup warm and the lamp lit. Busy hands keep a worried head quiet.",
      "My dream is small. All of us at one table. Bram, Sela, you. Nobody late.",
      "I am afraid of a chair that stays empty. I set them all anyway. Just in case.",
    ],
    remember: (p, name) =>
      p.years
        ? `Seven years, ${name}. Bram can reach the high shelf now. Sela reads to me. Every chair has been full at least once.`
        : p.cleared >= 2
          ? "You keep coming back. Every time you do, I put one less worry in the soup."
          : "Come back for supper. That is not a question. I already counted your bowl.",
  },
  bram: {
    personality: "Says he is not scared, very often",
    dream: "To be a guard on the castle wall",
    fear: "Fangs, snakes and anything that hisses",
    say: () => [
      "I am brave. I say it a lot so it stays true.",
      "When I am big I will guard the castle wall. With a real sword. And a sock. For luck.",
      "Hissing things. I do not like hissing things. That is not scared. That is just correct.",
    ],
    remember: (p, name) =>
      p.years
        ? `I am taller than the fence now, ${name}. I still keep a sock in my pocket. Guards need luck.`
        : p.rook
          ? "You beat Rook! I told everyone I was not scared of Rook. Now it is true!"
          : "If a fang comes while you are out, I will throw the sock. I practise.",
  },
  sela: {
    personality: "Quiet, watchful, the one who stays awake",
    dream: "To draw a map of the whole Vale, every path true",
    fear: "Someone getting lost and the lamp being out",
    say: () => [
      "I watch. I count the far noises so I know which are close.",
      "I want to draw the whole Vale. Every path. True, so nobody ever gets lost.",
      "My fear is someone lost in the dark and our lamp not lit. So I keep it lit.",
    ],
    remember: (p, name) =>
      p.years
        ? `My map has seven years of paths now, ${name}. Yours are the dotted ones. They go everywhere.`
        : p.cleared > 0
          ? `I drew the place you cleared, ${name}. I guessed the corners. Tell me if I am wrong.`
          : "Tell me where you go. I will put it on my map before I forget the way you said it.",
  },
  holt: {
    personality: "Careful, proud, hates a wrong number",
    dream: "A harvest so even it never needs a fifth sack",
    fear: "Being the one who miscounted",
    say: () => [
      "I am a counter. Sacks, rows, seeds. A field you cannot count is a field you cannot trust.",
      "My dream is the even year. Every sack full, every row the same, nobody arguing.",
      "What I fear is being the one who got it wrong. So I count again. And again.",
    ],
    remember: (p, name) =>
      p.years
        ? `Three harvests since you helped, ${name}. All even. Cobb still checks. I let him.`
        : `You helped with my sacks, ${name}. Or you will. Either way I counted you in.`,
  },
  cobb: {
    personality: "Grumbly, loyal, loves fields more than words",
    dream: "To grow a carrot bigger than Holt's",
    fear: "A dry year that empties the rows",
    say: () => [
      "I inspect. I grumble. I would carry Holt's sacks through a storm and complain the whole way.",
      "One day I will grow a carrot bigger than Holt's. He will pretend he does not mind. He will mind.",
      "The dry year. That is the only thing. When the rows crack, so do I.",
    ],
    remember: (p, name) =>
      p.years
        ? `I grew the big carrot, ${name}. Holt measured it twice. He minded. It was wonderful.`
        : p.cleared > 0
          ? "You came back from out there with all your fingers. Good. Fields need fingers."
          : "Jump in my rows if you want. It is science. Probably.",
  },
  flint: {
    personality: "Hot-tempered at the anvil, soft everywhere else",
    dream: "To forge one blade that never needs mending",
    fear: "The forge going cold for good",
    say: () => [
      "I shout at metal. Metal listens. People, I just give extra nails to.",
      "One blade that never needs mending. That is the dream. I will probably never finish it. I like that.",
      "Cold forge. That is my nightmare. A cold forge means nobody needs anything made.",
    ],
    remember: (p, name) =>
      p.cleared >= 2
        ? `That sword has seen ${p.cleared} places now, ${name}. Bring it by. I want to hear what it has hit.`
        : "Keep the edge out of the dirt and it will keep you out of trouble.",
  },
  fern: {
    personality: "Curious, fair, pins every rumour and believes none",
    dream: "A board with every rumour answered",
    fear: "Pinning a lie that hurts someone",
    say: () => [
      "I pin what Oakstead whispers. I do not choose. Choosing is how rumours turn mean.",
      "My dream is a board where every whisper has an answer pinned under it.",
      "I worry I will pin a lie that hurts somebody. So I always pin the other side too.",
    ],
    remember: (p, name) =>
      p.rook
        ? `"${name} beat Rook." I pinned it with three pins. It is the only one nobody argued with.`
        : p.cleared > 0
          ? `People whisper about you now, ${name}. Most of it is nice. I pinned the nice ones higher.`
          : "Nobody whispers about you yet. Give it time. Do something loud.",
  },
};

/** The optional pick, appended to the last line of a villager's talk (only for characters with a heart). */
export function heartPick(id: string, speaker: string, ctx: TalkCtx): TalkPick | null {
  const h = HEARTS[id];
  if (!h) return null;
  const p = progressOf(ctx);
  const say: TalkLine[] = [...h.say(ctx.name), h.remember(p, ctx.name)].map((text) => ({ speaker, text }));
  return { label: "About you?", say };
}

/** Picks force a choice, so a line that had none gets "About you?" plus a plain goodbye. A three-pick menu gets it
 * as a fourth (W/S + A or a tap reach it; the 1-3 number keys cover the original three). */
export function addHeart(npc: { id: string; name: string }, ctx: TalkCtx, lines: TalkLine[]): TalkLine[] {
  const pick = heartPick(npc.id, npc.name, ctx);
  if (!pick || !lines.length) return lines;
  const out = lines.slice();
  const host = { ...out[out.length - 1]! };
  const had = host.picks ?? [];
  if (had.length >= 4 || had.some((x) => x.label === pick.label)) return lines;
  host.picks = had.length ? [...had, pick] : [pick, { label: "See you.", say: [{ speaker: npc.name, text: `See you, ${ctx.name}.` }] }];
  out[out.length - 1] = host;
  return out;
}
