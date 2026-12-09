/**
 * Run 430 VILLAGE_SCENES (Payton 12/9): little scenes around Oakstead that make the village feel alive. A grown-up
 * sits with a toddler on his lap telling spooky campfire tales ("Ghosts aren't real!" floats over the little one),
 * two toddlers play tag, and an old sailor swaps tall tales with Grandma Hilda. Overhead snippets live in
 * ambientTalk.ts; the lap/sit poses in SCENE_POSE are read by the villager rig (actors.tsx N64Person).
 * Kid-friendly, no story spoilers.
 */
import type { HumanLook } from "./world3d/actors";
import type { NpcDef, TalkLine } from "./dialogue";

type Look = (tunic: string, sash: string, extra?: Partial<HumanLook>) => HumanLook;

/** Where each scene sits (world coords, Oakstead green). Checked clear of houses and props in QA. */
/** The little ones playing in Oakstead's scenes (the lap-sitter and the two tag players), for Wren's counting errand. */
export const SCENE_KIDS = ["dot", "pim", "lulu"];

export const SCENE_AT = {
  // Run 436: moved off the sign/lamp post that stood in front of them at (2.4, -80.5).
  lap: { x: 6.3, z: -86.4, yaw: 0.35 },
  tag: { x: -3.2, z: -79.5 },
  chat: { x: 14.2, z: -88.6 },
} as const;

const fwd = (yaw: number, d: number) => ({ x: -Math.sin(yaw) * d, z: -Math.cos(yaw) * d });
const lapSpot = (() => {
  const f = fwd(SCENE_AT.lap.yaw, 0.3);
  return { x: SCENE_AT.lap.x + f.x, z: SCENE_AT.lap.z + f.z };
})();

/** Sit / lap poses: `sit` = seated; `lift` = extra height (m) above the ground, e.g. on a grown-up's knees. */
export const SCENE_POSE: Record<string, { sit?: boolean; lift?: number }> = {
  fen: { sit: true },
  dot: { sit: true, lift: 0.3 },
};

export function sceneNpcs(L: Look): NpcDef[] {
  const say = (speaker: string, text: string, mood?: TalkLine["mood"]): TalkLine => ({ speaker, text, mood });
  return [
    {
      id: "fen",
      name: "Uncle Fen",
      world: "meadow",
      worldAt: true,
      stay: true,
      x: SCENE_AT.lap.x,
      z: SCENE_AT.lap.z,
      facing: SCENE_AT.lap.yaw,
      look: L("#5a6a3a", "#b08a40", { hair: "#4a3020", hairStyle: "messy", kit: "vest", shirt: "#e8dcc4", pants: "#3a3020", beard: true, mouth: "smile", build: "stocky", nose: "round", face: "broad", eyes: "#5a4a2a", skin: "#d8a880" }),
      lines: ({ name }) => [
        say("Uncle Fen", `Shh, ${name}, I'm right at the spooky part.`, "neutral"),
        say("Uncle Fen", "I'm telling them about the forest right behind this village, trying to scare them so they won't wander in there.", "happy"),
        {
          speaker: "Uncle Fen",
          text: "Dot keeps saying ghosts aren't real. Think I should make the story scarier?",
          mood: "surprised",
          picks: [
            { label: "Yes! Add a howl!", say: [say("Uncle Fen", "Ooo-OOOO! ...See? She's hiding in my beard now. Works every time.", "happy")] },
            { label: "Nah, she's too little.", say: [say("Uncle Fen", "You're right. A nice story about a sleepy bunny instead, then.", "sleepy")] },
            { label: "Ghosts AREN'T real.", say: [say("Uncle Fen", "Don't you start too! Now I've got TWO of you.", "grumble")] },
          ],
        },
      ],
    },
    {
      id: "dot",
      name: "Dot",
      world: "meadow",
      worldAt: true,
      stay: true,
      kid: true,
      x: lapSpot.x,
      z: lapSpot.z,
      facing: SCENE_AT.lap.yaw,
      look: L("#d88aa0", "#f0d0a0", { hair: "#c88a3a", hairStyle: "pony", longHair: true, kit: "pinafore", shirt: "#f8f0e4", pants: "#c87a90", mouth: "smile", nose: "button", face: "round", eyes: "#4a7aaa", eyeShape: "wide", skin: "#f0c8a8" }),
      lines: () => [
        say("Dot", "Ghosts aren't real! Uncle Fen is just being silly-billy.", "happy"),
        say("Dot", "...They aren't real, right?", "scared"),
      ],
    },
    {
      id: "pim",
      name: "Pim",
      world: "meadow",
      worldAt: true,
      kid: true,
      x: SCENE_AT.tag.x,
      z: SCENE_AT.tag.z,
      facing: 1.2,
      look: L("#4a7ac0", "#e0c060", { hair: "#3a2414", hairStyle: "curly", kit: "overalls", shirt: "#f4e8d0", mouth: "smile", nose: "button", face: "round", eyes: "#5a3a22", eyeShape: "wide", skin: "#a8744c" }),
      lines: () => [
        say("Pim", "Tag! You're it! No tag-backs!!", "happy"),
        say("Pim", "Lulu is SO slow. I'm the fastest in the whole village. Maybe the whole world.", "happy"),
      ],
    },
    {
      id: "lulu",
      name: "Lulu",
      world: "meadow",
      worldAt: true,
      kid: true,
      x: SCENE_AT.tag.x + 1.8,
      z: SCENE_AT.tag.z - 0.6,
      facing: 4.2,
      look: L("#e0a040", "#7aa050", { hair: "#1e1410", hairStyle: "bun", longHair: true, kit: "dress", shirt: "#fff4e0", mouth: "smile", nose: "button", face: "round", eyes: "#3a2a1a", eyeShape: "wide", skin: "#7a5038" }),
      lines: ({ name }) => [
        say("Lulu", "Hmph! Pim always says no tag-backs. That's not even a rule!", "grumble"),
        {
          speaker: "Lulu",
          text: `${name}, do you wanna play? You can be the dragon!`,
          mood: "happy",
          picks: [
            { label: "Rawr! I'm the dragon!", say: [say("Lulu", "AAAH! Run, Pim, RUN! ...Hee hee, again!", "surprised")] },
            { label: "Maybe later.", say: [say("Lulu", "Okaaay. Pim can be the dragon. He's good at grumpy faces.", "neutral")] },
            { label: "I'm too busy, sorry.", say: [say("Lulu", "Hmph. Grown-ups are ALWAYS busy.", "grumble")] },
          ],
        },
      ],
    },
    {
      id: "gus",
      name: "Salty Gus",
      world: "meadow",
      worldAt: true,
      stay: true,
      x: SCENE_AT.chat.x,
      z: SCENE_AT.chat.z,
      facing: -1.57,
      look: L("#2a3a5a", "#c84a3a", { hair: "#d8d4c8", hairStyle: "short", kit: "coat", shirt: "#eae2d0", pants: "#2a2a3a", scarf: "#c84a3a", beard: true, mustache: true, mouth: "smile", build: "heavy", nose: "round", face: "square", eyes: "#3a5a7a", eyeShape: "narrow", skin: "#c88a64", elder: true }),
      lines: ({ name }) => [
        say("Salty Gus", `Ahoy there, matey! ${name}, is it? Pull up a barrel and lend me yer ears.`, "happy"),
        {
          speaker: "Salty Gus",
          text: "I heard there be a dragon on the other side o' the woods over yonder. Big as a ship, says I!",
          mood: "surprised",
          picks: [
            { label: "Pfft, that's not true.", say: [say("Salty Gus", "Arr, ye caught me. It were a lizard. A BIG lizard, mind ye! ...Fine, a regular one.", "grumble")] },
            { label: "A dragon? Cool!", say: [say("Salty Gus", "Har har! That's the spirit, me hearty! Just don't go pokin' it with yer stick.", "happy")] },
            { label: "I'll keep my eyes open.", say: [say("Salty Gus", "Aye, a sharp lookout makes a fine sailor. Ye'd do well on me crew.", "happy")] },
          ],
        },
      ],
    },
    {
      id: "hilda",
      name: "Grandma Hilda",
      world: "meadow",
      worldAt: true,
      stay: true,
      x: SCENE_AT.chat.x - 1.6,
      z: SCENE_AT.chat.z,
      facing: 1.57,
      look: L("#8a6a9a", "#e8d8b8", { hair: "#e8e4dc", hairStyle: "bun", longHair: true, kit: "dress", shawl: "#c8a878", shirt: "#f4ece0", glasses: true, mouth: "smile", build: "heavy", nose: "button", face: "round", eyes: "#6a7080", eyeShape: "round", skin: "#e8c4a0", elder: true }),
      lines: ({ name }) => [
        say("Grandma Hilda", `Oh, ${name}, sweetie! Look at you, all grown up. Have you eaten? You look peaky.`, "happy"),
        say("Grandma Hilda", "Don't you mind Gus and his dragons, dearie. Last week it was a sea monster in the duck pond.", "neutral"),
        say("Grandma Hilda", "It was a duck. A very loud duck, bless it.", "happy"),
      ],
    },
  ];
}
