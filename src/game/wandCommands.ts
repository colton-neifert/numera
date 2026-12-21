// Run 157 WAND_COMMANDS (Payton): type or say a command in the Wand. Plain keyword matching on the device, no AI
// and no network: "take me to the haunted house", "go to jail", "give bombs", "heal", "make it night", "horse".
import { live } from "./world3d/live";
import { fireState } from "./world3d/grassFireRules";
import { useGame } from "./store";
import { WORLD_ORDER } from "./content";
import { POND, VX, VZ, VR, LOOK_AT, FOREST_GATE, KEEP_Z } from "./world3d/field";
import { JAIL_GATE } from "./world3d/jailQuest";
import { SLED_GATE } from "./world3d/sledHill";
import { LOOKOUT, HOLLOW_OAK } from "./world3d/northFields";
import { RUIN_TOWER, LONE_TREE, KNIGHT_STATUE } from "./world3d/landmarks";
import { SMITH_AT, FARM_AT, MANOR_AT } from "./world3d/townLife";
import { SHRINE } from "./world3d/shrineDress";
import { MOUTH } from "./world3d/realms";
import { isBigDaddyCommand, toggleBigDaddy } from "./world3d/bigDaddy";

type Place = { name: string; words: string[]; x?: number; z?: number; world?: (typeof WORLD_ORDER)[number] };

const W = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
const STOP = new Set(["the", "a", "an", "to", "of", "me", "take", "go", "goto", "teleport", "warp", "please", "bring", "send", "at", "in", "into", "my", "i", "want", "lets", "let", "s", "us", "place", "area"]);

export const PLACES: Place[] = [
  { name: "Oakstead village", words: ["oakstead", "village", "town", "home"], x: VX, z: VZ + 8 },
  { name: "Castle", words: ["castle", "keep", "king", "queen", "princess"], x: 0, z: KEEP_Z - 30 },
  { name: "Castle yard", words: ["yard", "castle", "field"], x: 0, z: VZ + VR + 10 },
  { name: "Jail", words: ["jail", "prison", "stockade", "lockup"], x: JAIL_GATE.x - 4, z: JAIL_GATE.z - 4 },
  { name: "Sled hill", words: ["sled", "sledding", "hill", "snow", "slide"], x: SLED_GATE.x - 3, z: SLED_GATE.z - 3 },
  { name: "Pond", words: ["pond", "fishing", "fish", "water"], x: POND.x, z: POND.z + 8 },
  { name: "Shrine", words: ["shrine", "sun", "temple"], x: SHRINE.x + 12, z: SHRINE.z },
  { name: "Lookout", words: ["lookout", "look", "cliff", "view"], x: LOOKOUT.x + 3, z: LOOKOUT.z - 3 },
  { name: "Lookout path", words: ["lookout", "path", "overlook"], x: LOOK_AT.x, z: LOOK_AT.z },
  { name: "Hollow oak", words: ["hollow", "oak", "tree"], x: HOLLOW_OAK.x + 3, z: HOLLOW_OAK.z + 3 },
  { name: "Ruin tower", words: ["ruin", "tower", "ruins"], x: RUIN_TOWER.x + 4, z: RUIN_TOWER.z + 4 },
  { name: "Lone tree", words: ["lone", "tree"], x: LONE_TREE.x + 3, z: LONE_TREE.z + 3 },
  { name: "Knight statue", words: ["knight", "statue"], x: KNIGHT_STATUE.x + 3, z: KNIGHT_STATUE.z + 3 },
  { name: "Blacksmith", words: ["smith", "blacksmith", "forge", "sword"], x: SMITH_AT.x + 3, z: SMITH_AT.z + 4 },
  { name: "Farm", words: ["farm", "chickens", "chicken", "hens", "barn", "cucco"], x: FARM_AT.x + 3, z: FARM_AT.z + 1 },
  { name: "Manor", words: ["manor", "mansion", "big", "house"], x: MANOR_AT.x + 4, z: MANOR_AT.z + 6 },
  { name: "Deep wood", words: ["forest", "woods", "wood", "deepwood", "deep"], x: FOREST_GATE.x + 2, z: FOREST_GATE.z + 4 },
  { name: "Cave mouth", words: ["cave", "mouth", "grotto"], x: MOUTH.x + 4, z: MOUTH.z },
  ...WORLD_ORDER.filter((w) => w !== "meadow").map((w) => ({ name: `${w[0]!.toUpperCase()}${w.slice(1)} realm`, words: [w, "realm", "dungeon", "world", ...(w === "grave" ? ["haunted", "haunt", "ghost", "ghosts", "spooky", "scary", "house", "graveyard"] : [])], world: w })),
];

const ITEMS: Record<string, string> = { bow: "bow", arrows: "bow", boomerang: "boom", boom: "boom", sling: "sling", slingshot: "sling", compass: "compass", hook: "hook", grapple: "hook", hookshot: "hook" };
const TIMES: Record<string, number> = { morning: 0.06, sunrise: 0.02, dawn: 0.02, day: 0.2, noon: 0.25, afternoon: 0.38, evening: 0.52, sunset: 0.55, dusk: 0.58, night: 0.72, midnight: 0.8 };
export const EXAMPLES = ["take me to the haunted house", "go to jail", "give bombs", "give 100 coins", "give bow", "heal", "make it night", "horse", "big daddy"];

function placeScore(p: Place, ws: string[]) {
  let s = 0;
  for (const w of ws) if (p.words.includes(w)) s += 2;
  else if (p.words.some((x) => x.startsWith(w) || w.startsWith(x)) && w.length > 2) s += 1;
  return s;
}
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

export type WandResult = { ok: boolean; msg: string; suggest?: string[] };

function teleport(p: Place): WandResult {
  const g = useGame.getState();
  live.house = null;
  live.cave = false;
  live.pit = 0;
  live.dungeon = false;
  if (p.world) {
    g.enterWorld(p.world);
    return { ok: true, msg: `Whoosh! ${p.name}` };
  }
  if (g.currentWorld !== "meadow") g.enterWorld("meadow");
  live.warpTo = { x: p.x!, z: p.z! };
  return { ok: true, msg: `Whoosh! ${p.name}` };
}

/** Parse and run one command. */
export function runWand(text: string): WandResult {
  const t = text.toLowerCase().trim();
  if (!t) return { ok: false, msg: "Type or say a command", suggest: EXAMPLES.slice(0, 4) };
  if (useGame.getState().currentWorld == null) return { ok: false, msg: "Start the game first" };
  // Run 320: "big daddy" / "bigdaddy" summons the sportbike, same as the ★ Big Daddy button.
  // Check before place names ("big" would otherwise match the Manor) and before "give/get".
  if (isBigDaddyCommand(t)) {
    const r = toggleBigDaddy();
    const msg = live.hint || "Big Daddy!";
    return { ok: r !== "house" && r !== false, msg };
  }
  // Run 330 GRASS_FIRE: "fire arrows" lights every arrow you shoot (say it again to put them out).
  if (/fire\s*arrows?/.test(t) || /flaming\s*arrows?/.test(t)) {
    fireState.wand = !fireState.wand;
    return { ok: true, msg: fireState.wand ? "Fire arrows! Shoot them into grass." : "Arrows back to normal" };
  }
  const g = useGame.getState();
  const num = Number((t.match(/\d+/) ?? [])[0] ?? NaN);
  const ws = W(t);
  const has = (...k: string[]) => k.some((x) => ws.includes(x));
  // Give / get
  if (has("give", "get", "gimme", "add", "more", "want")) {
    if (has("coin", "coins", "rupee", "rupees", "money", "gold")) {
      const n = Number.isFinite(num) ? Math.min(999, num) : 100;
      g.addCoins(n);
      return { ok: true, msg: `+${n} coins` };
    }
    if (has("bomb", "bombs")) {
      // NUM-109: bombs are an infinite tool; the wand unlocks them instead of adding ammo.
      g.grantBombs();
      return { ok: true, msg: "Bombs unlocked (infinite, short cooldown)" };
    }
    if (has("heartfruit", "fruit")) {
      g.addPantry("heartfruit", Number.isFinite(num) ? Math.min(9, num) : 1);
      return { ok: true, msg: "Heartfruit in your backpack" };
    }
    if (has("banana", "bananas")) {
      g.addPantry("banana", Number.isFinite(num) ? Math.min(20, num) : 3);
      return { ok: true, msg: "Bananas in your backpack" };
    }
    if (has("food", "apple", "apples")) {
      useGame.setState({ apples: (g.apples ?? 0) + (Number.isFinite(num) ? Math.min(20, num) : 3) });
      return { ok: true, msg: "Apples in your backpack" };
    }
    if (has("heart", "hearts", "health", "life")) {
      g.healAll();
      return { ok: true, msg: "Full hearts" };
    }
    const it = ws.map((w) => ITEMS[w]).find(Boolean);
    if (it) {
      const d = 2.4;
      live.wandChest = { x: live.x - Math.sin(live.yaw) * d, z: live.z - Math.cos(live.yaw) * d, yaw: live.yaw, item: it, coins: 0, opened: false };
      return { ok: true, msg: "Chest! Walk to it" };
    }
  }
  if (has("heal", "health", "hearts") || /full hearts?/.test(t)) {
    g.healAll();
    return { ok: true, msg: "Full hearts" };
  }
  if (has("horse", "pony", "epona", "ride")) {
    live.horseCall = true;
    return { ok: true, msg: "Calling the horse" };
  }
  const tm = ws.find((w) => TIMES[w] != null);
  if (tm && (has("make", "set", "time", "turn", "it") || ws.length <= 2)) {
    live.day = TIMES[tm]!;
    return { ok: true, msg: `It's ${tm} now` };
  }
  // Places
  const scored = PLACES.map((p) => ({ p, s: placeScore(p, ws) })).sort((a, b) => b.s - a.s);
  if (scored[0] && scored[0].s >= 2) return teleport(scored[0].p);
  // Unknown: suggest close place names and example commands.
  const near = PLACES.map((p) => ({ p, d: Math.min(...ws.flatMap((w) => p.words.map((x) => lev(w, x) / Math.max(w.length, x.length)))) }))
    .filter((x) => Number.isFinite(x.d) && x.d < 0.45)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => `go to ${x.p.name.toLowerCase()}`);
  return { ok: false, msg: "I don't know that one", suggest: [...near, ...EXAMPLES].slice(0, 4) };
}
