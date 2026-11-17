/**
 * Run 89: what the helper bubble (bottom right, QuestWhisper) may say.
 *
 * Payton (11): it talked too often and said odd grown-up things ("The last door believed you."). Now it speaks:
 *  - tip:  the FIRST time an enemy kind notices you, ever: its name and what really beats it (checked against the
 *          combat code in WorldCanvas: elementBonus, the glyphite guard, the boss guard, the hop/lunge/charge/kite AI).
 *          Seen kinds are kept in the save as quests[`seen-<kind>`] (old saves have none, so the tips just show once).
 *  - act:  a short reply to something you just did (a wrong answer, out of bombs, not enough rupees, a wrong pad).
 *  - help: a plain-words line you need (a control, where to go next, what opens a shut door). Rare: each line at
 *          most once every 10 minutes, and never within 40 s of the last help line.
 * Every other live.hint line (hundreds of jokes and asides) is dropped. Q (Listen) still answers when you ask.
 * The maps rewrite at display time, so an unknown or edited line stays quiet instead of leaking odd text.
 */
import { useGame } from "./store";
import { LISTEN_PLAIN, LISTEN_PLAIN_RX } from "./listenPlain";

export type CompanionSay = { text: string; kind: "act" | "help" };

/** First-sighting tips, one per enemy kind. Keep them short enough for a 10-year-old. */
export const FOE_TIPS: Record<string, string> = {
  plusling: "That's a Gray Fang! It backs up, then charges. Step aside and hit it. A fire sword hurts it more.",
  timesprout: "That's a Grove Lizard! It runs back and spits at you. Chase it and hit it. An ice sword hurts it more.",
  glyphite: "That's a Stone Lizard! It blocks hits from the front. Hit it from behind, or right after it swings.",
  emberling: "That's an Ash Lizard! It stops, then jumps at you. Step aside, then hit it. An ice sword hurts it more.",
  driplet: "That's a Bog Lizard! It hops and spits. Hit it when it stops and opens its mouth.",
  umbral: "That's a Snow Fang! When it gets hurt, it runs away. Chase it and finish it.",
  sandwight: "That's a Waste Lizard! It calls its friends. Run up close and hit it fast.",
  warden: "That's the Temple Warden! It blocks your sword. Wait for it to jump at you. When it sits down tired, hit it.",
  remainder: "That's the Lizard King! It blocks your sword. Wait for it to jump at you. When it sits down tired, hit it.",
  leftover: "That's the Last Shadow! It blocks your sword. Wait for it to jump at you. When it sits down tired, hit it.",
};

/** Set by noteFoe; OverworldScreen shows it first and clears it. */
export const companion = { tip: "" };

/** Call when a foe of this kind notices you. Shows its tip once per save. */
export function noteFoe(kind: string, tipOverride?: string) {
  const tip = tipOverride ?? FOE_TIPS[kind];
  if (!tip) return;
  const g = useGame.getState();
  const key = `seen-${kind}`;
  if ((g.quests?.[key] ?? 0) > 0) return;
  g.setQuest(key, 1);
  companion.tip = tip;
}

const ACT: Record<string, string> = {
  // temple puzzles: only the "that was wrong" lines (a right step already chimes)
  "Not that one. Watch the song again.": "Wrong one. Watch the lights again.",
  "Not that one. Look at the pictures on the wall.": "Wrong one. Look at the picture on the wall.",
  "Wrong stone. The wall still knows the order.": "Wrong pad. The wall shows the order.",
  "The fires went out. The wall counts them.": "Wrong bowl. The fires went out. The wall shows the order.",
  "It won't budge that way.": "It won't move that way.",
  // items and buttons
  "Out of bombs.": "Out of bombs.",
  "Out of seeds.": "Out of seeds.",
  "Out of arrows.": "Out of arrows.",
  "Can't use that here.": "You can't use that here.",
  "Not enough rupees.": "Not enough rupees.",
  "Not enough rupees for steak.": "Not enough rupees for steak.",
  "Not enough rupees for eggs.": "Not enough rupees for eggs.",
  "Your wallet cannot take another rupee.": "Your wallet is full.",
  "Pax shrugs. Your wallet is full.": "Your wallet is full.",
  // math checks: right / wrong
  "Wrong. The lock bites.": "Not quite. Try again.",
  "Wrong. The chest bites back.": "Not quite. Try again.",
  "Wrong. The menu bites.": "Not quite. Try again.",
  "Wrong. He is still growing.": "Not quite. Try again.",
  "The door stays shut. Try again.": "Not quite. Try again.",
  "The chest stays shut. Try again.": "Not quite. Try again.",
  "The hole stays shut. Try again.": "Not quite. Try again.",
  "The lock yields.": "Right! It opened.",
  "One more proof.": "One more!",
  // Run 143 calm-spot math (signs, talk, doors, bonus problems)
  "Not quite. Try once more.": "Not quite. Try once more.",
  "The door stays shut. Try again when you're ready.": "The door stays shut. Try again when you're ready.",
  "The door opens. It stays open now.": "Right! The door stays open now.",
  "Now you can read it!": "Right! Now you can read it.",
  "Still blurry. Try again any time.": "Still blurry. Try again any time.",
  "Good try! Let's talk anyway.": "Good try! Let's talk anyway.",
  "Nice! You got 5 rupees.": "Nice! You got 5 rupees.",
  "No bonus this time. Good try!": "No bonus this time. Good try!",
};

const HELP: Record<string, string> = {
  // closed temple doors (puzzleLayer DOOR_SAYS)
  "Locked. A small key opens it.": "Locked. You need a small key.",
  "Locked. A second small key opens it.": "Locked. You need one more small key.",
  "A great lock. It needs the big key.": "This big lock needs the big key.",
  "Shut. Weigh down the plates in this room.": "Closed. Push the stones onto the plates in this room.",
  "Shut. A switch somewhere opens it.": "Closed. Find the switch and hit it.",
  "Shut. Another switch opens it.": "Closed. Solve this room's puzzle to open it.",
  "Barred from the other side.": "This door opens from the other side.",
  "Shut. The numbered pads open it.": "Closed. Step on the number pads in the right order.",
  "Shut. The eyes are watching for something.": "Closed. Hit the eyes in the right order.",
  "Shut. Something far off opens it.": "Closed. Hit the far eye with your sling.",
  "Shut. Beat the Snapjaws in this room.": "Closed. Beat the Snapjaws in this room.",
  "Locked tight. A small key would open it.": "Locked. You need a small key.",
  // temple puzzle starts
  "Watch the lights. Then copy them.": "Watch the lights. Then hit them in the same order.",
  "Now you. Same order.": "Your turn. Same order.",
  "Sun Hollow. Gold stone on gold. Fire stone on fire.": "Push each stone onto the plate of the same color.",
  // controls and items
  "Hold F to push or pull the stone.": "Hold F to push or pull the stone.",
  "Hit the dummies. V slashes. Hold V to spin.": "Hit the dummies. Press V to swing. Hold V to spin.",
  "Hit him or F. Prove the number. R holds your shield.": "Hit him, or press F to answer. Hold R to use your shield.",
  "Ash: This is yours. Hit V. That’s a slash.": "Ash: This is yours. Press V to swing it.",
  "Ash: Wrong. Hold V — a big spin.": "Ash: Now hold V for a big spin.",
  "Throwing axes. Equip them. V throws. They stick.": "Throwing axes! Pick them in the Backpack. Press V to throw.",
  "A wind cloth. Jump off something high. Up goes up. Down goes down.": "A wind cloth! Jump off something high to glide.",
  "This wall looks weak. A bomb might do it.": "This wall has cracks. Try a bomb.",
  "The water drags at your legs. Hold Shift to push through.": "Deep water is slow. Hold Shift to push through.",
  "The water drags at your legs. Push the stick all the way to wade through.": "Deep water is slow. Push the stick all the way.",
  "Too narrow for the horse. Hop off here.": "Too narrow for the horse. Get off here.",
  "She waits outside. Hop off to go in.": "Get off the horse to go inside.",
  "The inn clock. Swing once for each hour.": "The inn clock. Swing once for each hour.",
  "Now hit F to shake the tree.": "Now press F to shake the tree.",
  "Now hit F to pick the mushroom.": "Now press F to pick the mushroom.",
  // where to go next
  "Race to the well. Twelve counts.": "Race to the well!",
  "Go in Ash’s hall. He has a sword for you.": "Go in Ash’s hall. He has a sword for you.",
  "Ash will walk with you to Pell’s.": "Ash will walk with you to Pell’s.",
  "Ash walks with you to Pell’s.": "Ash will walk with you to Pell’s.",
  "Ash is with you. West of town. Ring of stones.": "Go west of town to the ring of stones. Ash is coming too.",
  "Walk into the light. Green Forest is first.": "Walk into the light. Green Forest is next.",
  "Walk into the light. Proof Ridge is first.": "Walk into the light. Proof Ridge is next.",
  "He took the light. Go in the castle.": "Go in the castle.",
  "The last hall. Walk to the light.": "Walk into the light at the end of the hall.",
};

const HELP_RX: [RegExp, (m: RegExpMatchArray) => string][] = [
  // Run 235 Far Tower high door (farDoor.ts farDoorNearHint): the gold ring for the grappling hook.
  [/^(A gold ring shines up by a high door!.*|A door, way up high, with a gold ring above it\..*|The high door(?:\. Hook| is up there).*)$/, (m) => m[1]!],
  [/^You learned (.+?)\. (.+)$/, (m) => `You learned ${m[1]}! ${m[2]}`],
  [/^Room (\d+)\. Stairs on the right, then a landing, then left\.$/, (m) => `Your room is ${m[1]}. Take the stairs on the right, then go left.`],
];
const ACT_RX: [RegExp, (m: RegExpMatchArray) => string][] = [
  // Run 235 Far Tower high door (farDoor.ts farDoorLines): what the lock marks mean, after the hook cutscene.
  [/^(The high door (?:has \d+ marks|swings open).*)$/, (m) => m[1]!],
  [/^(\d+) more\.$/, (m) => `${m[1]} more!`],
  // Brief 20 phase 3: Ash's friendly blocker at the edge of Oakstead and his shield gift (townKit.ts, AshHall).
  [/^(Ash: (?:Whoa, .+! Not without a sword AND a shield|A shield and no sword|Not without a shield|And a shield\.|Good spin\. Here, your shield).*)$/, (m) => m[1]!],
  // Run 158 b37 outfit hazard lines (relicPlay.tsx) were never let through; they name the outfit to wear.
  [/^This place hurts! Wear the (.+) \(Backpack, Clothes\)\.$/, (m) => `This place hurts! Put on the ${m[1]} (Backpack, Clothes).`],
  [/^Ouch! You need the (.+)\.$/, (m) => `Ouch! You need the ${m[1]}.`],
  // Brief 20 phases 6 and 9a: sealed in a temple (WorldCanvas) and the swirl drop-in's first line; never let through before.
  [/^(No way back up(?: the swirl)?\. Find the (?:Fire|Water) Jewel - the way out is past the beast that guards it\.)$/, (m) => m[1]!],
  [/^(Find the Water Jewel\. Swim to the steps\.)$/, (m) => m[1]!],
  [/^(The rafts float up into a line!)$/, (m) => m[1]!],
  [/^(Snapjaw! Its front shell is too hard\. Get behind it\.)$/, (m) => m[1]!],
  [/^(Clank! Hit it from behind\.)$/, (m) => m[1]!],
  [/^(All the Snapjaws are beaten\. The door opened!)$/, (m) => m[1]!],
  [/^(The current pulls you round!)$/, (m) => m[1]!],
  [/^(Too high to climb\. Use the hookshot on a gold ring!)$/, (m) => m[1]!],
  [/^(Too high to climb out here\. Something in this room might pull you across\.)$/, (m) => m[1]!],
  [/^(Gold rings! Aim the hookshot at one and it pulls you over\.)$/, (m) => m[1]!],
  [/^(Hit a gate's wheel with your sword to open or shut it\.)$/, (m) => m[1]!],
  [/^(\d+(?: \+ \d+)* = \d+! The water drains away\.)$/, (m) => m[1]!],
  [/^(Open gates: \d+(?: \+ \d+)* = \d+\. The wall says \d+\.)$/, (m) => m[1]!],
  [/^(All the gates are shut\.)$/, (m) => m[1]!],
  [/^(Drift Jelly! Don't touch it\. Pop it with your sword\.)$/, (m) => m[1]!],
  [/^(Bzzt! Drift Jellies zap\. Pop them from a sword's length away\.)$/, (m) => m[1]!],
  [/^(The channel is dry\. A stone path leads across!)$/, (m) => m[1]!],
  [/^(The current is too strong to swim(?: across)?!(?: Hook the gold rings across\.)?)$/, (m) => m[1]!],
];

/** Map a live.hint line to what the bubble says, or null to stay quiet. */
export function companionLine(raw: string): CompanionSay | null {
  if (ACT[raw]) return { text: ACT[raw]!, kind: "act" };
  if (HELP[raw]) return { text: HELP[raw]!, kind: "help" };
  for (const [rx, f] of ACT_RX) {
    const m = raw.match(rx);
    if (m) return { text: f(m), kind: "act" };
  }
  for (const [rx, f] of HELP_RX) {
    const m = raw.match(rx);
    if (m) return { text: f(m), kind: "help" };
  }
  return null;
}

/** Listen (Q) answers come only when you ask; odd or grown-up ones get plain words (listenPlain.ts, Run 90). */
export function listenLine(raw: string) {
  const plain = LISTEN_PLAIN[raw];
  if (plain) return plain;
  for (const [rx, f] of LISTEN_PLAIN_RX) {
    const m = raw.match(rx);
    if (m) return f(m);
  }
  return raw;
}

/** How long help must wait after the last help line, and how often the same help line may come back. */
export const HELP_GAP_MS = 40000;
export const HELP_REPEAT_MS = 600000;
