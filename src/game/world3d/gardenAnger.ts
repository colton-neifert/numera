// Run 156 GARDEN_ANGER (Payton: villagers get mad when the hero jumps on their garden). Landing a jump in a crop
// plot flattens the plants under you and the owner yells and storms over (the usual cross-villager chase: he shoves
// the air, no damage). Each stomp in a short spell makes him crosser; he calms down after a while, and the plants
// spring back up. Running through the rows flattens what you touch; trample enough and he notices that too.
import { sfx } from "../audio";
import { live } from "./live";

export type Plot = { id: string; owners: string[]; x: number; z: number; x0: number; x1: number; z0: number; z1: number };
export type Crop = { x: number; z: number; flat: number };
/** Crop lists are filled in by the plot's art (world coordinates). */
export const PLOTS: { plot: Plot; crops: Crop[] }[] = [];
export function registerPlot(plot: Plot, crops: { x: number; z: number }[]) {
  const have = PLOTS.find((p) => p.plot.id === plot.id);
  if (have) return have;
  const e = { plot, crops: crops.map((c) => ({ ...c, flat: 0 })) };
  PLOTS.push(e);
  return e;
}

const YELLS = [
  ["Hey! Get off my beans!", "Not in the rows, please!"],
  ["Not the carrots! I planted those by hand!", "Those took me all spring!"],
  ["That's it! Go jump in the pond instead!", "Out of my garden, you bouncing turnip!"],
];
const st = { wasAir: false, cool: 0, level: 0, calm: 0, angryId: "" as string, trod: 0, trodT: 0, warned: false };
export const gardenState = st;

function inPlot(p: Plot, x: number, z: number) {
  return x > p.x + p.x0 && x < p.x + p.x1 && z > p.z + p.z0 && z < p.z + p.z1;
}
function ownerNear(p: Plot) {
  let best = "";
  let bd = 32;
  for (const id of p.owners) {
    const q = live.npcPos[id];
    if (!q) continue;
    const d = Math.hypot(q.x - live.x, q.z - live.z);
    if (d < bd) {
      bd = d;
      best = id;
    }
  }
  return best;
}
const NAMES: Record<string, string> = { bramble: "Bramble", holt: "Holt", cobb: "Cobb" };

function anger(p: Plot, why: "jump" | "trample") {
  const id = ownerNear(p);
  st.level = Math.min(3, st.level + 1);
  st.calm = performance.now() / 1000 + 12 + st.level * 6;
  const lines = YELLS[st.level - 1]!;
  const line = lines[(Math.random() * lines.length) | 0]!;
  sfx.thud();
  if (!id) {
    live.banner = why === "jump" ? "Squish. Someone is not going to like that." : "You trampled the rows.";
    live.bannerMs = 2200;
    return;
  }
  st.angryId = id;
  live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 3 + st.level * 2);
  live.npcTarget[id] = "hero";
  live.npcMood[id] = "mad";
  live.banner = `${NAMES[id] ?? "The farmer"}: "${line}"`;
  live.bannerMs = 2800;
}

export function stepGardens(dt: number) {
  st.cool -= dt;
  st.trodT -= dt;
  if (st.trodT <= 0) st.trod = 0;
  for (const e of PLOTS) for (const c of e.crops) if (c.flat > 0) c.flat = Math.max(0, c.flat - dt / 40);
  // Calm down: the shouting stops and the owner goes back to work.
  if (st.angryId) {
    if (performance.now() / 1000 > st.calm) {
      const id = st.angryId;
      delete live.npcMad[id];
      if (live.npcTarget[id] === "hero") delete live.npcTarget[id];
      if (live.npcMood[id] === "mad") delete live.npcMood[id];
      st.angryId = "";
      st.level = 0;
    }
  }
  const air = !live.grounded;
  const landed = st.wasAir && !air;
  st.wasAir = air;
  if (live.house || live.mounted || live.realm && live.realm !== "surface") return;
  for (const e of PLOTS) {
    if (!inPlot(e.plot, live.x, live.z)) continue;
    if (landed && st.cool <= 0) {
      st.cool = 0.8;
      let n = 0;
      for (const c of e.crops) {
        if (Math.hypot(c.x - live.x, c.z - live.z) < 1.25) {
          if (c.flat < 0.5) n++;
          c.flat = 1;
        }
      }
      if (n > 0) anger(e.plot, "jump");
    } else if (!air && Math.abs(live.speed) > 1.5) {
      for (const c of e.crops) {
        if (c.flat > 0.5 || Math.hypot(c.x - live.x, c.z - live.z) > 0.45) continue;
        c.flat = 1;
        st.trod++;
        st.trodT = 10;
        if (!st.warned) {
          st.warned = true;
          live.hint = "Careful, these are someone's crops.";
        }
        if (st.trod >= 5) {
          st.trod = 0;
          anger(e.plot, "trample");
        }
      }
    }
  }
}
