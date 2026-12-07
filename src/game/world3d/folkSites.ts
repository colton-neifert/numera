// Run 416 ALIVE_FOLK: the field folk who work outside Oakstead (and a few inside), their chores, the foes that come
// for the outskirts ones, what they say and think. Data + tiny shared state only (dialogue.ts imports this).
import type { FolkAct, FolkPhase, GiftKind } from "./folkRules";

export type FolkTool = "hoe" | "broom" | "basket" | null;
export type FolkSite = {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Facing (rig faces -z; yaw a looks along (-sin a, -cos a)). */
  yaw: number;
  chores: FolkAct[];
  /** Garden / work words they think now and then. */
  thoughts: string[];
  /** Run 416: words that fit what they are doing right now (picked first, most of the time). */
  doing?: Partial<Record<FolkAct, string[]>>;
  gift: GiftKind | null;
  foes: { kind: string; dx: number; dz: number }[];
  look: { tunic: string; shirt: string; pants: string; hair: string; skin: string; kit?: string; longHair?: boolean; hairStyle?: string };
};

export const FOLK_SITES: FolkSite[] = [
  {
    id: "folk-farm", name: "Hanna", x: -58, z: -46, yaw: 0.6,
    chores: ["dig", "tend", "squat", "dig", "sitGround"],
    thoughts: ["We should have had more crops this season.", "These carrots are so tiny this year.", "Grow, little beans, grow!", "One more row, then lunch."],
    doing: { dig: ["This dirt is as hard as a rock.", "Dig, dig, dig..."], tend: ["There you go, little sprout."], squat: ["Is that a weed or a carrot?"], sitGround: ["Ahh. A little rest feels nice."] },
    gift: "meal",
    foes: [{ kind: "plusling", dx: 11, dz: 5 }, { kind: "plusling", dx: -9, dz: 8 }],
    look: { tunic: "#7a5a2a", shirt: "#e8dcc4", pants: "#5a3a22", hair: "#8a4a22", skin: "#e2b08a", kit: "pinafore", longHair: true },
  },
  {
    id: "folk-wood", name: "Tobin", x: 67, z: -148, yaw: 1.9,
    chores: ["sweep", "carry", "sitGround", "sweep"],
    thoughts: ["Where does all this sawdust come from?", "This basket gets heavier every trip.", "That cloud looks like a horse.", "Nice and tidy. For now."],
    doing: { sweep: ["Where does all this sawdust come from?", "Nice and tidy. For now."], carry: ["This basket gets heavier every trip.", "Almost there... almost there..."], sitGround: ["That cloud looks like a horse."] },
    gift: "roast",
    foes: [{ kind: "plusling", dx: -10, dz: -6 }, { kind: "timesprout", dx: -3, dz: 9 }],
    look: { tunic: "#3a5a7a", shirt: "#d8c8a8", pants: "#3a3028", hair: "#3a2a1a", skin: "#c88a62", kit: "vest", hairStyle: "curly" },
  },
  {
    id: "folk-south", name: "Wilma", x: -48, z: -182, yaw: 2.4,
    chores: ["tend", "squat", "dig", "sitGround"],
    thoughts: ["We should have had more crops this season.", "I hope the rain comes soon.", "These weeds grow faster than my beans!", "My knees are not as young as they used to be."],
    doing: { tend: ["These weeds grow faster than my beans!"], squat: ["My knees are not as young as they used to be."], dig: ["Come on, potatoes, where are you?"], sitGround: ["I hope the rain comes soon."] },
    gift: "meal",
    foes: [{ kind: "plusling", dx: 10, dz: -6 }, { kind: "plusling", dx: -8, dz: -9 }],
    look: { tunic: "#6a3a5a", shirt: "#efe6d4", pants: "#4a3a2a", hair: "#c8c0b0", skin: "#e8b898", kit: "dress", longHair: true },
  },
];

/** Live rescue state (not saved; the claimed prize is saved as quests["folk-<id>"]). */
export const folkPhase: Record<string, FolkPhase> = {};
/** Seconds left knocked down, set by a foe's swipe (WorldCanvas FoeBody prey branch). */
export const folkDown: Record<string, number> = {};

export function folkById(id: string): FolkSite | undefined {
  return FOLK_SITES.find((s) => s.id === id);
}

export function folkFoeId(site: FolkSite, i: number) {
  return `${site.id}-f${i}`;
}

/** Extra Field foes that come for the outskirts folk (each carries `prey`). */
export function folkFoeSpots(): { id: string; kind: string; x: number; z: number; prey: string }[] {
  const out: { id: string; kind: string; x: number; z: number; prey: string }[] = [];
  for (const s of FOLK_SITES) s.foes.forEach((f, i) => out.push({ id: folkFoeId(s, i), kind: f.kind, x: s.x + f.dx, z: s.z + f.dz, prey: s.id }));
  return out;
}

/** What they say when you talk to them, by phase. */
export function folkLines(id: string, hero: string): { speaker: string; text: string }[] {
  const s = folkById(id);
  if (!s) return [];
  const ph = folkPhase[id] ?? "calm";
  if (ph === "danger") return [{ speaker: s.name, text: `Help me, ${hero}! Make them go away!` }];
  if (ph === "saved") return [{ speaker: s.name, text: `You saved me, ${hero}! I was so scared.` }, { speaker: s.name, text: s.gift === "roast" ? "Here, take these. Fresh from my cook pot." : "Here, I cooked this stew this morning. Eat it while it's warm!" }];
  if (ph === "thanked") return [{ speaker: s.name, text: `Thank you again, ${hero}. It's peaceful out here now.` }];
  return [{ speaker: s.name, text: `Oh! Hello, ${hero}. Just working. ${s.thoughts[0]}` }];
}
