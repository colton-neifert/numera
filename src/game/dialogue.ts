import { townVillagerById } from "./world3d/newTownFolk";
import { enemiesOn } from "./foesSwitch";
import { flagManWorld, KNEE_FLAGMAN_ID, KNEE_JOIN_ACT, KNEE_DECLINE_ACT } from "./world3d/kneeBallActs";
import { FRIEND_ACT_ACCEPT, FRIEND_ACT_DECLINE, FRIEND_HOME, FRIEND_ID, FRIEND_NAME, friendStageFromQuests } from "./world3d/bestFriendRules";
import { flagManPickupPick, withPickupPicks } from "./world3d/kneePickup"; // NUM-230
import { canJoinTournament, hourOf, nextTournamentWords } from "./world3d/kneeTournament";
import { folkById, folkLines } from "./world3d/folkSites";
import { ambushLines, isAmbushId } from "./world3d/malverakAmbush104";
import type { WorldId } from "./types";
import type { HumanLook } from "./world3d/actors";
import { live, gameClock } from "./world3d/live";
import { FARMER_AT } from "./world3d/cornMazeRules";
import { inVillage } from "./world3d/village";
import { houseLive } from "./world3d/house";
import { oakMoveNpc, OAK_HOUSE_AT } from "./world3d/oakHill";
import { vWorld, WELL_AT, TREE_HOME, POND, RIDE_AT } from "./world3d/field";
import { JUNIPER_AT, DRAIN_QUEST, DRAIN_CINE_QUEST } from "./world3d/lakeLever";
import { hushLogCleared, seenCave, seenHush, seenVeil } from "./world3d/hidden";
import { quietKept } from "./world3d/quietFlag";
import { useGame } from "./store";
import { weaveLife } from "./chronicle";
import { sfx } from "./audio";
import { addHeart } from "./hearts";
import { distinctLooks } from "./outfits";
import { GARROW_AT } from "./world3d/waystoneShape";
import { craterTurn, marshRevealed } from "./order";
import { nextTemple, TEMPLE_NAME, TEMPLE_WHERE } from "./templePlan";
import { tagMood, type Mood } from "./babble";
import { sceneNpcs } from "./sceneFolk";
import { errandTalk } from "./errands";
import { hasLearnedSpin } from "./hurricaneSpin";
import { gameDay, remarkNow, tibbyLines, wimLines, talkTurn } from "./villagerTalk";

export type TalkPick = { label: string; say: TalkLine[]; act?: string };
/** Run 430: `mood` sets the babble chunk for the line (babble.ts); unset lines get a mood from their words. */
export type TalkLine = { speaker: string; text: string; picks?: TalkPick[]; mood?: Mood };

export type NpcDef = {
  id: string;
  name: string;
  world: WorldId;
  x: number;
  z: number;
  facing: number;
  look?: HumanLook;
  kind?: "person" | "sign" | "stone" | "well" | "note";
  chore?: "pick";
  indoor?: string;
  kid?: boolean;
  stay?: boolean;
  worldAt?: boolean;
  /** Run 551 RUNNERS: runs (real running stride) instead of strolling. */
  runs?: boolean;
  /** Run 551 RUNNERS: a closed loop of points this villager runs round (actors N64Person stroll). */
  route?: { x: number; z: number }[];
  lines: (ctx: TalkCtx) => TalkLine[];
};

export type TalkCtx = {
  name: string;
  cleared: WorldId[];
  met: string[];
  hasOcarina?: boolean;
  hasHorse?: boolean;
  songs?: string[];
  coins?: number;
  coinsMax?: number;
  quests?: Record<string, number>;
  mushrooms?: number;
  wood?: number;
  rocks?: number;
  gems?: { emerald?: boolean; ruby?: boolean; sapphire?: boolean };
  hour?: number;
};

function L(tunic: string, sash: string, extra: Partial<HumanLook> = {}): HumanLook {
  const overalls = extra.kit === "overalls";
  const dress = !overalls && Boolean(extra.longHair || extra.kit === "dress" || extra.kit === "pinafore");
  return {
    tunic,
    sash,
    hair: extra.hair ?? "#4a3220",
    skin: extra.skin ?? "#c49674",
    boots: extra.boots ?? "#3a2820",
    pants: extra.pants ?? (dress ? tunic : overalls ? "#3a5478" : "#3a5a88"),
    mouth: extra.mouth ?? "smile",
    blush: extra.blush ?? "#e8a090",
    ...extra,
  };
}

function missMira(who: string, name: string): TalkLine | null {
  if (!live.miraUp) return null;
  const bits: Record<string, string> = {
    // NUM-141 (Kal t1901u): these used to be about Mira up in the apple tree, so every villager kept saying it.
    // Now each one opens with a line about themselves, their work, or the player.
    Tallow: `Hi, ${name}!! Want to play hide and seek?? I am the best hider in Oakstead!!`,
    Nora: `Fresh bread is cooling, ${name}. Come smell it if you like.`,
    Wren: `${name}. Wipe your feet. The floor is clean.`,
    Cole: `Oakstead is small, ${name}. Sit a while if you like.`,
    Tess: `Want to play skip, ${name}?? I can jump really far!!`,
    Oat: `The mill turns all day, ${name}. I keep the grain.`,
    Nell: `Good day, ${name}. The path is quiet, and I like it that way.`,
    Reed: `Wood for the fire, ${name}. I split it myself.`,
    Holt: `The rows are growing well, ${name}. The dirt is soft today.`,
    Willow: `Hello, ${name}. I sit here and watch the path go by.`,
    Cobb: `I counted the crates twice, ${name}. Twenty-two. I like even numbers.`,
    Brin: `The top bunk is mine, ${name}!! Want to see it?`,
    Pell: `Stew is ready, ${name}. Come sit at the long table.`,
    Posy: `Hi, ${name}!! Nana says I can play outside today!!`,
    Nana: `Hello, dear ${name}. I saved you a warm bowl of stew.`,
    Tuck: `Bags! I make the bags, ${name}. Want to see a big one?`,
    Miller: `The mill keeps the sacks even, ${name}. I count every one.`,
    Lila: `Welcome, ${name}. There is a room here if you need to rest.`,
    Gil: `Hello, ${name}. The landing is a good place to watch the village.`,
    Mae: `The hall is open, ${name}. Come in and warm up if you like.`,
    Ash: `Ready to train, ${name}? Swing three times, then hold for a big spin.`,
    Pax: `The well water is cold today, ${name}. I just drew a bucket.`,
    Flint: `The anvil is hot, ${name}. I am shaping something new.`,
    Bramble: `The dirt is good this season, ${name}. My rows are nice and neat.`,
    Fern: `The board has news today, ${name}. Read it if you like.`,
    Finn: `The pond is calm today, ${name}. Sit on the dock if you want.`,
  };
  const text = bits[who];
  return text ? { speaker: who, text } : null;
}

function noticeHorse(who: string, name: string): TalkLine | null {
  if (!live.mounted) return null;
  const horse = useGame.getState().horseName || "your horse";
  const bits: Record<string, string> = {
    Tallow: `${horse} is SO tall!! Can I sit too??`,
    Nora: `Wipe her hooves before the bread, ${name}. She’s a beauty though.`,
    Wren: `${name}. A horse in town. Mind the children. Mind the pies.`,
    Cole: `${horse} has kind eyes. Sit. She can graze.`,
    Tess: `A HORSE!! A REAL HORSE!! Hi ${horse}!!`,
    Oat: `The mill path is narrow. ${horse} still looks proud.`,
    Nell: `I used to ride. Then I didn’t. She looks fast.`,
    Reed: `Wood for the fire. Hay for ${horse}. Fair trade.`,
    Holt: `${horse} will pack the rows if you let her. I like her anyway.`,
    Willow: `Even the trees watch ${horse}. I am watching too.`,
    Cobb: `${horse}’s steps are even. I respect even steps.`,
    Brin: `Can ${horse} jump the bunk?? Tess said no.`,
    Pell: `${horse} may not come in. I will bring carrots out.`,
    Posy: `Horse!! Horse!! Nana look!!`,
    Nana: `A good animal, ${name}. Speak soft and she will listen.`,
    Tuck: `${horse} would muss the wool. Still, what a coat.`,
    Miller: `Keep ${horse} off the grain. She may have an apple later.`,
    Lila: `The inn has a rail. ${horse} can wait. You can eat.`,
    Gil: `${horse} fills the landing. I will make room.`,
    Mae: `A horse in the hall. The hall can take it.`,
    Ash: `${horse} is honest. Ride her like you mean it, ${name}.`,
    Pax: `${horse} drinks from the well if I let her. I let her.`,
    Flint: `${horse} has good iron in her shoes. I can hear it.`,
    Bramble: `${horse} will pack the rows if you let her. I like her anyway.`,
    Fern: `${horse} cannot read. I will read the board for her.`,
    Finn: `${horse} will not fit on the dock. She can drink from the pond.`,
    Mira: `${horse} can have an apple. I have extras in the leaves.`,
    Cairn: `Crownward sees many horses. Yours still turns heads.`,
    Holm: `${horse} has good feet. The north road will like her.`,
  };
  const text = bits[who];
  return text ? { speaker: who, text } : { speaker: who, text: `${horse} is a fine one, ${name}.` };
}

function thanksRook(who: string, name: string, id: string): TalkLine | null {
  if (!live.rookThanks) return null;
  if (live.rookThanked[id]) return null;
  const bits: Record<string, string> = {
    Ash: `${name}. We stood together. Thank you for counting me in.`,
    Nora: `You stopped him, ${name}. I hid in the bread. Thank you.`,
    Wren: `${name}. You stood when we ran. Oakstead thanks you.`,
    Cole: `Rook was a house with a sword. You made him a man again. Thank you.`,
    Tess: `You beat the big scary Rook!! Thank you thank you!!`,
    Oat: `The mill still turns. We came back because of you. Thank you.`,
    Nell: `I bolted the door. Then I heard him fall. Thank you.`,
    Reed: `We ran. You did not. Oakstead owes you.`,
    Holt: `I left my rows. You kept them. Thank you.`,
    Willow: `Even I ran, ${name}. You did not. Thank you.`,
    Cobb: `I was inspecting the west path. At speed. Thank you.`,
    Brin: `I ran with Tess. You stayed. Thank you.`,
    Pell: `The long table was empty. Now it is not. Thank you.`,
    Posy: `Nana pulled me. You fought him. Thank you!!`,
    Nana: `I took the children. You took Rook. Bless you.`,
    Tuck: `I dropped a stitch and ran. Thank you for the quiet.`,
    Miller: `The mill hid me. You did the work. Thank you.`,
    Lila: `The inn emptied. You filled the night with something better. Thank you.`,
    Gil: `I locked the landing. Thank you for opening the morning.`,
    Mae: `I hid in the hall. Thank you.`,
    Lark: `The clock kept counting while we ran. Thank you.`,
    Pax: `The well was a bad hiding place. Thank you anyway.`,
    Flint: `I hid behind the anvil. You did the work. Thank you.`,
    Bramble: `I left my rows. You kept them. Thank you.`,
    Fern: `I pinned a notice and ran. You stayed. Thank you.`,
    Finn: `I hid under the dock. You did not. Thank you.`,
    Mira: `${name}. I came down. I ran. You stayed. Thank you.`,
    Cairn: `Crownward emptied. You put him down. The city thanks you.`,
    Holm: `I held the north gate. You held Rook. Thank you.`,
  };
  const text = bits[who];
  return text ? { speaker: who, text } : { speaker: who, text: `${name}. You put Rook down. Thank you.` };
}

const NPCS_RAW: NpcDef[] = [
  {
    id: "oak-note",
    name: "Pinned note",
    world: "meadow",
    x: -8,
    z: -70,
    facing: 0,
    kind: "note",
    lines: () => [
      { speaker: "Note", text: "Ash at the paddock will put a blade in your hand. Or walk the keep road — a lone cedar, a chest, a count of rings." },
    ],
  },
  {
    id: "mira",
    name: "Mira",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: west lawn by the apples, facing the square (worldAt).
    worldAt: true,
    x: -18.5,
    z: -92.0,
    facing: 0.55,
    chore: "pick",
    look: L("#8a4a58", "#d4a060", { hair: "#6a3220", hairStyle: "braid", longHair: true, kit: "pinafore", shirt: "#f0e2d0", pants: "#6a3840", scarf: "#c45c58", prop: "basket", lashes: "long", mouth: "smile", build: "slim", size: 1.02, nose: "pointy", face: "fine", eyes: "#3d6a38", eyeShape: "round", skin: "#e8c4a0", boots: "#4a2a20" }),
    lines: ({ name }) => [
      {
        speaker: "Mira",
        text: `${name}! I'm up the ladder, counting apples for market.`,
        picks: [
          {
            label: "I'll wait.",
            say: [
              { speaker: "Mira", text: "Good. I will come down when the basket is full." },
              { speaker: "Mira", text: "Take one now if you like. Hearts like apples." },
            ],
          },
          {
            label: "Come down?",
            say: [
              { speaker: "Mira", text: "Soon. One more branch, then I am done." },
              { speaker: "Mira", text: "Here. An apple so you do not stand there empty-handed." },
            ],
          },
          {
            label: "Can I have an apple?",
            say: [
              { speaker: "Mira", text: "Yes. Catch. If you miss, the grass eats it and I pretend I did not see." },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "tallow",
    name: "Tallow",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: on the green, facing the well/square (worldAt).
    worldAt: true,
    x: 3.2,
    z: -104.5,
    facing: 0.15,
    kid: true,
    look: L("#2a6a68", "#c9a227", { hair: "#a85a28", hairStyle: "messy", kit: "vest", shirt: "#efe0c4", pants: "#3a4a48", mouth: "smile", build: "slim", size: 0.96, nose: "button", face: "round", eyes: "#3d6a38", eyeShape: "wide", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name }) => [
      {
        speaker: "Tallow",
        text: `${name}!! Hide and seek!! I hide three times. You find me!!`,
        picks: [
          {
            label: "I'll find you!",
            say: [
              { speaker: "Tallow", text: "NO PEEKING!! I am going to be so hidden you will think I am a bush!!" },
              { speaker: "Tallow", text: "The basket is by the west drain. That is hiding. Nora says it is losing. She is wrong." },
              { speaker: "Tallow", text: "Ash trains by the horse!! He has a real sword. He said I am too small. I am NOT too small!!" },
            ],
          },
          {
            label: "I'm too busy.",
            say: [
              { speaker: "Tallow", text: "Busy is a grown-up word. Fine. I will hide anyway. If you trip on me that still counts." },
            ],
          },
          {
            label: "Hide where?",
            say: [
              { speaker: "Tallow", text: "I cannot TELL you. That is the whole game. Maybe a barrel. Maybe not. I am a genius." },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "nora",
    name: "Nora",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: by the well, facing the square (worldAt).
    worldAt: true,
    x: -2.2,
    z: -88.5,
    facing: 3.05,
    look: L("#8a4030", "#e8dcc4", { hair: "#5a3a22", hairStyle: "bun", kit: "apron", apron: "#efe6d4", shirt: "#f2e6d0", pants: "#5a3a30", kerchief: "#c45c48", prop: "bread", mouth: "smile", build: "heavy", size: 0.96, wide: 1.14, nose: "wide", face: "round", eyes: "#b07a30", eyeShape: "round", skin: "#e0b090", boots: "#4a2a18" }),
    lines: ({ name, hasOcarina, songs, quests }) => {
      const q = quests?.["nora-basket"] ?? 0;
      if (q >= 2) {
        const lines: TalkLine[] = [
          { speaker: "Nora", text: `${name}. You brought the basket. I remember who walks my errands.` },
          { speaker: "Nora", text: "Reed’s log is the same water, toward the trees. It belongs across, not beside. Two banks. One stick." },
        ];
        if (hasOcarina && !(songs ?? []).includes("loaf")) {
          lines.push({ speaker: "Nora", text: "D, A, F, S, D, G, D, A. A little rise, then it sits. That’s Loaf’s Rest." });
        }
        return lines;
      }
      if (q === 1) {
        if (!live.smashed.norathanks) {
          live.smashed.norathanks = true;
          const g = useGame.getState();
          g.setQuest("nora-basket", 2);
          g.healAll();
          sfx.heal();
        }
        return [
          { speaker: "Nora", text: `There it is. Sit. Eat. Your hearts are full, ${name}.` },
          { speaker: "Nora", text: "The brook toward the trees still has Reed’s log in the grass. Walk it until it lies across." },
        ];
      }
      if (hasOcarina && !(songs ?? []).includes("loaf")) {
        return [
          { speaker: "Nora", text: `Oh, ${name}, dear! Come smell this. A loaf has a song, if you listen while it cools.`, mood: "happy" },
          { speaker: "Nora", text: "D, A, F, S, D, G, D, A. A little rise, then it sits. That’s Loaf’s Rest." },
          { speaker: "Nora", text: "Tallow left the morning basket by the west drain. Bring it if you see it. I will not send him." },
        ];
      }
      return [
        { speaker: "Nora", text: `${name}. Tallow left the morning basket by the west drain. Bring it if you see it.` },
        { speaker: "Nora", text: "I will not send him. He will turn a basket into a game. Cobb still walks Holt’s rows after dark. I bake. I notice." },
      ];
    },
  },
  {
    id: "pip",
    name: "Posy",
    world: "meadow",
    x: -24,
    z: -66,
    facing: 2.4,
    kid: true,
    indoor: "home",
    look: L("#c48aa0", "#e8c878", { hair: "#c4a05a", hairStyle: "pony", longHair: true, kit: "dress", shirt: "#f0e4d4", pants: "#c48aa0", kerchief: "#e8a0b0", prop: "lamb", lashes: "long", mouth: "smile", build: "slim", size: 0.94, nose: "button", face: "round", eyes: "#6aa0c8", eyeShape: "wide", skin: "#f0c8a8", boots: "#6a4a30" }),
    lines: ({ name }) => {
      const lines = [
        { speaker: "Posy", text: `${name}!! This is my house!! Nana’s is the other warm one!!` },
        { speaker: "Posy", text: "Numeria Castle is huge!! Nana says there's a secret trap door right in the middle of its floor that only opens with three jewels!!" },
      ];
      if (quietKept()) {
        lines.push({
          speaker: "Posy",
          text: "The bell rang and nobody was there!! Nana said wind. Wind does not leave a glove.",
        });
      }
      return lines;
    },
  },
  {
    id: "nana",
    name: "Nana",
    world: "meadow",
    x: 24,
    z: -66,
    facing: 0.4,
    indoor: "cabin",
    look: L("#5a2a48", "#b0a070", { hair: "#c8c4b8", hairStyle: "greybun", kit: "cape", shirt: "#e6d0c8", pants: "#3a2030", prop: "stick", elder: true, stoop: 0.18, mouth: "smile", build: "slim", size: 0.93, nose: "hook", face: "long", eyes: "#6a7080", eyeShape: "narrow", skin: "#e8c4a8", boots: "#3a3028" }),
    lines: ({ name, quests, coins }) => {
      const tonic = quests?.tonic ?? 0;
      if (tonic >= 2) {
        return [
          { speaker: "Nana", text: `You still have a sip, ${name}. Drink it from your pack when the hearts look thin.` },
          {
            speaker: "Nana",
            text: quietKept()
              ? "Ten glimmers when the bottle is empty. And if you found a glove, leave it. He rings once and never stays for supper."
              : "Ten glimmers when the bottle is empty. I boil it again.",
          },
        ];
      }
      if (tonic === 1) {
        if ((coins ?? 0) >= 10) {
          return [
            { speaker: "Nana", text: `Empty already, ${name}. Ten glimmers. I fill it.` },
            { speaker: "Nana", text: "Hearts come all the way back. That is the special thing." },
          ];
        }
        return [
          { speaker: "Nana", text: `The bottle is empty, ${name}. Come back with ten glimmers.` },
          { speaker: "Nana", text: "I do not boil it for free twice." },
          ...(quietKept()
            ? [{ speaker: "Nana", text: "If you found a glove, leave it where it was. He will want it next year. He always does." }]
            : []),
        ];
      }
      return [
        ...(quietKept()
          ? [{ speaker: "Nana", text: "If you found a glove, leave it where it was. He will want it next year. He always does." }]
          : []),
        {
          speaker: "Nana",
          text: `Come in when you like, ${name}. I boiled something special.`,
          picks: [
            {
              label: "Thank you.",
              say: [
                { speaker: "Nana", text: "A long drink. Hearts come all the way back. The first bottle is yours." },
                { speaker: "Nana", text: "Ten glimmers when it’s empty. I boil it again." },
              ],
            },
            {
              label: "What does it do?",
              say: [
                { speaker: "Nana", text: "Every heart fills. Not a sip. All of them. That is the special thing." },
                { speaker: "Nana", text: "The first bottle is yours. Ten glimmers when it’s empty." },
              ],
            },
            {
              label: "I'll save it.",
              say: [
                { speaker: "Nana", text: "Good. Heroes who save a drink live longer. Drink it from your pack when the hearts look thin." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "gran",
    name: "Gran",
    world: "meadow",
    x: TREE_HOME.x + 3.25,
    z: TREE_HOME.z - 2.55,
    facing: 2.6,
    indoor: "yours",
    look: L("#7a5a48", "#c4a060", { hair: "#ddd4c4", hairStyle: "bun", kit: "sweater", shirt: "#f0e4d4", pants: "#6a3a28", shawl: "#c45c48", kerchief: "#d8b090", mouth: "smile", elder: true, stoop: 0, build: "heavy", size: 0.97, wide: 1.18, nose: "button", face: "round", eyes: "#5a3a22", eyeShape: "round", skin: "#e8c0a0", boots: "#3a2820" }),
    lines: ({ name, quests, hasHorse, gems, hour }) => {
      if (live.homecoming) {
        live.homecoming = false;
        return [
          { speaker: "Gran", text: `There you are, ${name}. I kept the soup. I kept the lamp. I kept pretending I was not counting the road.` },
          { speaker: "Gran", text: "Sit. Then go again if you want. Coming back is the brave part." },
        ];
      }
      if (live.smashed.blanket) {
        return [
          { speaker: "Gran", text: `The blanket was enough, ${name}. I heard you. I did not have to look.` },
          { speaker: "Gran", text: "Old people pretend to sleep so children can be kind." },
        ];
      }
      if (live.smashed.pondkid) {
        return [
          { speaker: "Gran", text: `I heard. You pulled someone out of the pond, ${name}.` },
          { speaker: "Gran", text: "That is the job. Not the lizard. The pond. The person. Then soup." },
        ];
      }
      if (live.smashed.memorial || live.smashed.memflower) {
        return [
          { speaker: "Gran", text: `Oat liked the mill. Reed liked names. They went in a box anyway.` },
          { speaker: "Gran", text: "We still say them. That is how a vale keeps people." },
        ];
      }
      if ((hour ?? 12) >= 20 || (hour ?? 12) < 5) {
        return [
          { speaker: "Gran", text: `The lamp is on, ${name}. I leave it on so the tree is a star.` },
          { speaker: "Gran", text: "Bram is brave about watching. Sela is quiet about being scared. I am both. Come home when the vale is too big." },
        ];
      }
      if (live.rainT > 0.2) {
        return [
          { speaker: "Gran", text: `Rain, ${name}. The vale is washing its face. Sit until it is done.` },
          { speaker: "Gran", text: "Wet heroes still get soup." },
        ];
      }
      if (hasHorse) {
        return [
          { speaker: "Gran", text: `That horse ate two pears, ${name}. I am choosing to find it funny.` },
          { speaker: "Gran", text: "Ride far. Come back. That is the whole job." },
        ];
      }
      if (gems?.emerald || gems?.ruby || gems?.sapphire) {
        return [
          { speaker: "Gran", text: `You brought light home, ${name}. I saw it on the shelf. It does not fix the hissing. It helps me sleep anyway.` },
          { speaker: "Gran", text: "The vale is still loud. Soup is still soup. You are still you." },
        ];
      }
      if ((quests?.granTalk ?? 0) >= 1) {
        return [
          { speaker: "Gran", text: `Come home when the vale is too big, ${name}. The kettle is on.` },
          { speaker: "Gran", text: "Bram will try to follow. Sela will try to pack a rock. I will try to pretend I am not watching the road." },
        ];
      }
      return [
        {
          speaker: "Gran",
          text: `There you are, ${name}. Eat. Then go. The vale is loud tonight.`,
          picks: [
            {
              label: "I'll eat first.",
              say: [
                { speaker: "Gran", text: "Good. Soup first. Heroes who skip soup get thin." },
                { speaker: "Gran", text: "I heard hissing under the hill. Do not go in a box if a lizard asks you to. Come back for soup." },
              ],
            },
            {
              label: "I'll go now.",
              say: [
                { speaker: "Gran", text: "Then take a heel of bread. And come back before the lamp goes out." },
                { speaker: "Gran", text: "Bram will try to follow. Sela will try to pack a rock. I will try to pretend I am not watching the road." },
              ],
            },
            {
              label: "What hissing?",
              say: [
                { speaker: "Gran", text: "Under the hill. It is a lizard with opinions. You have a stick and a head. Use the head first." },
                { speaker: "Gran", text: "Do not go in a box if it asks you to. Come back for soup." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "bram",
    name: "Bram",
    world: "meadow",
    x: TREE_HOME.x - 3.55,
    z: TREE_HOME.z + 0.45,
    facing: 0.4,
    indoor: "yours",
    kid: true,
    look: L("#3a6a40", "#b8963a", { hair: "#2a1a12", hairStyle: "short", kit: "suspenders", shirt: "#e8dcc4", pants: "#2a3a30", mouth: "smile", build: "stocky", size: 0.98, nose: "line", face: "square", eyes: "#5a3a22", eyeShape: "keen", skin: "#d4a07a", boots: "#3a2820" }),
    lines: ({ name, hasHorse }) => {
      if (live.night) {
        return [
          { speaker: "Bram", text: `${name}. I am not scared. I am just sitting this close to Gran for no reason.` },
          { speaker: "Bram", text: "If a fang comes I will throw a sock. I put one on the branch. In case." },
        ];
      }
      if (live.smashed.findbram) {
        return [
          { speaker: "Bram", text: `You found me, ${name}. I was bark. I was very good bark.` },
          { speaker: "Bram", text: "Next time I will hide in the cellar. There is a cough down there. I am not going first." },
        ];
      }
      if (hasHorse) {
        return [
          { speaker: "Bram", text: `${name}!! The horse!! Put me on it!! I will hold the stick and look scary!!` },
          { speaker: "Bram", text: "If you leave without me I will still watch from the branch. I am very brave about watching." },
        ];
      }
      return [
        {
          speaker: "Bram",
          text: `${name}!! Take me!! I can carry the stick!! I practiced on Gran’s chair!!`,
          picks: [
            {
              label: "You can come.",
              say: [
                { speaker: "Bram", text: "YES. I will put on two socks. One for wearing. One for throwing at fangs." },
                { speaker: "Bram", text: "Gran says no. I am coming in my head. That still counts." },
              ],
            },
            {
              label: "Watch the tree.",
              say: [
                { speaker: "Bram", text: "Fine. I will watch from the branch. If a fang comes I will throw a sock." },
                { speaker: "Bram", text: "I am very brave about watching." },
              ],
            },
            {
              label: "Throw the sock.",
              say: [
                { speaker: "Bram", text: "I already put one on the branch. In case. It is my best sock. The fang should be scared." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "sela",
    name: "Sela",
    world: "meadow",
    x: TREE_HOME.x + 3.45,
    z: TREE_HOME.z + 1.85,
    facing: 3.4,
    indoor: "yours",
    kid: true,
    look: L("#c45c70", "#e8c878", { hair: "#d4a878", hairStyle: "long", longHair: true, kit: "dress", shirt: "#f4e8dc", pants: "#c45c70", prop: "flowers", lashes: "long", mouth: "smile", build: "slim", size: 1.04, nose: "round", face: "fine", eyes: "#6b6a32", eyeShape: "round", skin: "#f0c8a8", boots: "#6a4a30" }),
    lines: ({ name }) => {
      if (live.night) {
        return [
          { speaker: "Sela", text: `The hissing is far, ${name}. I counted. Far is still a kind of close.` },
          { speaker: "Sela", text: "If you get lost, look for our tree. The lamp will be on. I will be the one who is not asleep." },
        ];
      }
      if (live.smashed.selaflower) {
        return [
          { speaker: "Sela", text: `Two flowers now, ${name}. One smooshed. One from you. The cup is full.` },
          { speaker: "Sela", text: "I will not pack a rock. I will pack the cup. Gran said no." },
        ];
      }
      if (live.smashed.givesela) {
        return [
          { speaker: "Sela", text: `I still have what you gave me, ${name}. It is in the box under my bed.` },
          { speaker: "Sela", text: "If you get lost, look for our tree. The lamp will be on." },
        ];
      }
      return [
        {
          speaker: "Sela",
          text: `I made you a flower, ${name}. It is a bit smooshed. It still counts.`,
          picks: [
            {
              label: "It's pretty.",
              say: [
                { speaker: "Sela", text: "I know. I picked the least smooshed one. The cup on the bench is for it if you get tired of holding it." },
                { speaker: "Sela", text: "If you get lost, look for our tree. The house is on the long arm. We will have the lamp on." },
              ],
            },
            {
              label: "I'll keep it safe.",
              say: [
                { speaker: "Sela", text: "Put it in a pocket that does not have rocks. Rocks win. Flowers lose. I have tested this." },
                { speaker: "Sela", text: "If you get lost, look for our tree. The lamp will be on. I will be the one who is not asleep." },
              ],
            },
            {
              label: "I'll look for the lamp.",
              say: [
                { speaker: "Sela", text: "Good. The house is on the long arm. Far is still a kind of close if the lamp is on." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "pell",
    name: "Pell",
    world: "meadow",
    x: 32,
    z: -112,
    facing: 0,
    look: L("#7a3a28", "#c4a060", { hair: "#9a9080", hairStyle: "wavy", kit: "coat", shirt: "#c8a070", pants: "#4a2a20", hat: "wide", beard: true, mustache: true, mouth: "smile", build: "stocky", size: 1.06, wide: 1.08, nose: "wide", face: "square", eyes: "#5a3a22", eyeShape: "narrow", skin: "#d4a07a", boots: "#3a2418" }),
    lines: ({ name, quests, met }) => {
      const told = (quests?.["arc:family"] ?? 0) >= 1;
      const knows = (met ?? []).includes("hester");
      const lines: TalkLine[] = [
        {
          speaker: "Pell",
          text: told
            ? `${name}. The bowls stay. The heel of the loaf is for the child, not for the road.`
            : `${name}. How many for? Two, four, or six. The long table takes all of Oakstead.`,
        },
      ];
      if (knows && !told) {
        lines.push({
          speaker: "Pell",
          text: "A woman asked the way to a lake that is not on Fern's board. I still have her bowls. I was not sure she was real.",
          picks: [
            {
              label: "She's at the still water.",
              act: "family-tell",
              say: [
                { speaker: "Pell", text: "Then the bowls are not lost. They are waiting, which is a better job." },
                { speaker: "Pell", text: "Tell her the stew is the same. Tell the little one the heel is hers. This is for the walk. It is bread money, not a prize." },
              ],
            },
            {
              label: "Keep the bowls a while.",
              say: [{ speaker: "Pell", text: "I can do that. Shelves are patient. I am almost patient." }],
            },
          ],
        });
      } else {
        lines.push({ speaker: "Pell", text: "Write a friend if you want company. I count plates. Then I count them again." });
      }
      return lines;
    },
  },
  {
    id: "cobb",
    name: "Cobb",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: counting sacks near the farm pad (worldAt).
    worldAt: true,
    x: 42.5,
    z: -95.5,
    facing: 2.8,
    look: L("#2a3a5a", "#c9a227", { hair: "#d8d0c0", hairStyle: "parted", kit: "scholar", shirt: "#efe8dc", pants: "#2a3048", glasses: true, prop: "book", mouth: "smile", build: "tall", size: 1.12, nose: "hook", face: "long", eyes: "#4a5870", eyeShape: "keen", skin: "#e8c4a0", boots: "#3a3028" }), // Run 148 VILLAGE_COLOR (was #efe6d4)
    lines: ({ name, quests }) => {
      const four = (quests?.["holt-four"] ?? 0) >= 1;
      const done = (quests?.["arc:sack"] ?? 0) >= 3;
      if (four && !done && !live.smashed.cobbfour) {
        live.smashed.cobbfour = true;
        const g = useGame.getState();
        g.setQuest("arc:sack", 3);
        g.addCoins(12);
        sfx.secretFound();
      }
      if (four || done) {
        return [
          { speaker: "Cobb", text: `${name}. Holt's four is four. I wrote it that way. The row can stop being a worry.` },
          { speaker: "Cobb", text: "Tell him I was not angry. I was counting because counting is how I love a field. Twelve coins for the walk. Don't tell him I was frightened." },
        ];
      }
      return [
        { speaker: "Cobb", text: `${name}. I inspect. That’s all. Carrots grow if you jump. That’s science.` },
        { speaker: "Cobb", text: "Three sacks and a gap. A gap is not a sack. If Holt has four, put four on the pale stone. I will not count air." },
      ];
    },
  },
  {
    id: "holt",
    name: "Holt",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: by Bramble's farm gate, facing the yard (worldAt).
    worldAt: true,
    x: 38.8,
    z: -94.2,
    facing: 3.4,
    look: L("#4a5a30", "#a88830", { hair: "#3a2418", hairStyle: "short", kit: "overalls", shirt: "#c4a060", pants: "#3a4a28", hat: "beret", prop: "pitchfork", beard: true, mouth: "smile", build: "heavy", size: 1.08, wide: 1.14, nose: "wide", face: "square", eyes: "#4a7a48", eyeShape: "round", skin: "#c49670", boots: "#3a2820" }), // Run 148 VILLAGE_COLOR (was #efe6d4)
    lines: ({ name, quests }) => {
      const four = (quests?.["holt-four"] ?? 0) >= 1;
      if (four) {
        return [
          { speaker: "Holt", text: `${name}. Four sacks. The pale stone is full. Tell Cobb before he invents a fifth.` },
          {
            speaker: "Holt",
            text:
              (quests?.ash ?? 0) >= 5
                ? "You and Ash dropped that west brute. The rows heard the swing."
                : "A man camps in the rock gap by the old north road. Old stone in there too. Fire, he says.",
          },
        ];
      }
      return [
        { speaker: "Holt", text: `${name}. Four sacks. I can see three. The fourth is in the grass west of Bramble's rows.` },
        { speaker: "Holt", text: "Walk it onto the pale stone. Cobb counts a gap as extra. Four is four. Not five." },
        { speaker: "Holt", text: "My grandfather swore a road left the west hill. I walked the grass. There is no road." },
      ];
    },
  },
  {
    id: "oak0",
    name: "Wren",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: front of Wren's cottage, facing the square (worldAt).
    worldAt: true,
    x: -10.9,
    z: -97.2,
    facing: -0.75,
    look: L("#5a4a38", "#c4a060", { hair: "#2a1a12", hairStyle: "bun", kit: "overalls", shirt: "#e8d0b8", pants: "#3a4a40", mouth: "smile", build: "slim", size: 0.98, nose: "pointy", face: "fine", eyes: "#8a5a28", eyeShape: "round", lashes: "long", skin: "#e0b090", boots: "#3a2820" }), // Run 148 VILLAGE_COLOR (was #efe6d4)
    lines: ({ name, cleared }) => [
      { speaker: "Wren", text: `${name}. Wipe your feet.` },
      // Brief 20 phase 2: the rumor points at the NEXT jewel temple only (Fire, then Water, then Forest).
      {
        speaker: "Wren",
        text: !cleared.includes("crater")
          ? "There's a man camping in the rock gap by the castle road gate. Old stone in there too. Someone with a stick should go see."
          : !cleared.includes("marsh")
            ? "The village pond has been swirling since this morning. Round and round. There is a blue light standing over it."
            : "The roots in Mossy Hollow moved. Past the home wood, south through the hollow log. I heard them creak.",
      },
      { speaker: "Wren", text: "My cousin Ivy says she lives past the west hill. Ivy moved to the low towns. I would have heard." },
    ],
  },
  {
    id: "oak1",
    name: "Cole",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: front of Cole's cottage, facing the square (worldAt).
    worldAt: true,
    x: -3.1,
    z: -89.5,
    facing: -0.2,
    look: L("#8a4a28", "#d4b060", { hair: "#c8b070", hairStyle: "wavy", kit: "sweater", shirt: "#f0e6d4", pants: "#4a3a28", mouth: "smile", build: "stocky", size: 1.03, nose: "line", face: "broad", eyes: "#6b6a32", eyeShape: "keen", skin: "#e0b090", boots: "#4a2a18" }),
    lines: ({ name, cleared }) => [
      { speaker: "Cole", text: `Ahh, ${name}. Oakstead is small. Quiet. I like it that way. Don't tell anyone.`, mood: "sleepy" },
      {
        speaker: "Cole",
        text: !cleared.includes("crater")
          ? "A man camps in the rock gap by the castle road gate, just north of here. He talks about a fire jewel. I never went."
          : !cleared.includes("marsh")
            ? "Something is swirling in the middle of the village pond. Fish won't go near it. I never went."
            : "The roots in Mossy Hollow moved. Past your own tree, through the south log. People say a jewel waits under them. I never went.",
      },
      { speaker: "Cole", text: "Grandfather drew a road west of the elder oak. I walked where he pointed. Grass. That is all." },
    ],
  },
  {
    id: "oak2",
    name: "Tess",
    world: "meadow",
    x: 14,
    z: -74,
    facing: 3.5,
    kid: true,
    look: L("#7a9a78", "#e8c878", { hair: "#8a3a22", hairStyle: "pony", longHair: true, kit: "pinafore", shirt: "#f4eee0", pants: "#5a7a58", prop: "flowers", lashes: "long", mouth: "smile", build: "slim", size: 1.02, nose: "button", face: "round", eyes: "#4a8a42", eyeShape: "wide", skin: "#f0c8a8", boots: "#6a4a30" }),
    lines: ({ name, quests }) => {
      if ((quests?.tessSkip ?? 0) >= 2) {
        return [
          { speaker: "Tess", text: `Play skip again, ${name}!! Hit the green three times!! I pay glimmers!!` },
          { speaker: "Tess", text: "Brin will race you to the well if you are bored." },
        ];
      }
      return [
        { speaker: "Tess", text: `Play skip with me, ${name}!! Tap when the pebble is in the green!!` },
        { speaker: "Tess", text: "Three greens. I pay glimmers!! Twenty!!" },
      ];
    },
  },
  {
    id: "oak3",
    name: "Brin",
    world: "meadow",
    x: -24,
    z: -88,
    facing: 0.3,
    kid: true,
    look: L("#3a6a88", "#c9a227", { hair: "#b44a32", hairStyle: "curly", kit: "vest", shirt: "#e8f0f4", pants: "#2a4a60", mouth: "smile", build: "stocky", size: 0.97, nose: "wide", face: "round", eyes: "#4a7aaa", eyeShape: "wide", skin: "#e8b898", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Brin", text: `${name}. Tess says the top bunk is hers. I counted. She is right. I hate it.` },
      { speaker: "Brin", text: "Race me to the well!! Twelve counts. If you beat it I pay you." },
    ],
  },
  {
    id: "oak4",
    name: "Oat",
    world: "meadow",
    x: 8,
    z: -96,
    facing: 1.7,
    look: L("#6a6848", "#c4a060", { hair: "#8a8478", hairStyle: "parted", kit: "overalls", shirt: "#d8c8a0", pants: "#4a4a38", hat: "beret", mustache: true, mouth: "smile", build: "stocky", size: 0.98, nose: "hook", face: "broad", eyes: "#6a7080", eyeShape: "narrow", skin: "#d4a07a", boots: "#3a2820" }), // Run 148 VILLAGE_COLOR (was #efe6d4)
    lines: ({ name }) => [
      { speaker: "Oat", text: `The mill turns, ${name}. If the count is wrong, sit. The wheel will finish it.` },
    ],
  },
  {
    id: "oak5",
    name: "Nell",
    world: "meadow",
    x: -6,
    z: -92,
    facing: 2.8,
    look: L("#c47a6a", "#e8dcc4", { hair: "#7a6a58", hairStyle: "bun", kit: "apron", apron: "#f0e4d4", shirt: "#f4e8dc", pants: "#6a4a40", kerchief: "#8a7060", mouth: "smile", build: "stocky", size: 0.90, wide: 1.10, nose: "button", face: "round", eyes: "#b07a30", eyeShape: "round", skin: "#e8c4a0", boots: "#4a2a18" }),
    lines: ({ name }) => [
      { speaker: "Nell", text: `${name}. Night listener. Don’t open for fangs. Don’t open for Rook either.` },
      { speaker: "Nell", text: live.night ? "Oat should have been at the mill. Reed should have been counting wood. The stone has their names now." : "If the mill is quiet, sit. If a name is missing, say it." },
    ],
  },
  {
    id: "oak6",
    name: "Reed",
    world: "meadow",
    x: 22,
    z: -90,
    facing: 4.0,
    look: L("#2a5a58", "#a88830", { hair: "#5a3a22", hairStyle: "messy", kit: "smock", shirt: "#e0d4c0", pants: "#1a3030", hat: "green", beard: true, prop: "net", mouth: "smile", build: "stocky", size: 1.05, nose: "hook", face: "deep", eyes: "#2a6a68", eyeShape: "narrow", skin: "#c49670", boots: "#3a2820" }),
    lines: ({ name, quests }) => {
      const crossed = Boolean(live.smashed.creeklog);
      const helped = (quests?.["nora-basket"] ?? 0) >= 2;
      if (crossed && helped) {
        return [
          { speaker: "Reed", text: `${name}. Nora’s basket, and my log. Oakstead is counting you.` },
          { speaker: "Reed", text: "The brook is two banks and one stick. You did the count. The mill gets dry wood now." },
        ];
      }
      if (crossed) {
        return [
          { speaker: "Reed", text: `${name}. The log is across. I can get wood to the mill without soaking the grain.` },
          { speaker: "Reed", text: "Eight coins on the stick. That was the fare. I do not charge twice." },
        ];
      }
      if ((quests?.ash ?? 0) >= 4) {
        return [
          { speaker: "Reed", text: `${name}. Ash walks at your shoulder now. That’s a rare count.` },
          { speaker: "Reed", text: "My crossing still lies in the grass by the trees. Walk it across the brook when you have a moment." },
        ];
      }
      return [
        { speaker: "Reed", text: `Wood for the fire. Grain for the mill. Names for the Oak, ${name}.` },
        { speaker: "Reed", text: "My crossing rolled off the brook by the trees. It wants to lie across, not beside. Walk into it until it sits." },
        { speaker: "Reed", text: "A long walk south. A wet hole sits by the wild pond. I would not go without a blade." },
      ];
    },
  },
  {
    id: "ash",
    name: "Ash",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: outside Ash's hall door, facing the square.
    x: 12.5,
    z: -79.2,
    facing: 0.45,
    look: L("#2a3228", "#8a9a48", { hair: "#1a1410", hairStyle: "messy", kit: "coat", shirt: "#4a5a40", pants: "#1a2018", mouth: "smile", build: "slim", size: 1.04, nose: "pointy", face: "fine", eyes: "#3d6a38", eyeShape: "keen", skin: "#c49670", boots: "#2a2018" }),
    lines: ({ name, quests }) => {
      const q = quests?.ash ?? 0;
      const huntDone = (useGame.getState().defeated.meadow ?? []).includes("ash-hunt");
      const rookDown = (useGame.getState().defeated.meadow ?? []).includes("rook");
      const groveDone = (useGame.getState().worldsCleared ?? []).includes("grove");
      if (groveDone && q >= 5) {
        return [
          { speaker: "Ash", text: `Sorry. I can’t come with you for the next gym, ${name}.` },
          { speaker: "Ash", text: "I have to stay here and look after my town. Goodbye, friend." },
        ];
      }
      if (rookDown && q >= 5) {
        return [
          { speaker: "Ash", text: `${name}. We dropped him. I still can’t believe the size of that swing.` },
          { speaker: "Ash", text: "Anytime. You know where I walk." },
        ];
      }
      if (q >= 5 || huntDone) {
        return [
          { speaker: "Ash", text: `${name}. That’s a real friend. If Rook grows tonight, I’m at your shoulder.` },
          { speaker: "Ash", text: "I mean it. Don’t start that fight without me." },
        ];
      }
      if (q >= 4) {
        return [
          { speaker: "Ash", text: `West of town, ${name}. Ring of stones. Big lizard. We take it together.` },
          { speaker: "Ash", text: "I’ll keep to your left. Hit when I do." },
        ];
      }
      if (q >= 3) {
        return [
          { speaker: "Ash", text: `That was a good table, ${name}. I don’t sit with just anyone.` },
          { speaker: "Ash", text: "There’s a brute west of town. Fight it with me. Then I’ll call us friends for real." },
        ];
      }
      if (q >= 2) {
        return [
          { speaker: "Ash", text: `Pell’s whenever you can, ${name}. Don’t worry. I’ll pay for your food.` },
          { speaker: "Ash", text: "I’ll walk with you. Don’t eat alone." },
        ];
      }
      const knowsSpin = hasLearnedSpin(useGame.getState());
      if (q >= 1 && !knowsSpin) {
        return [
          {
            speaker: "Ash",
            text: `Wait a second, ${name} — I haven’t taught you my Hurricane Spin yet! Want to learn it right now?`,
            picks: [
              {
                label: "Teach me the Big Spin!",
                act: "learn-spin",
                say: [
                  { speaker: "Ash", text: "Plant your feet and hold V — no magic meter needed, just pure swing!" },
                  { speaker: "Ash", text: "Hold it longer and longer, then let go for a wild Hurricane Spin! Just don’t be surprised when you get dizzy after!" },
                ],
              },
              {
                label: "Maybe later.",
                say: [
                  { speaker: "Ash", text: "Come right back when you’re ready to spin like a whirlwind." },
                ],
              },
            ],
          },
        ];
      }
      if (q >= 1) {
        return [
          { speaker: "Ash", text: `Come inside, ${name}. Hit V for a slash, or hold V longer and longer for the Hurricane Spin.` },
          { speaker: "Ash", text: "No magic needed — just hang on tight when you get dizzy at the end!" },
        ];
      }
      return [
        {
          speaker: "Ash",
          text: `${name}. Ash. This hall is mine. I teach anyone who can count a swing — and my famous Hurricane Spin.`,
          picks: [
            {
              label: "Teach me the Big Spin!",
              act: "learn-spin",
              say: [
                { speaker: "Ash", text: "Alright, watch my feet! Hold V to charge your blade — no magic meter needed!" },
                { speaker: "Ash", text: "Hold it longer and longer, then let go for a wild Hurricane Spin! You’ll spin like crazy and get dizzy right after. Step inside if you need a sword!" },
              ],
            },
            {
              label: "Where’s the sword?",
              say: [
                { speaker: "Ash", text: "Inside. On the wall. Grab it and I’ll teach you the Hurricane Spin too." },
              ],
            },
            {
              label: "Maybe later.",
              say: [
                { speaker: "Ash", text: "Later is a door that never opens. Come when you mean it." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "dusk",
    name: "Dusk",
    world: "meadow",
    x: -2,
    z: -80,
    facing: 0.4,
    look: L("#3a2450", "#c4a040", { hair: "#1a1410", hairStyle: "wavy", kit: "cape", shirt: "#2a2038", pants: "#1a1420", hat: "hood", mouth: "frown", build: "slim", size: 1.02, nose: "hook", face: "deep", eyes: "#c4a040", eyeShape: "sharp", skin: "#b07a58", boots: "#2a1a14" }),
    lines: ({ name }) => [
      {
        speaker: "Dusk",
        text: `${name}. I think I just heard something.`,
        picks: [
          {
            label: "I'll keep the lantern.",
            say: [
              { speaker: "Dusk", text: "Good. Don’t walk the dark lane alone. The something likes people who do." },
            ],
          },
          {
            label: "What did you hear?",
            say: [
              { speaker: "Dusk", text: "A step that was not a foot. Or a foot that was not a person. I am choosing lanterns either way." },
              { speaker: "Dusk", text: "Keep yours high. Don’t walk the dark lane alone." },
            ],
          },
          {
            label: "I'll walk with you.",
            say: [
              { speaker: "Dusk", text: "Then we are two lanterns. That is almost a plan. Stay on the path." },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "rook",
    name: "Rook",
    world: "meadow",
    x: 3.2,
    z: -84,
    facing: 2.4,
    look: L("#2a4a50", "#8a9aa0", { hair: "#6a6860", hairStyle: "short", kit: "coat", shirt: "#6a7a80", pants: "#1a2828", hat: "cap", mouth: "smile", build: "tall", size: 1.10, nose: "line", face: "square", eyes: "#4a5870", eyeShape: "narrow", skin: "#d4a07a", boots: "#2a2420" }),
    lines: ({ name, quests }) => {
      const beaten = (useGame.getState().defeated.meadow ?? []).includes("rook");
      if (enemiesOn() && live.night && useGame.getState().hasSword && !beaten && !live.rookFight) {
        return [
          { speaker: "Rook", text: `${name}. You might not like this...` },
          { speaker: "Rook", text: "Stay." },
        ];
      }
      const q = quests?.rook ?? 0;
      if (q >= 3) {
        return [
          { speaker: "Rook", text: `${name}. You kept counting. I liked that.` },
          { speaker: "Rook", text: "By the fire. After dark. I have something big." },
        ];
      }
      if (q >= 2) {
        return [
          { speaker: "Rook", text: `${name}. Friends share leftovers. I have been saving mine.` },
          { speaker: "Rook", text: "Come by the fire at night. Don’t bring Cobb. He talks." },
        ];
      }
      if (q >= 1) {
        return [
          { speaker: "Rook", text: `${name}. I sit where the count is soft.` },
          { speaker: "Rook", text: "If a plate goes missing, it wasn’t me. If a friend grows, it might be." },
        ];
      }
      return [
        { speaker: "Rook", text: `${name}. I’m Rook. I sit by the fire in Oakstead. You can’t miss me.` },
        { speaker: "Rook", text: "Stay with me until dark. I get bigger after the sun goes. That’s a joke. Mostly." },
        { speaker: "Rook", text: "Bring a sword if you want the joke to finish. I’ll be right here." },
      ];
    },
  },
  {
    id: "mill-man",
    name: "Miller",
    world: "meadow",
    x: 2.4,
    z: -115.4,
    facing: 3.6,
    indoor: "mill",
    look: L("#6a4a30", "#c4a060", { hair: "#5a3a22", hairStyle: "wavy", kit: "overalls", shirt: "#f0e0c0", pants: "#5a4a30", hat: "beret", mustache: true, mouth: "smile", build: "stocky", size: 1.04, nose: "wide", face: "broad", eyes: "#c48a28", eyeShape: "round", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name, hasOcarina, songs, quests, wood }) => {
      if (hasOcarina && !(songs ?? []).includes("mill")) {
        return [
          { speaker: "Miller", text: `${name}. The wheel has a song older than the bags.` },
          { speaker: "Miller", text: "A D S D, then F G D A. It turns like the wheel. Miller’s Wheel." },
        ];
      }
      if ((quests?.["mill-wood"] ?? 0) >= 2) {
        return [{ speaker: "Miller", text: (quests?.["mill-board"] ?? 0) >= 1
          ? `${name}. The wheel still turns. That purse was mine. Keep it.`
          : `${name}. The wheel still turns. Your stacks sit by the door. My purse is still under the last board behind the mill.` }];
      }
      if ((quests?.["mill-wood"] ?? 0) >= 1) {
        if ((wood ?? 0) >= 5) {
          return [{ speaker: "Miller", text: `Five stacks. Good, ${name}. Look in the grain bin if you have not.` }];
        }
        return [{ speaker: "Miller", text: `Still short, ${name}. Five stacks of wood.` }];
      }
      return [
        { speaker: "Miller", text: (quests?.["inn-four"] ?? 0) >= 1
          ? `${name}. Four knocks. My cousin sleeps quieter. Five stacks of wood and the wheel remembers you.`
          : `${name}. Five stacks of wood and the wheel remembers you.` },
        { speaker: "Miller", text: "Chop a tree three times, then chop the fallen log." },
        { speaker: "Miller", text: (quests?.["mill-board"] ?? 0) >= 1
          ? "You found the purse. I stopped counting it years ago."
          : "I lost a purse behind the mill. The boards look the same. It is under the last one." },
        { speaker: "Miller", text: (quests?.["inn-four"] ?? 0) >= 1
          ? "You found the door Lila will not rent. Tell Mae the hall is quieter."
          : "The desk rents one, three, and five. His door is the count they skip. Mae is on the top floor." },
      ];
    },
  },
  {
    id: "shopkeep",
    name: "Bess",
    world: "meadow",
    // Run 141: behind her counter, on the step (was 18, -52 in old village units: 16 m south of the stall, outside
    // the room, so a counter talk showed only the wall). The stall sits outside the old village box, so world units.
    ...vWorld(18, -44.2),
    worldAt: true,
    facing: Math.PI,
    indoor: "shop",
    look: L("#c4a050", "#e8dcc4", { hair: "#6a3a22", hairStyle: "long", longHair: true, kit: "apron", apron: "#efe0c0", shirt: "#f4ead8", pants: "#6a5030", kerchief: "#c47a48", prop: "veggies", mouth: "smile", build: "stocky", size: 0.93, wide: 1.10, nose: "wide", face: "round", eyes: "#6b6a32", eyeShape: "round", skin: "#e8c4a0", boots: "#4a2a18" }),
    lines: ({ name, hasHorse }) => [
      {
        speaker: "Bess",
        text: hasHorse
          ? `${name}. Hearts, a shield, bigger bags. I’ve got oats for that horse too. Board on the counter.`
          : `${name}. Hearts, a shield, bigger bags. The board on the counter is the shop.`,
      },
    ],
  },
  {
    id: "pax",
    name: "Pax",
    world: "meadow",
    x: 10.4,
    z: -54.2,
    facing: 3.1,
    look: L("#8a4a30", "#c4a060", { hair: "#6a2a18", hairStyle: "wavy", kit: "sweater", shirt: "#e8d8c4", pants: "#4a3020", beard: true, prop: "net", mouth: "smile", build: "slim", size: 1.01, nose: "pointy", face: "long", eyes: "#4a7aaa", eyeShape: "keen", skin: "#d4a07a", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Pax", text: `${name}. I buy what the Vale grows. Mushrooms. Fish. Don’t bring me Rook.` },
      {
        speaker: "Pax",
        text:
          (useGame.getState().quests?.["finn-tally"] ?? 0) >= 2
            ? "Finn's board is back. A fish is eight. Two is sixteen. Three is twenty-four. Do the sum before you sell, so the wallet has room."
            : "Finn counts his catch in threes. The wind has his board. Until it comes back I still pay eight a fish. I just frown more.",
      },
    ],
  },
  {
    id: "tuck",
    name: "Tuck",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: east of the square path, facing the green (worldAt).
    worldAt: true,
    x: 8.5,
    z: -96.0,
    facing: 2.5,
    look: L("#8a7a50", "#c4a060", { hair: "#c8c4b8", hairStyle: "short", kit: "smock", shirt: "#efe0c8", pants: "#4a4a30", hat: "beret", mustache: true, mouth: "smile", build: "stocky", size: 0.91, wide: 1.08, stoop: 0.05, nose: "wide", face: "broad", eyes: "#6a7080", eyeShape: "narrow", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name, coins, coinsMax }) => {
      if ((coinsMax ?? 100) >= 200) {
        return [{ speaker: "Tuck", text: `${name}. The bigger bag sits well. Don’t fill it with leftover chalk.` }];
      }
      if ((coins ?? 0) >= 100) {
        return [{ speaker: "Tuck", text: `${name}. A hundred glimmers and I stitch a bigger wallet. Talk to me once more.` }];
      }
      return [{ speaker: "Tuck", text: `${name}. Bring a hundred glimmers. I’ll stitch a bag that holds two hundred.` }];
    },
  },
  {
    id: "lila",
    name: "Lila",
    world: "meadow",
    x: -34,
    z: -126,
    facing: 0.2,
    indoor: "inn",
    look: L("#3a5a40", "#8aaa60", { hair: "#2a1a12", hairStyle: "long", longHair: true, kit: "cape", shirt: "#e8e0d0", pants: "#2a3a28", hat: "hood", prop: "herbs", lashes: "long", mouth: "smile", build: "slim", size: 1.01, nose: "pointy", face: "fine", eyes: "#3d6a38", eyeShape: "round", skin: "#e8b898", boots: "#3a2820" }),
    lines: ({ name, quests }) => [
      { speaker: "Lila", text: `${name}. Rooms upstairs. Stairs twice. Don’t wake Mae.` },
      { speaker: "Lila", text: (quests?.["manor-even"] ?? 0) >= 1
        ? "You knocked even. She answered. I still will not knock. Two, four, six. That is the whole of her."
        : "The house west of me is boarded. A lamp still burns. The back shutter answers even knocks. Two. Four. Six. I do not knock." },
    ],
  },
  {
    id: "gil",
    name: "Gil",
    world: "meadow",
    x: -33.3,
    z: -126.3,
    facing: 2.2,
    indoor: "inn",
    look: L("#6a2a30", "#c4a060", { hair: "#3a2418", hairStyle: "short", kit: "sweater", shirt: "#efe0d0", pants: "#3a2020", mouth: "smile", build: "heavy", size: 1.06, wide: 1.10, nose: "line", face: "broad", eyes: "#5a3a22", eyeShape: "round", skin: "#d4a07a", boots: "#3a2418" }),
    lines: ({ name, quests }) => [
      { speaker: "Gil", text: (quests?.["inn-four"] ?? 0) >= 1
        ? `${name}. Quieter up there. I can sweep without counting snores.`
        : `This landing is mine, ${name}. Five doors above. The board skips a count. That door snores.` },
    ],
  },
  {
    id: "mae",
    name: "Mae",
    world: "meadow",
    x: -34,
    z: -126,
    facing: 3.1,
    indoor: "inn",
    look: L("#d8c8b0", "#c9a227", { hair: "#c8b070", hairStyle: "long", longHair: true, kit: "pinafore", shirt: "#f6eee0", pants: "#8a7a60", lashes: "long", mouth: "smile", build: "slim", size: 1.00, nose: "button", face: "fine", eyes: "#4a7aaa", eyeShape: "round", skin: "#f0c8a8", boots: "#6a4a30" }),
    lines: ({ name, quests }) => [
      { speaker: "Mae", text: `${name}. I like the hall. The stairs turn twice.` },
      { speaker: "Mae", text: (quests?.["inn-four"] ?? 0) >= 1
        ? "You knocked four. He stopped snoring. I can hear the clock again."
        : "The desk rents one, three, and five. Room four is the count they skip. Knock that many. I counted his snores." },
    ],
  },
  {
    id: "lark",
    name: "Lark",
    world: "meadow",
    x: -30,
    z: -120,
    facing: 0.9,
    look: L("#4a3a58", "#c9a227", { hair: "#e2d0a8", hairStyle: "parted", kit: "scholar", shirt: "#f0e8dc", pants: "#2a2038", glasses: true, mouth: "smile", build: "tall", size: 1.08, nose: "hook", face: "long", eyes: "#6aa0c8", eyeShape: "keen", skin: "#e8c4a0", boots: "#3a3028" }), // Run 148 VILLAGE_COLOR (was #efe6d4)
    lines: ({ name, quests }) => {
      const quiet = (quests?.["inn-four"] ?? 0) >= 1;
      const hour = (quests?.["lark-hour"] ?? 0) >= 1;
      if (hour) {
        return [{ speaker: "Lark", text: `${name}. Four. The clock agrees with the door now. Oakstead can be honest.` }];
      }
      return [
        { speaker: "Lark", text: `${name}. The inn clock keeps Oakstead honest. I keep the clock.` },
        { speaker: "Lark", text: quiet
          ? "You quieted room four. Stand under the clock and swing once for each hour. Stop when it shows that count."
          : "It wants the hour the desk will not sell. Mae counted snores upstairs. Then come swing the clock." },
      ];
    },
  },
  {
    id: "wren",
    name: "Wren",
    world: "meadow",
    // Run 144: worldAt (the spread was applied twice: she stood 55 m south). Written spot is inside Nell's house
    // (oak5), so she waits in its front yard beside the door, facing the street.
    x: -7.9,
    z: -118.7,
    worldAt: true,
    facing: 2.9,
    stay: true,
    look: L("#3a6a40", "#b8963a", { hair: "#2a1a12", hairStyle: "wavy", kit: "tunic", shirt: "#d8e8d0", pants: "#2a3a28", hat: "cap", mouth: "smile", build: "tall", size: 1.07, nose: "line", face: "long", eyes: "#b07a30", eyeShape: "keen", skin: "#c49670", boots: "#3a2820" }),
    lines: ({ quests }) =>
      (quests?.years ?? 0) >= 3
        ? [{ speaker: "Wren", text: "Feet. Wiped? Hmph. Fine." , mood: "grumble" }, { speaker: "Wren", text: "That house past the south rise has a light now. It did not, before. I don't like it one bit." }]
        : [{ speaker: "Wren", text: "Wipe. Your. Feet. Mud on MY step? Not today, young one.", mood: "mad" }, { speaker: "Wren", text: "...Better. There's an old house past the south rise. Empty since I was small, and good riddance." , mood: "grumble" }],
  },
  {
    id: "odd",
    name: "Odd",
    world: "meadow",
    // Run 144: worldAt (was converted twice, 56 m south). Written spot is 1 m inside Oat's house (oak4), so his
    // doorstep instead, beside the door, facing the street.
    x: 14.6,
    z: -125.2,
    worldAt: true,
    facing: 2.7,
    stay: true,
    look: L("#c4b06a", "#8a4030", { hair: "#9a9080", hairStyle: "messy", kit: "suspenders", shirt: "#c4b06a", pants: "#4a3a28", stoop: 0.16, mouth: "smile", build: "slim", size: 0.92, nose: "hook", face: "deep", eyes: "#6a7080", eyeShape: "keen", skin: "#d4a07a", boots: "#3a2820" }),
    lines: ({ quests }) =>
      (quests?.years ?? 0) >= 3
        ? [{ speaker: "Odd", text: "Hmm? Oh. Hello. I was counting clouds. Forty-two." , mood: "sleepy" }, { speaker: "Odd", text: "People walk wide of grandfather's house. Something answers if you stand in the door. Polite of it, really." }]
        : [{ speaker: "Odd", text: "Hmm? Oh. Hello. I was counting clouds. Forty-two." , mood: "sleepy" }, { speaker: "Odd", text: "My grandfather lived past the south rise. He left the door unlatched. He said doors get lonely." }],
  },
  {
    id: "nell",
    name: "Nell",
    world: "meadow",
    // Run 144: worldAt (converted twice, she stood in the mill's wall 46 m south). Written spot, open ground.
    ...vWorld(2, -86),
    worldAt: true,
    facing: 1.1,
    stay: true,
    look: L("#6a3a58", "#d4a060", { hair: "#2a1a12", hairStyle: "long", longHair: true, kit: "dress", shirt: "#f0e4dc", pants: "#6a3a58", lashes: "long", mouth: "smile", build: "slim", size: 1.03, nose: "pointy", face: "long", eyes: "#3d6a38", eyeShape: "round", skin: "#e8b898", boots: "#4a2a20" }),
    lines: ({ quests }) =>
      (quests?.years ?? 0) >= 3
        ? [{ speaker: "Nell", text: "Eep! Oh. Oh, it's only you. Don't sneak up like that!", mood: "scared" }, { speaker: "Nell", text: "I don't look at that upstairs window anymore. Nope. Not even a tiny peek.", mood: "scared" }]
        : [{ speaker: "Nell", text: "Eep! Oh. Oh, it's only you. Don't sneak up like that!", mood: "scared" }, { speaker: "Nell", text: "I saw someone in the upstairs window. Or I thought I did. Probably. M-maybe.", mood: "scared" }],
  },
  {
    id: "brant",
    name: "Brant",
    world: "meadow",
    // Run 144: worldAt (converted twice, 50 m south against a wall). Written spot, open ground.
    ...vWorld(-12, -88),
    worldAt: true,
    facing: 0.6,
    stay: true,
    look: L("#1a4a48", "#8aaa80", { hair: "#1a1410", hairStyle: "spiky", kit: "coat", shirt: "#4a6a68", pants: "#102028", mouth: "frown", build: "tall", size: 1.11, nose: "line", face: "square", eyes: "#3a2418", eyeShape: "sharp", skin: "#c49670", boots: "#2a2018" }), // Run 148 VILLAGE_COLOR (was #d8d0c4)
    lines: ({ quests }) =>
      (quests?.years ?? 0) >= 3
        ? [{ speaker: "Brant", text: "Bah. Still a shed. If there's a lantern, it's a traveler. Don't go making a ghost of it.", mood: "grumble" }]
        : [{
            speaker: "Brant",
            text: "Hmph. Don't believe them. It's a shed with a story. Nobody stands in that window.",
            mood: "grumble",
            picks: [
              { label: "Then I'll go look!", say: [{ speaker: "Brant", text: "Go on, then. Bring back a ghost and I'll eat my boots. Both of them.", mood: "grumble" }] },
              { label: "Nell seemed pretty sure.", say: [{ speaker: "Brant", text: "Nell jumps at her own sneeze. Last week a moth scared her off a ladder.", mood: "neutral" }] },
              { label: "You're scared too, huh?", say: [{ speaker: "Brant", text: "Me? Scared? HA. ...I just walk the long way round. For my legs.", mood: "mad" }] },
            ],
          }],
  },
  {
    id: "hal",
    name: "Hal",
    world: "meadow",
    // Run 148 TEACHERS_SHOWN: Hal stands guard at the top of the castle road. He was outside the village ring, so
    // he was never drawn (and Bramble's Call could not be learned). worldAt: this is a world spot, roadside.
    worldAt: true,
    x: 3.4,
    z: -20,
    facing: 0,
    look: L("#6a3038", "#c9a227", { hair: "#8a3a22", hairStyle: "short", kit: "guard", shirt: "#e8d8c4", pants: "#3a2024", hat: "helm", prop: "spear", mustache: true, mouth: "smile", build: "tall", size: 1.14, nose: "hook", face: "long", eyes: "#5a3a22", eyeShape: "keen", skin: "#d4a07a", boots: "#3a2420" }),
    lines: ({ name, cleared, hasOcarina, hasHorse, songs }) => {
      if (hasOcarina && hasHorse) {
        if (songs?.includes("horse")) {
          return [
            { speaker: "Hal", text: "Her name is Bramble. She was mine before she was yours." },
            { speaker: "Hal", text: `S D F G, then D S A S. She still comes when you play it, ${name}.` },
          ];
        }
        return [
          { speaker: "Hal", text: `${name}. The bay mare west of the blade is Bramble.` },
          { speaker: "Hal", text: "I taught her one song. S D F G, then D S A S." },
          { speaker: "Hal", text: "Play it in the open. She will not come into a house." },
        ];
      }
      if (cleared.includes("keep")) {
        return [{ speaker: "Hal", text: `${name}. The door held. You walked. That is the job.` }];
      }
      return [
        { speaker: "Hal", text: `${name}. The floor trap door inside Numeria Castle will not budge without all three dungeon jewels in the stand.` },
        { speaker: "Hal", text: "Find the Forest, Fire, and Water jewels before Malverak gets his hands on the Book of True Names." },
      ];
    },
  },
  {
    id: "well",
    name: "Well",
    world: "meadow",
    x: WELL_AT.x,
    z: WELL_AT.z,
    facing: 0,
    kind: "well",
    lines: () => [{ speaker: "Well", text: "The bucket remembers every even number. Drop a glimmer if you must." }],
  },
  {
    id: "ink",
    name: "Ink",
    world: "meadow",
    x: 46,
    z: -94,
    facing: 3.4,
    indoor: "loft",
    look: L("#4a3a28", "#c9a227", { hair: "#1a1410", hairStyle: "parted", kit: "scholar", shirt: "#e8e0d0", pants: "#2a2418", glasses: true, beard: true, prop: "book", mouth: "smile", build: "slim", size: 1.00, nose: "hook", face: "long", eyes: "#4a5870", eyeShape: "narrow", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Ink", text: `${name}. This loft is where the Vale was counted onto cloth before it was counted into dirt.` },
      { speaker: "Ink", text: "Three gems. A leftover. A boy who would not leave a remainder. We painted it until it would stand up and walk." },
      { speaker: "Ink", text: "The dummies by the door are you and a lizard, both facing in. Walk around them. Faces meet the way you entered." },
      { speaker: "Ink", text: "If a lizard ever moonwalked at you, that was us. We fixed it. They face their snouts now." },
      { speaker: "Ink", text: "The little vale on the table is the map we kept when the dirt would not sit still. Oakstead north. Keep south. Temples as the count opens them." },
      { speaker: "Ink", text: "The easels are old takes. Oak. Gems. The king before he had a crown. The credits board names who counted. Look, then go count." },
    ],
  },
  {
    id: "loft-note",
    name: "Studio note",
    world: "meadow",
    x: 46.4,
    z: -95.2,
    facing: 0,
    indoor: "loft",
    kind: "note",
    lines: () => [
      { speaker: "Note", text: "Rule one: the face looks where the feet go." },
      { speaker: "Note", text: "Rule two: Oakstead sits north of the keep. The gold N is −Z — the way you walk with the camera at your back." },
      { speaker: "Note", text: "Rule three: a leftover does not vanish. It splits. We had to paint that twice." },
      { speaker: "Note", text: "The table is a counting of the Vale. Gold is you. The chain of temples is the leftover’s road." },
    ],
  },
  {
    id: "gossip-oak",
    name: "Stone",
    world: "meadow",
    x: -10,
    z: -86,
    facing: 0,
    kind: "stone",
    lines: ({ quests }) => [
      { speaker: "Stone", text: "The Goddess of Measure left three stones in the earth." },
      { speaker: "Stone", text: (quests?.["mill-board"] ?? 0) >= 1
        ? "The purse found a hand. This stone can stop repeating it."
        : "Behind the mill, under the last board, a purse forgot its owner." },
    ],
  },
  {
    id: "flint",
    name: "Flint",
    world: "meadow",
    x: 40.6,
    z: -45.6,
    facing: 3.4,
    stay: true,
    look: L("#4a3a30", "#8a7a58", { hair: "#1a1410", hairStyle: "short", kit: "overalls", shirt: "#8a6a48", pants: "#3a3228", hat: "beret", prop: "hammer", beard: true, mouth: "smile", build: "stocky", size: 1.07, wide: 1.08, nose: "wide", face: "square", eyes: "#5a3a22", eyeShape: "narrow", skin: "#b07a58", boots: "#2a2018" }),
    lines: ({ name, rocks, quests, hour }) => {
      const q = quests?.["flint-ore"] ?? 0;
      const night = (hour ?? 12) >= 20 || (hour ?? 12) < 6;
      if (q >= 2) {
        if ((rocks ?? 0) >= 5) {
          return [
            { speaker: "Flint", text: `Five more, ${name}. The crater still coughs them up.` },
            { speaker: "Flint", text: "Keep bringing them. The anvil does not get tired of even numbers." },
          ];
        }
        return [
          { speaker: "Flint", text: night
            ? `${name}. The forge is banked. Come at day with rocks.`
            : `${name}. Five rocks when you have them. The crater east still coughs good ones.` },
          { speaker: "Flint", text: "The crater east of the mill coughs up good ore. Bring me what falls out." },
        ];
      }
      if (q >= 1 && (rocks ?? 0) >= 5) {
        return [
          { speaker: "Flint", text: `Five. Good, ${name}. The anvil remembers even numbers.` },
          { speaker: "Flint", text: "A purse for the walk. Bring more when the crater coughs." },
        ];
      }
      if (q >= 1) {
        return [
          { speaker: "Flint", text: `Still short, ${name}. Five rocks. The path east of the mill, then farther.` },
          { speaker: "Flint", text: night ? "I bank the fire at night. The rocks can wait till morning." : "I count while I hammer. Do not interrupt the count." },
        ];
      }
      return [
        {
          speaker: "Flint",
          text: night
            ? `${name}. Forge is banked. In the morning I buy rocks.`
            : `${name}. Five rocks and I pay. The crater east coughs them up.`,
          picks: [
            {
              label: "What rocks?",
              say: [
                { speaker: "Flint", text: "The grey ones. Not cobbles. The crater spits them when it is angry." },
                { speaker: "Flint", text: "Five makes a purse. I keep buying if you keep walking." },
              ],
            },
            {
              label: "I'll find them.",
              say: [
                { speaker: "Flint", text: "East of the mill. Then farther. The crater. Come back with five." },
                { speaker: "Flint", text: "If you hear the mountain tick, that is the ore remembering it was a mountain." },
              ],
            },
            {
              label: "Why you?",
              say: [
                { speaker: "Flint", text: "Someone has to hit things until they are useful. I am that someone." },
                { speaker: "Flint", text: "Ash has a blade. I have a hammer. Oakstead needs both." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "bramble",
    name: "Bramble",
    world: "meadow",
    // Run 177 OAKSTEAD outdoor polish: south edge of crop rows at FARM_AT (worldAt).
    worldAt: true,
    x: 46.8,
    z: -97.5,
    facing: 3.6,
    stay: true,
    look: L("#5a6a38", "#c4a060", { hair: "#c8b070", hairStyle: "messy", kit: "overalls", shirt: "#efe6d0", pants: "#4a5a30", hat: "straw", prop: "pitchfork", mouth: "smile", build: "tall", size: 1.09, nose: "button", face: "broad", eyes: "#3d6a38", eyeShape: "round", skin: "#d4a07a", boots: "#3a2820" }),
    lines: ({ name, quests, hour }) => {
      const q = quests?.["bramble-crow"] ?? 0;
      const night = (hour ?? 12) >= 20 || (hour ?? 12) < 6;
      if (q >= 2) {
        return [
          { speaker: "Bramble", text: night
            ? `${name}. Chickens are in. Foxes are not. I sleep with a stick.`
            : `${name}. The rows are quieter. The crows went to bother someone else.` },
          { speaker: "Bramble", text: "Foxes have been walking the north hill at dusk. If you go, take a blade. They are not shy." },
        ];
      }
      if (q >= 1) {
        return [
          { speaker: "Bramble", text: `You hit my scarecrow, ${name}. The crows left. That is a day’s work.` },
          { speaker: "Bramble", text: "A purse. Come back if they return. They always return." },
        ];
      }
      return [
        {
          speaker: "Bramble",
          text: night
            ? `${name}. Crows sleep. I do not. Something on the north hill has been counting my hens. And Holt's fourth sack is still in the grass.`
            : `${name}. Crows sit on my man of straw. A swing would teach them. The pale stone in the rows is short one sack.`,
          picks: [
            {
              label: "I'll swing.",
              say: [
                { speaker: "Bramble", text: "The scarecrow is in the east rows. Hit it like you mean it. Not the pig." },
                { speaker: "Bramble", text: "If the crows go, I pay. If they stay, I still pay, but I will be rude about it." },
              ],
            },
            {
              label: "What's wrong?",
              say: [
                { speaker: "Bramble", text: "Crows. Foxes on the north hill. A shuttered house that still has a lamp." },
                { speaker: "Bramble", text: "Oakstead is small. The problems are not." },
              ],
            },
            {
              label: "Nice rows.",
              say: [
                { speaker: "Bramble", text: "They are. Cobb inspects them after dark. I pretend not to notice. The dirt notices." },
              ],
            },
          ],
        },
      ];
    },
  },
  {
    id: "fern",
    name: "Fern",
    world: "meadow",
    x: 4.75,
    z: -102.8,
    facing: 3.5,
    stay: true,
    worldAt: true,
    look: L("#3a5a48", "#a8c878", { hair: "#6a3a22", hairStyle: "long", longHair: true, kit: "scholar", shirt: "#e8f0e8", pants: "#2a3a30", glasses: true, lashes: "long", mouth: "smile", build: "slim", size: 1.02, nose: "pointy", face: "fine", eyes: "#4a7a48", eyeShape: "round", skin: "#e8c4a0", boots: "#3a3028" }),
    lines: ({ name, hour, quests }) => {
      const h = hour ?? 12;
      const night = h >= 20 || h < 6;
      const rumor =
        night
          ? "The mill turns after dark even when Miller is in bed. I have counted it."
          : h < 12
            ? "Someone still lives in the shuttered house west of the inn. A lamp. No door."
            : h < 17
              ? "Three jewels hide in holes in this meadow. Stand in a hole and the map remembers."
              : "Foxes on the north hill. A stranger's campfire in the rock gap by the castle road. The castle north if you like stone.";
      return [
        { speaker: "Fern", text: `${name}. I pin what Oakstead whispers. Today: ${rumor}` },
        { speaker: "Fern", text: (useGame.getState().defeated.meadow ?? []).includes("rook")
          ? "Rook's notice came down. People went back to ovens and rows. I pinned that. It is the best thing on the board."
          : (quests?.["flint-ore"] ?? 0) < 1
          ? "Flint at the forge buys rocks. Bramble’s crows are a public nuisance. I put both on the board."
          : "If you find a jewel, the keep road is north. Hal will not smile about it." },
        { speaker: "Fern", text: "A child says a path dies between two stones west of the elder oak. Bramble says the child lies. I pinned both. I have not walked either." },
      ];
    },
  },
  {
    id: "finn",
    name: "Finn",
    world: "meadow",
    // Run 425: on the pond's south bank, not standing in the water by the old islet.
    x: POND.x + 2.5,
    z: POND.z + POND.r + 2.2,
    facing: 2.2,
    stay: true,
    look: L("#3a5a68", "#c4a060", { hair: "#c8b070", hairStyle: "messy", kit: "sweater", shirt: "#e8e4d4", pants: "#2a3a48", prop: "net", mouth: "smile", build: "stocky", size: 1.00, nose: "button", face: "round", eyes: "#4a7aaa", eyeShape: "wide", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name, hour, quests }) => {
      const night = (hour ?? 12) >= 20 || (hour ?? 12) < 6;
      const q = quests?.["finn-tally"] ?? 0;
      // Brief 20 phase 8 rumor: once Garrow has told you about water, Finn has noticed the pond.
      const st = useGame.getState();
      const rumor: TalkLine[] =
        marshRevealed(st.worldsCleared, quests) && !st.worldsCleared.includes("marsh") && !st.gems.sapphire
          ? [{ speaker: "Finn", text: "The pond's been swirling since this morning. Round and round. The fish don't like it." }]
          : [];
      if (q >= 2) {
        return [
          ...rumor,
          { speaker: "Finn", text: `${name}. You brought the board. I remember who wades.` },
          { speaker: "Finn", text: "Pax pays eight a fish. Two is sixteen. Three is twenty-four. Tell him the sum. He will pretend he already knew." },
        ];
      }
      if (q === 1) {
        if (!live.smashed.finntally) {
          live.smashed.finntally = true;
          const g = useGame.getState();
          g.setQuest("finn-tally", 2);
          g.addFish();
          g.addCoins(6);
          sfx.secretFound();
        }
        return [
          ...rumor,
          { speaker: "Finn", text: `That's the board. The marks are still in threes. Take a fish, ${name}. And six coins for the wet boots.` },
          { speaker: "Finn", text: "Pax is at his stall. Eight a fish. Two is sixteen. Don't let him round you down to a smile." },
        ];
      }
      if (night) {
        return [
          ...rumor,
          { speaker: "Finn", text: `${name}. Fish sleep. The wind does not. It blew my tally board to the far bank, west side, in the reeds.` },
          { speaker: "Finn", text: "Three marks is one fish. Without the board I am guessing, and Pax does not buy guesses." },
        ];
      }
      return [
          ...rumor,
        { speaker: "Finn", text: `${name}. The creek runs from this pond toward the mill. Do not drink the mill end.` },
        { speaker: "Finn", text: "The wind took my tally board. Far bank, west side, in the reeds. Three marks is a fish. Bring the board and I will pay you like one." },
      ];
    },
  },

  {
    id: "juniper",
    name: "Juniper",
    world: "meadow",
    worldAt: true,
    x: JUNIPER_AT.x,
    z: JUNIPER_AT.z,
    facing: JUNIPER_AT.facing,
    stay: true,
    look: L("#3a5478", "#c9a227", { hair: "#d4b05a", hairStyle: "braid", longHair: true, kit: "overalls", shirt: "#efe6d4", pants: "#3a5478", lashes: "long", mouth: "smile", eyeShape: "round", eyes: "#5a7a3a", nose: "round", face: "fine", build: "slim", size: 1.00, skin: "#e8c4a0", boots: "#3a2820" }),
    lines: ({ name, quests }) => {
      const drained = (quests?.[DRAIN_QUEST] ?? 0) === 1;
      const seen = (quests?.[DRAIN_CINE_QUEST] ?? 0) === 1;
      if (drained) {
        return [
          { speaker: "Juniper", text: `${name}! The lake — my fish!` },
          { speaker: "Juniper", text: "Oh. They're all right. See that little pond? They swam right in. I made it for them, just in case." },
        ];
      }
      if (seen) {
        return [
          { speaker: "Juniper", text: `The lake came back, ${name}. My fish like the little pond too, just in case.` },
          { speaker: "Juniper", text: "There's a waterfall on the far bank. I always wondered what was behind it." },
        ];
      }
      return [
        { speaker: "Juniper", text: `I fish here, ${name}. The water is so clear today.` },
        { speaker: "Juniper", text: "There's a waterfall on the far bank. I always wondered what was behind it." },
      ];
    },
  },
  {
    id: "gale",
    name: "Gale",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: RIDE_AT.x + 1.6,
    z: RIDE_AT.z + 0.8,
    facing: -0.4,
    look: L("#5a6a70", "#c9a227", { hair: "#d8c490", hairStyle: "wavy", kit: "cape", shirt: "#e8ece8", pants: "#3a4a50", hat: "green", mouth: "smile", build: "tall", size: 1.10, nose: "hook", face: "long", eyes: "#4a7a68", eyeShape: "keen", skin: "#e8c4a0", boots: "#3a2820" }),
    lines: ({ name, coins }) => {
      if (live.balloonRide) {
        return [
          {
            speaker: "Gale",
            text: `${name}. We're up. I have the rope. You have the view.`,
            picks: [
              {
                label: "Land here.",
                act: "landballoon",
                say: [{ speaker: "Gale", text: "Down we go. Hold the rim. I'll tie us off." }],
              },
              {
                label: "Keep flying.",
                say: [{ speaker: "Gale", text: "Then look around. I'll keep the rope. Don't fall out." }],
              },
            ],
          },
        ];
      }
      if (live.balloonTicket) {
        return [{ speaker: "Gale", text: `${name}. You already paid. Step in the basket and hit F. My map opens. Tap where you want to go.` }];
      }
      const poor = (coins ?? 0) < 10;
      return [
        {
          speaker: "Gale",
          text: `${name}. This balloon is mine. Ten glimmers. Step in, and pick a place on my map. I fly you there.`,
          picks: [
            {
              label: "Pay ten glimmers.",
              act: "payballoon",
              say: [
                {
                  speaker: "Gale",
                  text: poor
                    ? "Ten glimmers. Come back when the purse is heavier."
                    : "Paid. Step in the basket and hit F. My map opens. Tap where you want to go.",
                },
              ],
            },
            {
              label: "Not today.",
              say: [{ speaker: "Gale", text: "The rope stays tied. Wave if you change your mind. I'll wave back." }],
            },
          ],
        },
      ];
    },
  },
  {
    id: "ivy",
    name: "Ivy",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: -234,
    z: -346.5,
    facing: 0.5,
    look: L("#3a4a30", "#8aaa60", { hair: "#2a1a12", hairStyle: "bun", kit: "overalls", shirt: "#c8d8c0", pants: "#2a3a28", kerchief: "#3a6a40", lashes: "long", mouth: "smile", build: "slim", size: 0.94, nose: "button", face: "fine", eyes: "#5a6a78", eyeShape: "round", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name, hour, met }) => {
      const night = (hour ?? 12) >= 20 || (hour ?? 12) < 6;
      const lines: TalkLine[] = [
        { speaker: "Ivy", text: `${name}. Wren thinks I left. I prefer it that way.` },
        {
          speaker: "Ivy",
          text: (met ?? []).includes("forgot-letter")
            ? "You found the letter. She can keep the low-country story. I still set two bowls."
            : "I have not crossed the lake. My brother said the island was a story. He also said the hill was empty.",
        },
      ];
      if (seenCave() && night) lines.push({ speaker: "Ivy", text: "The roots are wet tonight. Something under the ridge is awake. I do not go in." });
      return lines;
    },
  },
  {
    id: "quill",
    name: "Quill",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: -332,
    z: -144.2,
    facing: 2.4,
    look: L("#8a7a60", "#8a7a58", { hair: "#e2d0a8", hairStyle: "parted", kit: "scholar", shirt: "#f4efe4", pants: "#4a4030", prop: "scroll", mouth: "smile", build: "tall", size: 1.09, nose: "line", face: "long", eyes: "#4a5870", eyeShape: "keen", skin: "#f0c8a8", boots: "#4a3a28" }),
    lines: ({ name, met }) => {
      const readCup = (met ?? []).includes("hush-carving");
      const readBoy = (met ?? []).includes("veyr-scrap");
      const lines: TalkLine[] = [
        { speaker: "Quill", text: `${name}. Ivy thinks I am a story. I think the town is loud.` },
        { speaker: "Quill", text: "They say the hill is empty. From here the stone door is only a speck of rock. I do not go." },
      ];
      if (readCup && readBoy) {
        lines.push({
          speaker: "Quill",
          text: "A cup for the sun. A boy who would not be a remainder. I will not tell you which one built the tower. The tower may not know either. That is allowed.",
        });
      } else if (readCup) {
        lines.push({ speaker: "Quill", text: "You read the cup. Good. Don't finish it. Finished stories get pinned to boards." });
      }
      if (seenCave()) lines.push({ speaker: "Quill", text: "Your boots are wet from underneath. I will not ask where." });
      else if (seenHush()) lines.push({ speaker: "Quill", text: "You found the bowl. Most people stop when the water gets loud." });
      return lines;
    },
  },
  {
    id: "silo",
    name: "Silo",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: -188,
    z: -174,
    facing: 1.2,
    look: L("#2a3a48", "#8a9aa0", { hair: "#e8e4d8", hairStyle: "short", kit: "coat", shirt: "#8a9aa8", pants: "#1a2428", elder: true, stoop: 0.03, mouth: "smile", build: "tall", size: 1.12, nose: "hook", face: "long", eyes: "#8a9088", eyeShape: "narrow", skin: "#e8c4a8", boots: "#3a3028" }),
    lines: ({ name, met }) => [
      { speaker: "Silo", text: `${name}. If the town counted you, walk back up. I am not a number.` },
      {
        speaker: "Silo",
        text: (met ?? []).includes("hush-carving")
          ? "You read the cup. Don't read it to them. They will pin it, and then it will be a quest, and then it will be dead."
          : "The tower measured the sun until the cup cracked. I live in the crack. That is all I will spend.",
      },
    ],
  },
  {
    id: "moss",
    name: "Moss",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: -232,
    z: -254,
    facing: 0.2,
    look: L("#3a5a38", "#8a9a48", { hair: "#7a8a70", hairStyle: "wavy", kit: "sweater", shirt: "#d8dcc8", pants: "#2a3a28", beard: true, elder: true, stoop: 0.08, mouth: "smile", build: "stocky", size: 0.96, wide: 1.08, nose: "wide", face: "round", eyes: "#4a7a48", eyeShape: "round", skin: "#c49670", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Moss", text: `${name}. Sun is a loud neighbor. I live under it.` },
      {
        speaker: "Moss",
        text: hushLogCleared()
          ? "You cut the log. The dark fits now. I did not ask. I am not sorry."
          : "A log sits across the south mouth. I do not chop. Chopping is a daylight idea.",
      },
    ],
  },
  {
    id: "vetch",
    name: "Vetch",
    world: "meadow",
    worldAt: true,
    x: -22,
    z: -112,
    facing: 0.8,
    look: L("#3a3428", "#8a7a58", { hair: "#2a1a12", hairStyle: "wavy", kit: "coat", shirt: "#9a8a70", pants: "#2a2418", hat: "wide", beard: true, mouth: "frown", build: "tall", size: 1.08, nose: "hook", face: "square", eyes: "#3a2418", eyeShape: "narrow", skin: "#b07a58", boots: "#2a1a14" }),
    lines: ({ name }) => [
      { speaker: "Vetch", text: `${name}. Daytime mouths lie politely. I only unpack after dark.` },
      { speaker: "Vetch", text: "Wren says her cousin left. The cousin says Wren is loud. I sell neither. I repeat them until one of you walks." },
    ],
  },
  {
    id: "hester",
    name: "Hester",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: -328.3,
    z: -149.7,
    facing: 0.4,
    look: L("#7a2a38", "#d4a060", { hair: "#8a3a22", hairStyle: "bun", kit: "dress", shirt: "#f0e0d8", pants: "#7a2a38", kerchief: "#d8a0a0", lashes: "long", mouth: "smile", build: "stocky", size: 0.97, nose: "button", face: "round", eyes: "#6b6a32", eyeShape: "round", skin: "#e8b898", boots: "#4a2a20" }),
    lines: ({ name, quests }) => {
      const told = (quests?.["arc:family"] ?? 0) >= 1;
      return [
        {
          speaker: "Hester",
          text: told
            ? `${name}. Pell kept the bowls. That is a whole town, in one pot. We are staying.`
            : `${name}. We came for a season. The lake kept the season. If Oakstead asks, we are visiting. If Pell asks, he still has our bowls.`,
        },
        { speaker: "Hester", text: "Nima is asleep in the grass. Don't wake her for a story. Stories can wait. This place does not do mornings the way town does." },
      ];
    },
  },
  {
    id: "nima",
    name: "Nima",
    world: "meadow",
    worldAt: true,
    stay: true,
    kid: true,
    x: -334,
    z: -151.2,
    facing: 1.1,
    look: L("#d49a68", "#e8dcc4", { hair: "#1a1410", hairStyle: "curly", kit: "pinafore", shirt: "#f4eadc", pants: "#b07a48", prop: "bread", lashes: "long", mouth: "smile", build: "stocky", size: 0.92, nose: "button", face: "round", eyes: "#3a2418", eyeShape: "wide", skin: "#c49670", boots: "#4a2a18" }),
    lines: ({ name, quests }) => [
      {
        speaker: "Nima",
        text: (quests?.["arc:family"] ?? 0) >= 1
          ? `${name}!! Tell Pell I want the heel. The bread one. Not the walking one.`
          : "Mama said not to ring bells. I don't have a bell. I have a stone that looks like a bun.",
      },
      { speaker: "Nima", text: "Pell gives heels. Mama says heels are for walking and for bread. I like the bread kind." },
    ],
  },
  {
    id: "hush-carving",
    name: "Carving",
    world: "meadow",
    worldAt: true,
    kind: "stone",
    x: -190,
    z: -178,
    facing: 0,
    lines: () => [
      { speaker: "Carving", text: "We measured the sun until it fit in a cup. The cup cracked." },
      { speaker: "Carving", text: "We left the tower standing so the crack would have shade." },
    ],
  },
  {
    id: "sack-tag",
    name: "Torn tag",
    world: "meadow",
    worldAt: true,
    kind: "note",
    x: -122,
    z: -214,
    facing: 0,
    lines: () => [
      { speaker: "Tag", text: "HOLT — four. Moved one sack to the dry-year bin." },
      { speaker: "Tag", text: "Do not let Cobb call this five. It is still four. — H" },
    ],
  },
  {
    id: "camp-ash",
    name: "Burned scrap",
    world: "meadow",
    worldAt: true,
    kind: "note",
    x: -104,
    z: -194,
    facing: 0,
    lines: () => [
      { speaker: "Scrap", text: "Three bedrolls. One sword broken at the guard. They let the fire eat the map." },
      { speaker: "Scrap", text: "The road on it goes west, then the charcoal stops." },
    ],
  },
  {
    id: "forgot-letter",
    name: "Folded letter",
    world: "meadow",
    worldAt: true,
    kind: "note",
    x: -238,
    z: -352,
    facing: 0,
    lines: () => [
      { speaker: "Letter", text: "Wren — if the town asks, I went to the low country." },
      { speaker: "Letter", text: "If you ask, I am where the water gets loud and then very quiet. I still set two bowls. — Ivy" },
    ],
  },
  {
    id: "veil-post",
    name: "Post",
    world: "meadow",
    worldAt: true,
    kind: "stone",
    x: -329,
    z: -149,
    facing: 0,
    lines: () => [
      { speaker: "Post", text: "Do not ring a bell here. The last one called a count that was not ours." },
      { speaker: "Post", text: "We took the clapper out and planted it. It did not grow." },
    ],
  },
  {
    id: "veyr-scrap",
    name: "Dropped page",
    world: "meadow",
    worldAt: true,
    kind: "note",
    x: 8,
    z: 36,
    facing: 0,
    lines: () => [
      { speaker: "Page", text: "The oak would not finish my name. It left a remainder. I will not be the remainder." },
      { speaker: "Page", text: "If a crown is the only thing that completes a count, then I will wear it. — V" },
    ],
  },
];

function inOldVillage(x: number, z: number) {
  return z < -48 && z > -140 && Math.abs(x) < 48;
}

function decorate(placed: NpcDef): NpcDef {
  if (placed.id === "rook") return placed;
  if (placed.kind && placed.kind !== "person") return placed;
  const orig = placed.lines;
  return {
    ...placed,
    lines: (ctx: TalkCtx) => {
      const thank = thanksRook(placed.name, ctx.name, placed.id);
      const extra = missMira(placed.name, ctx.name);
      const horse = noticeHorse(placed.name, ctx.name);
      const lines = orig(ctx);
      const head: TalkLine[] = [];
      if (thank) {
        live.rookThanked[placed.id] = true;
        head.push(thank);
      }
      if (extra && extra.text !== thank?.text) head.push(extra);
      if (horse) head.push(horse);
      const merged = !head.length ? lines : lines[0]?.text === head[0]?.text ? lines : [...head, ...lines];
      const out = addHeart(placed, ctx, weaveLife(placed, ctx, merged));
      // Run 436 ERRANDS: Oakstead villagers with a mini-quest (errands.ts) open with it.
      const errand = errandTalk(placed.id, ctx.name);
      const all = errand ? [...errand, ...out] : out;
      // Run 551 LIVING_TALK (Kal t1546u): a short living remark that changes with the time of day, where they are and
      // how often you've talked, so nobody says exactly the same thing every time.
      if (!all.length || placed.world !== "meadow") return all;
      const remark = remarkNow(placed, ctx.name);
      if (!remark || all.some((l) => l.text === remark)) return all;
      return [...all, { speaker: placed.name, text: remark }];
    },
  };
}

/** Brief 20 section 3: Garrow's lines. `met` holds "garrow" once you've talked to him. */
export function garrowLines({ name, met, gems, quests }: TalkCtx): TalkLine[] {
  const G = (text: string): TalkLine => ({ speaker: "Garrow", text });
  const fire = Boolean(gems?.ruby), water = Boolean(gems?.sapphire), sun = Boolean(gems?.emerald);
  // Run 234 (8-temple plan): the Cinder Pit is 5th now. Before its turn the stone sleeps and Garrow points on.
  const clearedNow = useGame.getState().worldsCleared ?? [];
  if (!fire && !clearedNow.includes("crater") && !craterTurn(clearedNow, quests)) {
    const nt = nextTemple(clearedNow);
    return [
      G(met.includes("garrow") ? `${name}! Back again? Good.` : `There you are, ${name}. I'm Garrow. I keep the Waystone.`),
      G("The three jewels are hidden in the temples. Keep looking!"),
      G("The stone under us is asleep. It wakes when your turn comes."),
      ...(nt ? [G(`Follow the jewel trail first. Next is ${TEMPLE_NAME[nt]}. ${TEMPLE_WHERE[nt]}`)] : []),
    ];
  }
  if (!met.includes("garrow")) {
    return [
      G((quests?.years ?? 0) >= 3 ? `There you are, ${name}. Seven years, and look how tall you got.` : `There you are, ${name}. Sword on your back. Shield on your arm. Good.`),
      G("I'm Garrow. I keep the Waystone."),
      G("See the three empty rings? Long ago, three jewels sat in them. Sun. Fire. Water."),
      G("Together they are a lock. They keep the door under the castle asleep."),
      G("A boy who wanted a crown stole them. He hid each jewel deep in the ground, with a beast to guard it."),
      G("The Waystone is the puzzle that finds them. But it can only feel one jewel at a time."),
      ...(fire
        ? [
            G("And you already carry the Fire Jewel! The first ring knows it."),
            ...(water ? [] : [G("Now the stone feels water. The pond south of Oakstead. Look for the swirl.")]),
          ]
        : [G("Right now it feels fire. Close. Very close."), G("Got the Fire Suit in your pack? Wear it where it's hot. Trust me."), G("Under us, in fact. Right under your feet."), G("Ah. It feels you too. Hold on to that shield!")]),
    ];
  }
  // Brief 20 phase 5: met him before the fall existed (phase 4 saves): the walk-in plays again, short.
  if (!fire && live.cine) {
    return [
      G(`There you are again, ${name}.`),
      G("The Waystone feels fire. Close. Very close."),
      G("Got the Fire Suit in your pack? Wear it where it's hot. Trust me."),
      G("Under us, in fact. Right under your feet."),
      G("Ah. It feels you too. Hold on to that shield!"),
    ];
  }
  if (fire && water && sun) {
    return [
      G(`Three rings. The Waystone is whole. That's the lock, ${name}.`),
      G("Take the jewels to the castle. The altar in the great hall has three holes. You know what to do."),
      G(`And ${name}? The oak's leaf looked greener this morning.`),
      ...(() => {
        const nt = nextTemple(clearedNow);
        return nt ? [G(`The jewel trail goes on too. Next is ${TEMPLE_NAME[nt]}.`)] : [];
      })(),
    ];
  }
  if (!fire) return [G(`The shaft goes straight down to the Cinder Pit, ${name}. Find the Fire Jewel. I'll keep the fire warm.`)];
  if (!water) {
    // Brief 20 phase 8: Garrow's second talk (you came back up the shaft), then the reminder once you've heard it.
    if ((quests?.wayMet ?? 0) < 3 && (quests?.heard_marsh ?? 0) < 1) {
      return [
        G(`${name}! You came back up! And you've got the Fire Jewel!`),
        G("Look, the first ring is lit. Feel that? Warm."),
        G("Now the stone feels water. The pond south of Oakstead. Look for the swirl."),
        G("Water is tricky. Swim when you have to. Climb out when you can."),
        G("The gap behind me is open now. The whole field is yours."),
      ];
    }
    return [G(`The pond, ${name}. The swirl in the middle. Jump right in.`), G("Kind, true, and brave. That's the whole trick.")];
  }
  // Brief 20 phase 11: Garrow's third talk (Water Jewel done) points you to Mossy Hollow; then a short reminder.
  if ((quests?.heard_cavern ?? 0) < 1) {
    return [
      G("Two rings! Fire and water. You're getting good at this."),
      G("Now the stone feels sunlight. Deep in the woods, past your own tree."),
      G("Mossy Hollow. The old roots there have been shut tight for years. Not anymore."),
    ];
  }
  return [
    G(`Mossy Hollow, ${name}. Past your own tree. The roots are open now.`),
    G("Kind, true, and brave. That's the whole trick."),
  ];
}

/** Run 430: remember each line's mood (and its reply branches') so the speaker's babble matches the words. */
function tagLines(lines: TalkLine[]): TalkLine[] {
  for (const l of lines) {
    tagMood(l.text, l.mood);
    for (const p of l.picks ?? []) tagLines(p.say);
  }
  return lines;
}

// Run 471 OAK_HILL: how far each Oakstead house moved (old green spot -> its terrace). Built here, not imported from
// house.tsx, because house.tsx and this file import each other.
const OAK_OLD_AT: Record<string, { x: number; z: number }> = {
  home: vWorld(-24, -66), ash: vWorld(16, -52), cabin: vWorld(24, -66), shop: vWorld(18, -42),
  oak0: vWorld(-14, -74), oak1: vWorld(-4, -64), farm: { x: 50, z: -98 },
};
const OAK_MOVED: Record<string, { dx: number; dz: number }> = Object.fromEntries(
  Object.entries(OAK_OLD_AT).map(([id, o]) => [id, { dx: OAK_HOUSE_AT[id]!.x - o.x, dz: OAK_HOUSE_AT[id]!.z - o.z }]),
);
let oakOrder = 0;
export const NPCS: NpcDef[] = distinctLooks([...NPCS_RAW, ...sceneNpcs(L)]).map((n) => {
  const placed0 =
    n.id === "ash" || n.worldAt
      ? n
      : n.world === "meadow" && inOldVillage(n.x, n.z)
      ? { ...n, x: vWorld(n.x, n.z).x, z: vWorld(n.x, n.z).z }
      : n;
  // Run 471 OAK_HILL: Oakstead moved up the village hill; its folk (and indoor folk with their houses) go with it.
  const placed = oakMoveNpc(placed0, OAK_MOVED, oakOrder++);
  const d = decorate(placed);
  return { ...d, lines: (ctx: TalkCtx) => tagLines(d.lines(ctx)) };
}).concat([
  {
    // Run 551 RUNNERS (NUM-92, Kal t1520u): not everyone strolls slowly. Tibby races up and down Oakstead's lowest path
    // (past the stall and the farm stairs) and blurts out her big news when you stop her.
    id: "tibby",
    name: "Tibby",
    world: "meadow",
    worldAt: true,
    kid: true,
    runs: true,
    x: 64,
    z: -299.3,
    facing: Math.PI / 2,
    route: [{ x: 64, z: -299.3 }, { x: 118, z: -299.0 }, { x: 184, z: -299.4 }, { x: 122, z: -300.3 }],
    look: L("#e86a8a", "#f0c040", { hair: "#c07a3a", hairStyle: "pigtails", kit: "dress", shirt: "#f6e6d0", mouth: "grin", build: "slim", size: 0.84, nose: "button", face: "round", eyes: "#4a6a9a", eyeShape: "wide", skin: "#f0c8a4", boots: "#a84a3a", blush: "#f09a9a" }),
    // Run 551: her birthday is one day in thirty; the day after she says so; other days she has playful lines.
    lines: ({ name }) => tibbyLines(name, gameDay(), talkTurn("tibby", Boolean(live.talking), live.talkNpc)),
  },
  {
    // Run 551 RUNNERS: Wim gallops along the second switchback, being a horse.
    id: "wim",
    name: "Wim",
    world: "meadow",
    worldAt: true,
    kid: true,
    runs: true,
    x: 84,
    z: -333.3,
    facing: Math.PI / 2,
    route: [{ x: 84, z: -333.3 }, { x: 140, z: -333.0 }, { x: 196, z: -333.4 }, { x: 140, z: -334.5 }],
    look: L("#4a7ac0", "#c9a227", { hair: "#3a2a1c", hairStyle: "messy", kit: "overalls", shirt: "#efe0c4", pants: "#5a4a3a", mouth: "grin", build: "slim", size: 0.9, nose: "button", face: "round", eyes: "#5a3a22", eyeShape: "round", skin: "#c8946c", boots: "#3a2820" }),
    lines: () => wimLines(gameDay(), talkTurn("wim", Boolean(live.talking), live.talkNpc)),
  },
  {
    // Brief 20 phase 4: Garrow the Waykeeper keeps the Waystone in Waystone Hollow (waystone.tsx). An older traveller
    // on the real villager rig: grey beard, long brown travelling coat, green scarf, walking staff. Until the walk-in
    // and the fall (phase 5) he points to the temple doors that exist today. No invented scripture; kid-safe.
    id: "garrow",
    name: "Garrow",
    world: "meadow",
    x: GARROW_AT.x,
    z: GARROW_AT.z,
    worldAt: true,
    stay: true,
    facing: 0.5,
    look: L("#3a4a30", "#6a8a38", { hair: "#6a6860", hairStyle: "wavy", kit: "coat", shirt: "#b8b090", pants: "#2a3220", scarf: "#3a6a38", beard: true, mustache: true, prop: "stick", mouth: "smile", build: "heavy", size: 1.10, wide: 1.12, nose: "hook", face: "square", eyes: "#b07a30", eyeShape: "narrow", skin: "#c49670", boots: "#3a2820" }),
    lines: (ctx) => garrowLines(ctx),
  },
  {
    // Run 502 RANCH (NUM-58, Kal's plan): the rancher by his hen pen on the green east of the sheep paddock. His four
    // hens got out; find them and throw them back into the pen for a drink bottle. He fills empty bottles with milk.
    id: "rancher",
    name: "Odo",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: 82,
    z: -283.2,
    facing: 0.2,
    look: L("#7a4a2a", "#c8a050", { hair: "#3a2a1c", hairStyle: "short", kit: "overalls", shirt: "#e8d8b0", pants: "#5a3a22", hat: "straw", mouth: "smile", build: "heavy", size: 1.08, nose: "button", eyes: "#4a3a2a", eyeShape: "round", skin: "#d8a880", boots: "#3a2820" }),
    lines: ({ name, quests }) => {
      const q = quests?.["ranch-q"] ?? 0;
      const mask = quests?.ranchHens ?? 0;
      let home = 0;
      for (let i = 0; i < 4; i++) if (mask & (1 << i)) home++;
      const all = home >= 4;
      const empty = (live.ranchEmpty ?? 0) > 0;
      const bottles = quests?.drinkBottles ?? 0;
      const milkPick: TalkPick = empty
        ? { label: "Milk, please!", say: [{ speaker: "Odo", text: "Fresh from this morning. A bottle holds two drinks. Enjoy!" }], act: "ranch-milk" }
        : { label: "Can I have milk?", say: [{ speaker: "Odo", text: bottles < 1 ? "You need a bottle first. Bring my hens home and I'll give you one." : "Your bottles are all full. Drink up and come back!" }] };
      if (q >= 2) {
        return [
          { speaker: "Odo", text: name + "! My hens are happy and home, thanks to you. Want some milk?", picks: [milkPick, { label: "Not now.", say: [{ speaker: "Odo", text: "Anytime, friend." }] }] },
        ];
      }
      if (q >= 1 && all) {
        return [
          { speaker: "Odo", text: "All four are back in the pen! You did it, " + name + ". Here, a bottle for you. Bring it back any time and I'll fill it with milk." },
          { speaker: "Odo", text: "Each drink of milk fills your hearts and gives you speedy feet for a little while. Two drinks in a bottle!", picks: [{ label: "Thank you!", say: [{ speaker: "Odo", text: "Thank you, hen hero!" }], act: "ranch-reward" }] },
        ];
      }
      if (q >= 1) {
        return [
          { speaker: "Odo", text: home > 0 ? home + " of 4 hens home. You can pick a hen up and throw it back into the pen." : "My hens wandered off. Pick one up and throw it back into the pen. They like flying, honestly." },
        ];
      }
      return [
        {
          speaker: "Odo",
          text: name + "! Oh, bother. My four hens got out of the pen and wandered off around the green.",
          picks: [
            { label: "I'll find them!", say: [{ speaker: "Odo", text: "Thank you! Pick each hen up and throw it back over the fence into the pen. Bring all four home and I'll give you a bottle." }], act: "ranch-start" },
            { label: "Where did they go?", say: [{ speaker: "Odo", text: "All around the green, pecking at anything. Listen for the clucking." }] },
          ],
        },
      ];
    },
  },
  {
    // NUM-97 CORN_MAZE: Friendly straw-hat Farmer Barnaby outside the Golden Corn Maze Start Arch.
    id: "corn_farmer",
    name: "Farmer Barnaby",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: FARMER_AT.x,
    z: FARMER_AT.z,
    facing: FARMER_AT.facing,
    look: L("#6a4e26", "#e4b84a", { hair: "#8a6234", hairStyle: "short", kit: "overalls", shirt: "#f4e6be", pants: "#566a38", hat: "straw", mouth: "smile", build: "heavy", size: 1.06, nose: "button", eyes: "#3f5a32", eyeShape: "round", skin: "#dfa97e", boots: "#4a301c" }),
    lines: ({ name, quests }) => {
      const won = (quests?.cornMazeWon ?? 0) >= 1;
      const bestMs = quests?.cornMazeBestMs ?? 0;
      const bestText = bestMs > 0 ? ` (Your best: ${(bestMs / 1000).toFixed(1)}s)` : "";
      if (live.cornMazeActive) {
        return [
          {
            speaker: "Farmer Barnaby",
            text: "The clock's still ticking, " + name + "! Want to restart from the Start Arch?",
            picks: [
              { label: "Restart the 30-second run!", say: [{ speaker: "Farmer Barnaby", text: "Fresh clock! Dash to the glowing golden Finish Arch!" }], act: "corn-maze-start" },
              { label: "Keep going!", say: [{ speaker: "Farmer Barnaby", text: "Go, go, go!" }] },
            ],
          },
        ];
      }
      if (won) {
        return [
          {
            speaker: "Farmer Barnaby",
            text: "Howdy, " + name + "! You blazed through my golden corn maze!" + bestText + " Hope that Giant Glowing Sword serves you well. Want to run the maze again for fun?",
            picks: [
              { label: "Let's race my best time!", say: [{ speaker: "Farmer Barnaby", text: "That's the spirit! On your mark — go!" }], act: "corn-maze-start" },
              { label: "Just visiting.", say: [{ speaker: "Farmer Barnaby", text: "My golden stalks are always open for a friendly sprint!" }] },
            ],
          },
        ];
      }
      return [
        {
          speaker: "Farmer Barnaby",
          text: "If you can make it through my corn maze in under 30 seconds, I'll give you something special!",
          picks: [
            { label: "I'm ready — start the 30s timer!", say: [{ speaker: "Farmer Barnaby", text: "Step right under the Start Arch and sprint for the glowing golden Finish Arch on the north side. On foot only — good luck!" }], act: "corn-maze-start" },
            { label: "Maybe in a minute.", say: [{ speaker: "Farmer Barnaby", text: "Take your time, " + name + ". I'll be right here with the stopwatch!" }] },
          ],
        },
      ];
    },
  },
  {
        // Run 502 RANCH (NUM-58): the tea seller on the west side of the green fills an empty bottle with tea.
    id: "teaseller",
    name: "Tilly",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: 93,
    z: -284,
    facing: 1.4,
    look: L("#8a4a5a", "#e0c070", { hair: "#6a3a22", hairStyle: "bun", kit: "dress", longHair: true, shirt: "#f0e0c8", mouth: "smile", size: 1.0, nose: "button", eyes: "#3a5a3a", eyeShape: "round", skin: "#e0b090", prop: "basket" }),
    lines: ({ name, quests }) => {
      const empty = (live.ranchEmpty ?? 0) > 0;
      const bottles = quests?.drinkBottles ?? 0;
      return [
        {
          speaker: "Tilly",
          text: "Hello, " + name + "! I make warm tea. Want some in a bottle?",
          picks: [
            empty
              ? { label: "Tea, please!", say: [{ speaker: "Tilly", text: "One bottle of warm tea. It fills your hearts and gives you speedy feet for a little while." }], act: "tea-fill" }
              : { label: "Tea, please!", say: [{ speaker: "Tilly", text: bottles < 1 ? "You'll need a bottle. The rancher Odo gives one away if you help with his hens." : "Your bottles are all full right now. Come back when one is empty!" }] },
            { label: "No, thanks.", say: [{ speaker: "Tilly", text: "Come back soon!" }] },
          ],
        },
      ];
    },
  },
  {
    // Run 148 SLEEPER: the napper south of the square (curious.tsx draws and places him; "arena" keeps the town
    // list from drawing a second one). Woken by a bomb, a thrown hen/pot/rock, a knife or a bump, he startles and
    // then opens this talk himself; live.napSay holds the line for what woke him.
    id: "napper",
    name: "Dozy",
    world: "arena",
    x: 0,
    z: 0,
    facing: 0,
    look: L("#c8b898", "#c45c48", { hair: "#a85a28", hairStyle: "messy", kit: "sweater", shirt: "#efe6d4", pants: "#6a5a40", kerchief: "#8a4030", prop: "basket", mouth: "smile", build: "heavy", size: 1.05, wide: 1.12, nose: "button", face: "round", eyes: "#6a4424", eyeShape: "narrow", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Dozy", text: live.napShout || "Huh?!" },
      { speaker: "Dozy", text: (live.napSay || "I was asleep.").replaceAll("{name}", name) },
    ],
  },
  {
    // Run 209 FIELD_LIFE (Payton): a traveling shopkeeper on the east Field road, not Bess in town.
    id: "kettle",
    name: "Kettle",
    world: "meadow",
    x: 112,
    z: -102,
    worldAt: true,
    stay: true,
    facing: -1.2,
    look: L("#8a5a30", "#d4b060", { hair: "#7a5a38", hairStyle: "wavy", kit: "apron", apron: "#d8c8a8", shirt: "#efe0d0", pants: "#5a3a20", hat: "straw", kerchief: "#3a5a78", prop: "basket", mouth: "smile", build: "stocky", size: 1.04, wide: 1.08, nose: "wide", face: "broad", eyes: "#4a5870", eyeShape: "round", skin: "#d4a07a", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Kettle", text: `${name}. I walk the Field with a pack, not a stall. Hearts and snacks if you have glimmers. I move with the sun.` },
      { speaker: "Kettle", text: "If you need a real shop, Bess keeps the board in Oakstead. I just happen to be on the road." },
    ],
  },
  {
    // A Field farmer, separate from Holt by the village rows.
    id: "barley",
    name: "Barley",
    world: "meadow",
    x: -110,
    z: -56,
    worldAt: true,
    stay: true,
    facing: 0.8,
    look: L("#a88848", "#c4a060", { hair: "#d8c490", hairStyle: "wavy", kit: "smock", shirt: "#efe6d0", pants: "#6a5a30", hat: "straw", beard: true, prop: "pitchfork", mouth: "smile", build: "stocky", size: 1.03, nose: "wide", face: "square", eyes: "#4a7a48", eyeShape: "round", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Barley", text: `${name}. These west rows are mine. The dirt is good if you let it rest.` },
      { speaker: "Barley", text: "Holt counts sacks in town. I count clouds. If the flowers look brighter today, that is the Field being kind." },
    ],
  },
  {
    // A lost explorer out on the north-east Field.
    id: "orrin",
    name: "Orrin",
    world: "meadow",
    x: 128,
    z: 8,
    worldAt: true,
    stay: true,
    facing: Math.atan2(-40 - 128, -24 - 8),
    look: L("#5a4a38", "#c4a060", { hair: "#c8c4b8", hairStyle: "wavy", kit: "coat", shirt: "#c4b090", pants: "#3a3a30", hat: "wide", beard: true, prop: "scroll", mouth: "smile", elder: true, stoop: 0.08, build: "slim", size: 1.06, nose: "hook", face: "long", eyes: "#4a5870", eyeShape: "keen", skin: "#e0b090", boots: "#3a2820" }),
    lines: ({ name }) => [
      { speaker: "Orrin", text: `${name}. I had a map, and then I had a wind. Now I have a hill and a guess.` },
      { speaker: "Orrin", text: "The Far Tower stands far out in the West woods. I walked that way once and still lost the path among the trees." },
    ],
  },
  {
    // Someone who saw Pip, with a clue line.
    id: "cora",
    name: "Cora",
    world: "meadow",
    x: -100,
    z: -40,
    worldAt: true,
    stay: true,
    facing: 0.3,
    look: L("#6a8ab0", "#e8c878", { hair: "#a85a28", hairStyle: "pony", longHair: true, kit: "pinafore", shirt: "#f4eee8", pants: "#4a6a88", prop: "flowers", lashes: "long", mouth: "smile", build: "slim", size: 0.99, nose: "button", face: "round", eyes: "#6aa0c8", eyeShape: "wide", skin: "#f0c8a8", boots: "#4a2a20" }),
    lines: ({ name }) => [
      { speaker: "Cora", text: `${name}. Have you heard the old story? Three jewels are hidden in the temples.` },
      { speaker: "Cora", text: "Together they open the trap door in Numeria Castle. If you are looking for the jewels, the temples are the trail I would follow." },
    ],
  },
  {
    // Run 212: Maple runs horse races through the flower Field (Payton).
    id: "maple",
    name: "Maple",
    world: "meadow",
    x: 56,
    z: -72,
    worldAt: true,
    stay: true,
    facing: 0.4,
    look: L("#8a3a28", "#d4a040", { hair: "#a83828", hairStyle: "braid", longHair: true, kit: "tunic", shirt: "#f0e0d4", pants: "#5a2a20", hat: "wide", lashes: "long", mouth: "smile", build: "slim", size: 0.98, nose: "pointy", face: "fine", eyes: "#c4a040", eyeShape: "keen", skin: "#e8b898", boots: "#3a2820" }),
    lines: ({ name, hasHorse }) => {
      const won = (useGame.getState().heartsFrom ?? []).includes("maple-race") || (useGame.getState().openedChests ?? []).includes("pay:maple-race-rupees");
      if (won) {
        return [
          { speaker: "Maple", text: `Yeehaw! Nice ridin'! ${name}, that was a pretty run through the flowers.` },
          { speaker: "Maple", text: "Want another go? Ride the gold ring to race the clock, or the purple ring to race my cousin Buck. He likes to talk big, but he's a good sport." },
        ];
      }
      return [
        { speaker: "Maple", text: `Name's Maple. I run the races through these flower fields, ${name}.` },
        { speaker: "Maple", text: hasHorse
          ? "Hop on Clover and ride through the gold ring to race the clock. Jump the logs and the little stream! A good time wins glimmers, and a great one wins a heart piece."
          : "Come back on a horse and I'll time you. The gold ring is a race against the clock. Jump the logs and the little stream!" },
        { speaker: "Maple", text: "The purple ring is a race against my cousin Buck. He likes to brag, and he rides a shiny black horse. Friendly as they come, just loud about it." },
      ];
    },
  },
  {
    // Run 214 DARK_WOODS (Payton): Mossbeard, a kind old wizard in the dark woods.
    id: "mossbeard",
    name: "Mossbeard",
    world: "meadow",
    x: -128,
    z: -156,
    worldAt: true,
    stay: true,
    facing: 0.7,
    look: L("#5b2d8c", "#c9a227", {
      hair: "#f2f0e6",
      beard: true,
      beardLong: true,
      size: 1.22,
      wide: 1.26,
      build: "heavy",
      kit: "robe",
      shirt: "#4a246e",
      pants: "#2a1840",
      stars: true,
      hat: "wizard",
      elder: true,
      stoop: 0.08,
      prop: "stick",
      mouth: "smile",
      nose: "bulb",
      bushyBrows: true,
      eyeShape: "wide",
      eyes: "#5eb3f0",
    }),
    lines: ({ name }) => [
      { speaker: "Mossbeard", text: "Ah, I've been expecting you!" },
      { speaker: "Mossbeard", text: `I am Mossbeard, ${name}. These woods keep a kind quiet, if you treat them gently.` },
      { speaker: "Mossbeard", text: "The woods whisper about three jewels hidden in the temples. If you are looking for them, follow the jewel trail." },
      { speaker: "Mossbeard", text: "If you want a little light in the dark, I can teach you to call the fireflies. The jar on my stump will help you remember." },
      { speaker: "Mossbeard", text: "I also keep simple potions. Red mends a tired heart. Blue makes your feet quick for a while. Green gives you a high jump for a while. They're on the stump — take what you can pay for." },
    ],
  },
]);

// NUM-186: appended so every earlier villager keeps its place. KneeBall.tsx draws his body.
{
  const at = flagManWorld();
  NPCS.push({
    // NUM-230: literal id, because a circular import can leave KNEE_FLAGMAN_ID unset while this runs.
    id: "kneeball-flagman",
    name: "Knee Ball Flag Man",
    world: "meadow",
    worldAt: true,
    stay: true,
    x: at.x,
    z: at.z,
    facing: at.yaw,
    look: L("#3a3a3e", "#f4f1e6", { hair: "#2a2018", skin: "#e0b090", boots: "#2a2018", pants: "#2e2e32" }),
    lines: ({ name }) => {
      const speaker = "Knee Ball Flag Man";
      // NUM-230: friends who said yes to a pickup game can start it with the flag man.
      const pickup = flagManPickupPick(speaker);
      return [
        { speaker, text: "Welcome to Knee ball, " + name + "! Everyone plays on their knees. Catch the ball where it lands, or go pick it up if it hits the ground." },
        // NUM-216: between tournaments the flag man says when the next one is.
        ...(pickup
          ? [{ speaker, text: "Your friends are ready for a friendly knee ball game! Want to start now?", picks: [pickup, { label: "Not yet", say: [{ speaker, text: "Okay! Come back when everyone is ready." }] }] }]
          : !canJoinTournament()
          ? [{ speaker, text: "There is no knee ball tournament right now. " + nextTournamentWords(hourOf(live.day)) }]
          : [{
          speaker,
          text: "Hold the pass button to aim, and let go to throw. Bump into someone with the ball to tackle them. Hit the other team's hay bales with the ball to score! Want to play on the Blue team?",
          picks: [
            { label: "Play!", say: [{ speaker, text: "Great! Get ready to play!" }], act: KNEE_JOIN_ACT },
            { label: "Not now", say: [{ speaker, text: "No problem! I'll be here when you want to play." }], act: KNEE_DECLINE_ACT },
          ],
        }]),
      ];
    },
  });
}

// NUM-249: Milo — the young hero's best friend in Alderhaven (rendered by BestFriend.tsx).
NPCS.push({
  id: FRIEND_ID,
  name: FRIEND_NAME,
  world: "meadow",
  x: FRIEND_HOME.x,
  z: FRIEND_HOME.z,
  facing: 0.35,
  look: {
    tunic: "#2f7d6e",
    sash: "#e07b28",
    shirt: "#efe5cf",
    scarf: "#e07b28",
    hair: "#7c4424",
    skin: "#efc09a",
    boots: "#7a5030",
    pants: "#4d463e",
    size: 0.78,
  },
  lines: ({ quests }) => {
    const stage = friendStageFromQuests(quests);
    if (stage === 0) {
      return [
        {
          speaker: FRIEND_NAME,
          text: "Hey! Do you wanna be friends?",
          picks: [
            {
              label: "Yes! Let's be friends!",
              say: [{ speaker: FRIEND_NAME, text: "Awesome! Come on, race you across the grass!" }],
              act: FRIEND_ACT_ACCEPT,
            },
            {
              label: "Not right now",
              say: [{ speaker: FRIEND_NAME, text: "Aw, okay! Come find me if you change your mind!" }],
              act: FRIEND_ACT_DECLINE,
            },
          ],
        },
      ];
    }
    if (stage === 1) {
      return [
        {
          speaker: FRIEND_NAME,
          text: "Yeah! We make the best team! Let's go explore and watch out for monsters!",
        },
      ];
    }
    const idleIdx = Math.floor(live.playT) % 2;
    return [
      {
        speaker: FRIEND_NAME,
        text:
          idleIdx === 0
            ? "Hey best friend! Wish I could still come fight monsters with you."
            : "Don't tell my mom, okay? Beat up a monster for me!",
      },
    ];
  },
});

export function npcsIn(world: WorldId): NpcDef[] {
  const lineupIds =
    typeof window !== "undefined"
      ? (window as unknown as { __npcLineup?: { ids?: string[] } }).__npcLineup?.ids
      : undefined;
  if (lineupIds?.length) {
    const want = new Set(lineupIds);
    return NPCS.filter((n) => want.has(n.id) && (!n.kind || n.kind === "person"));
  }
  return NPCS.filter((n) => {
    if (n.world !== world) return false;
    // Run 177 OAKSTEAD_SMALL: Gale's balloon is gone; hide her. Drop NPCs whose home building was retired.
    if (n.id === "gale") return false;
    if (n.id === FRIEND_ID) return false; // Rendered by BestFriend.tsx
    if (n.indoor && !houseLive({ id: n.indoor, world: "meadow" })) return false;
    // Run 177 OAKSTEAD outdoor polish: drop outdoor villagers tied to retired cottages / empty mill crowd.
    if (["oak2", "oak3", "oak4", "oak5", "oak6", "pell"].includes(n.id)) return false;
    if (!n.kind || n.kind === "person") {
      if (live.house === "eatery") {
        const diners = ["pell", "cobb", "oak0", "oak1", "oak2", "oak4", "oak5", "oak6", "holt", "mira", "nora"];
        if (live.dinner?.arrived && !live.dinner.left && live.dinner.who) diners.push(live.dinner.who);
        return diners.includes(n.id);
      }
      if (n.indoor) {
        if (n.indoor === "eatery") return false;
        if (live.house !== n.indoor) return false;
        if (n.indoor === "inn") {
          if (live.innInRoom) return false;
          if (n.id === "lila") return live.innFloor === 0;
          if (n.id === "gil") return live.innFloor === 1;
          if (n.id === "mae") return live.innFloor === 2;
        }
        return true;
      }
      if (n.id === "pip") return live.house === "home";
      if (n.id === "nana") return live.house === "cabin";
      if (n.id === "ash" && live.house === "ash") return true; // NUM-143: Ash trains inside his hall and can be talked to there
      if (n.id === "dusk") return live.night && !live.house && !live.rookFight;
      if (n.id === "silo") return !live.house && seenHush();
      if (n.id === "moss") return !live.house && seenCave();
      if (n.id === "hester" || n.id === "nima") return !live.house && seenVeil();
      if (n.id === "vetch") {
        const h = gameClock().h;
        if (!(h >= 20.4 || h < 5.2)) return false;
      }
      if (live.house) return false;
      if (n.worldAt) return true;
      if (world !== "meadow") return true;
      return inVillage(n.x, n.z);
    }
    if (n.indoor) return live.house === n.indoor;
    if (live.house) return false;
    return n.kind === "sign" || n.kind === "note" || n.kind === "stone" || n.kind === "well";
  });
}

export function npcById(id: string): NpcDef | undefined {
  return NPCS.find((n) => n.id === id);
}

/** People drawn in the world who are not on the town list. Still let you talk. */
const PASSER: Record<string, { name: string; say: string }> = {
  "meadow-kid-a": { name: "Lark", say: "{name}!! Don't step on my chalk. The square is a map and I am not done." },
  "meadow-kid-b": { name: "Ned", say: "{name}. I'm guarding this spot. You can stand next to it. You cannot have it." },
  "m-merch": { name: "Traveler", say: "{name}. I only unpack when the hour is right. Eight glimmers for a sweet, if you catch me." },
  "m-stranger": { name: "Stranger", say: "{name}. I took a wrong path. Point me at the well and I will not ask twice." },
  "m-kid1": { name: "Dot", say: "We're racing. Don't tell Wren. She says the square is not a racetrack. It is." },
  "m-kid2": { name: "Jem", say: "{name}!! Dot cheats. She starts early. I start louder. That makes us even." },
  // Run 329 ROUND_CITY: Ringhold townsfolk out for a stroll.
  "ring-folk-0": { name: "Rowan", say: "Welcome to Ringhold, {name}! Round wall, round roads. You can't get lost. I do anyway." },
  "ring-folk-1": { name: "Tamsin", say: "I walk the whole ring road every morning. Forty laps! ...Fine. Four." },
  "ring-folk-2": { name: "Brock", say: "The big gates open by themselves when you walk up. I still knock. Manners, {name}." },
  "ring-folk-3": { name: "Wynn", say: "Count the houses for me, {name}? I got to sixty-two and a cat walked by." },
  "ring-folk-4": { name: "Old Hollis", say: "I helped lay these cobbles. Not one blade of grass gets through. Not one!" },
  "ring-folk-5": { name: "Pell", say: "Climb the wall? No, no. You look at the wall. The wall looks at the fields." },
  "ring-folk-6": { name: "Juniper", say: "At night every lantern in the city lights up. Stay and see it, {name}!" },
  "ring-folk-7": { name: "Marlo", say: "The fountain's in the very middle. Everything in Ringhold points to it." },
};

export function passerBy(id: string): { id: string; name: string; lines: (hero: string) => TalkLine[] } | undefined {
  const townFolk = townVillagerById(id);
  // NUM-230: New Town villagers can be asked to play a pickup knee ball game.
  if (townFolk) return { id, name: townFolk.name, lines: () => withPickupPicks(id, townFolk.lines.map((text) => ({ speaker: townFolk.name, text }))) };
  // NUM-104 MALVERAK_AMBUSH: disguised backpack travelers, friendly for two lines, then "For King Malverak!"
  if (isAmbushId(id)) return { id, name: "Traveler", lines: (hero: string) => ambushLines(id, hero) as TalkLine[] };
  const folk = folkById(id); // Run 416 ALIVE_FOLK
  if (folk) return { id, name: folk.name, lines: (hero: string) => folkLines(id, hero) as TalkLine[] };
  const p = PASSER[id];
  if (!p) return undefined;
  return {
    id,
    name: p.name,
    lines: (hero: string) => errandTalk(id, hero) ?? [{ speaker: p.name, text: p.say.replaceAll("{name}", hero) }],
  };
}

const TALES: Record<string, string> = {
  "oak-note": "The Oak pinned a note: Ash has a blade — or a cedar on the keep road does.",
  ink: "East of Pell’s table, a loft still keeps the first drawings of the Vale.",
  mira: "The Oak chose a child who still counted true. The Fallen King would not leave a leftover.",
  tallow: "The sheep come home one short when a remainder walks.",
  nora: "A peddler sold chalk to the Fallen King, and pretends he did not.",
  willow: "Willow kept a seat for the boy who would not finish.",
  cobb: "The smaller gardener jumps Holt’s rows after dark.",
  rook: "The castle sits north of Oakstead, up the long green hill.",
  ash: "Ash trains east of the square, by the sheep fence.",
  flint: "Flint at the forge buys rocks the crater coughs up.",
  bramble: "Bramble’s scarecrow is losing to crows. A swing would help.",
  fern: "Fern pins Oakstead’s whispers to the board by the fire.",
  finn: "Finn sits the pond dock and sells the catch to Pax.",
  juniper: "Juniper fishes at the lake in overalls, and keeps a little pond for her fish.",
  gale: "Gale keeps a balloon out in the east field, by the old ruin. Ten glimmers, and she flies you anywhere on her map.",
  ivy: "Wren's cousin Ivy did not go to the low towns. She still sets two bowls.",
  quill: "Quill watches the castle as a tooth of stone and will not finish the tower's story.",
  silo: "Silo lives in the crack of a cup that used to hold the sun.",
  hester: "A family kept the season on a lake that is not on Fern's board.",
  cairn: "Crownward keeps the count. The sash is cream and gold.",
  holm: "The capital sits in front of the keep. Oakstead is the village that feeds it.",
};

export function heardTales(met: string[]): string[] {
  return met.map((id) => TALES[id]).filter((t): t is string => Boolean(t));
}

/** Brief 20 phase 6: Tess talks about bombs once you have the Bomb Bag (from the Fire Temple, or an old save). */
function hasBombsNow() {
  return Boolean(useGame.getState().hasBombs);
}
