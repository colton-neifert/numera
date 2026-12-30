/**
 * NUM-57: fills the hero expression inputs from live game state once a frame (no allocation), and answers "how deep
 * in tall grass is he?" from the grass the world actually draws: the Field's tall grass clumps (meadowVariety,
 * a fixed list hashed into a 4 m grid once) and the island's tall-grass plains (islandTallU, the same density the
 * plains art lays its clumps by).
 */
import { live } from "./live";
import { grassClumps } from "./meadowVariety";
import { ISLAND_ON, islandTallU } from "./island/islandShape";
import { climbState } from "./climbLimbs";
import { reachBackPose } from "./reachBack";
import { heroCue, heroFace, setHeroCue, type ExprInputs } from "./heroExpr";

const CELL = 4;
let grid: Map<number, { x: number; z: number; r: number }[]> | null = null;
const key = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);
function clumpGrid() {
  if (grid) return grid;
  grid = new Map();
  for (const c of grassClumps()) {
    const k = key(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    // A clump's blades lean out to ~0.6 of its scale; it brushes his face inside ~0.8.
    list.push({ x: c.x, z: c.z, r: 0.85 * c.s });
  }
  return grid;
}

const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0..1 how thick the tall grass stands at (x, z) on the Field surface (ground height y). */
export function tallGrassAt(x: number, z: number, y: number): number {
  let best = 0;
  const g = clumpGrid();
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const list = g.get(key(ci + di, cj + dj));
      if (!list) continue;
      for (let n = 0; n < list.length; n++) {
        const c = list[n]!;
        const d = Math.hypot(x - c.x, z - c.z);
        if (d >= c.r) continue;
        const u = 1 - sstep(c.r * 0.45, c.r, d);
        if (u > best) best = u;
      }
    }
  }
  if (ISLAND_ON && best < 1) {
    const u = sstep(0.3, 0.62, islandTallU(x, z, y));
    if (u > best) best = u;
  }
  return best;
}

let lastTrauma = 0;
/** QA override: force the grass depth (null = measured). */
export const grassQa = { force: null as number | null };

/** Fill the inputs from live (and the cutscene cue). dt counts the cue down. */
export function readHeroExprInputs(out: ExprInputs, dt: number, world: string | null): ExprInputs {
  if (heroCue.left > 0) heroCue.left -= dt;
  const cueOn = heroCue.left > 0;
  out.scripted = live.heroExpr || "";
  out.cueExpr = cueOn ? heroCue.expr : "";
  out.cueGesture = cueOn ? heroCue.gesture : "none";
  out.hurt = live.hurtT > 0 || Boolean(live.knock && live.knock.t > 0);
  out.happy = Boolean(live.getItem) || Boolean(live.chestOpen) || live.cheerT > 0 || live.grabT > 0;
  // A sudden jump in camera trauma (a blast, a big hit nearby) is a startle; a long rumble is a quake.
  const tr = live.trauma ?? 0;
  const jump = tr - lastTrauma;
  lastTrauma = tr;
  out.startle = jump > 0.25 ? 1 : 0;
  const cp = live.cine?.phase;
  out.quake = cp === "rumble" || cp === "roar";
  if (cp === "fall") out.startle = 1;
  const bow = live.holding === "bow" && !live.itemsAway;
  const climbing = Boolean(live.climbing) || climbState.active || Boolean(live.ledge);
  out.fight = live.swinging || live.charging || live.spinning || live.drawing || bow || live.bowNock || climbing || Boolean(live.lock) || live.axeSlam || live.axeWhirl;
  const rb = reachBackPose(live.playT - live.reachBackAt);
  const hold = live.holding !== "none" && !live.itemsAway;
  out.armsBusy =
    live.swinging || live.charging || live.spinning || live.drawing || live.sheathing || bow || live.bowNock || climbing || live.shieldUp ||
    live.mounted || live.gliding || live.swim || Boolean(live.carry) || live.axeSlam || live.axeWhirl || live.talking ||
    Boolean(live.getItem) || Boolean(live.chestOpen) || Boolean(live.doorUse) || live.groundSit || live.sit || live.bigDaddy ||
    rb.reach > 0.001 || live.hurtT > 0 || Boolean(live.knock) || live.ocarina; // NUM-115: no idle gestures while playing the flute
  out.mad = Boolean(live.swinging || live.spinning); // NUM-144: look mad while swinging / spinning
  out.fistsUp = Boolean(live.lock) && !hold;
  out.legsFree = live.grounded && !live.mounted && !live.swim && !climbing && !live.groundSit && !live.sit;
  out.blink = !live.noBlink;
  // Tall grass: only on foot, on the Field surface, while moving through it.
  let gr = 0;
  if (grassQa.force != null) gr = grassQa.force;
  else if (!world && !live.house && !live.dungeon && !live.cave && (!live.realm || live.realm === "surface") && live.grounded && !live.mounted && !live.swim) {
    const moving = sstep(0.5, 1.6, Math.abs(live.groundSpeed));
    if (moving > 0) gr = tallGrassAt(live.x, live.z, live.y) * moving;
  }
  out.grass = gr;
  return out;
}

// Dev only (QA probes / screenshots): window.__heroFace.cue("surprised", "handsOut", 60), .grass(1), .state.
if (import.meta.env?.DEV && typeof window !== "undefined") {
  (window as unknown as { __heroFace?: unknown }).__heroFace = {
    state: heroFace,
    cue: setHeroCue,
    grass: (v: number | null) => void (grassQa.force = v),
    at: tallGrassAt,
  };
}
