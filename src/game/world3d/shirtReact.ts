// Run 161 SHIRT_OFF (Payton, run notes): take the tunic off from the backpack's Clothes page, and villagers react
// when you walk up to them bare-chested. Session-only (never saved), so a reload puts the tunic back on and old
// saves are untouched. Boy hero only; putting on a temple suit puts the tunic back on first.
import { NPCS } from "../dialogue";
import { useGame } from "../store";
import { live } from "./live";

const KID_LINES = [
  "Ha! Where did your shirt go?",
  "Whoa, look at those muscles!",
  "My mom says put a shirt on!",
  "Are you going swimming?",
];
const GROWN_LINES = [
  "Young man, put your tunic back on!",
  "Aren't you cold out here?",
  "Goodness! Did you lose your shirt?",
  "Ha! Been working hard, have we?",
  "Shirt off in the middle of town? Well, I never!",
  "Careful, you'll get a sunburn.",
];
const NAMES = new Map(NPCS.map((n) => [n.id, { name: n.name, kid: Boolean(n.kid) }]));
/** Last time (s) each villager said something; nobody repeats within 40 s, and only one line every 5 s. */
const said = new Map<string, number>();
let clock = 0;
let lastAny = -99;
let tick = 0;

export const REACT_R = 4.2;

export function shirtLine(id: string, n: number) {
  const who = NAMES.get(id);
  const lines = who?.kid ? KID_LINES : GROWN_LINES;
  return lines[(id.charCodeAt(0) + id.length + n) % lines.length]!;
}

export function stepShirtReact(dt: number, quiet: boolean) {
  clock += dt;
  if (!useGame.getState().shirtOff || quiet || live.mounted || live.swim) return;
  tick += dt;
  if (tick < 0.25) return;
  tick = 0;
  if (clock - lastAny < 5) return;
  let best = "";
  let bd = REACT_R;
  for (const [id, p] of Object.entries(live.npcPos)) {
    const d = Math.hypot(p.x - live.x, p.z - live.z);
    if (d < bd && NAMES.has(id) && clock - (said.get(id) ?? -99) > 40) {
      bd = d;
      best = id;
    }
  }
  if (!best) return;
  const n = said.size;
  said.set(best, clock);
  lastAny = clock;
  live.npcPoke[best] = 1;
  live.banner = `${NAMES.get(best)!.name}: “${shirtLine(best, n)}”`;
  live.bannerMs = 3400;
  live.shirtReacts += 1;
}
