import { POND, WELL_AT, VX, VZ, BELL_AT, vPull, standingInWater, onStreamBridge, onDrawbridge, onKeepBridge } from "./field";
import { FIRE_PIT, FOUNTAIN, HAY, MILL_AT, PADDOCK, STALL } from "./village";
import { FARM_AT } from "./townLife";
import { gameClock, live } from "./live";
import { useGame } from "../store";
import { HOUSES, houseSize } from "./house";
import { oakErrand, OAK_HILL } from "./oakHill";
import { villagerOrders } from "./villagerReact";

type Spot = { x: number; z: number };

const SQUARE: Spot = { ...vPull(VX, VZ) };
const EAST_PATH: Spot = { ...vPull(VX + 18, VZ + 6) };
const WEST_PATH: Spot = { ...vPull(VX - 16, VZ + 4) };
const DOCK: Spot = { x: POND.x + 8.4, z: POND.z + 2.2 };
/** Run 425: Finn used to stand in the middle of the pond (by the old islet); now he fishes from the south bank. */
const POND_BANK: Spot = { x: POND.x + 2.5, z: POND.z + POND.r + 2.2 };
const FARM: Spot = { x: FARM_AT.x + 2.2, z: FARM_AT.z + 1.4 };
const FORGE: Spot = { ...vPull(VX + 22, VZ + 14) };
const NOTICE: Spot = { ...vPull(VX - 4, VZ - 6) };
const GATE: Spot = { x: 0, z: -20 };
const ROAD: Spot = { x: 2, z: 18 };
const WOOD: Spot = { ...vPull(VX + 24, VZ + 8) };
const DRAIN: Spot = { ...vPull(-22, -104) };
const BROOK: Spot = { ...vPull(-24.6, -132.2) };

function jitter(spot: Spot, id: string, hour: number): Spot {
  const n = id.charCodeAt(0) + id.length * 13 + hour * 7;
  const a = (n % 360) * 0.01745;
  const r = 0.55 + (n % 5) * 0.16;
  return { x: spot.x + Math.cos(a) * r, z: spot.z + Math.sin(a) * r };
}

function townGather() {
  const d = useGame.getState().defeated?.meadow;
  return Array.isArray(d) && d.includes("rook");
}

/**
 * Never park a villager in a house or on its doorstep. "Home" is often the house centre; walking there left them
 * pressed against the front wall, right in the doorway (Pell blocked the eatery door this way). Any errand spot
 * inside a footprint or the door apron moves to a spot beside the door instead.
 */
function clearOfDoors(spot: Spot | null, id: string): Spot | null {
  if (!spot) return spot;
  for (const h of HOUSES as { world?: string; kind?: string; x: number; z: number }[]) {
    if ((h.world ?? "meadow") !== "meadow" || h.kind === "keep" || h.kind === "tree" || h.kind === "shrine") continue;
    const { w, d } = houseSize(h) as { w: number; d: number };
    const inHouse = Math.abs(spot.x - h.x) < w / 2 + 0.6 && Math.abs(spot.z - h.z) < d / 2 + 0.6;
    const onStep = Math.abs(spot.x - h.x) < 2 && spot.z > h.z && spot.z < h.z + d / 2 + 2.6;
    if (!inHouse && !onStep) continue;
    const side = id.charCodeAt(0) % 2 ? 1 : -1;
    return { x: h.x + side * Math.min(w / 2 - 0.6, 3.2), z: h.z + d / 2 + 1.5 };
  }
  return spot;
}

/** Where an outdoor villager is walking right now. Night sends them home. */
export function npcErrand(id: string | undefined, homeX: number, homeZ: number): Spot | null {
  // NUM-165 stage 2: a villager running from, fighting, or walking back after an enemy goes to the director's spot.
  const order = id ? villagerOrders[id] : undefined;
  if (order) return { x: order.x, z: order.z };
  // Run 471 OAK_HILL: hill folk run their errands along their own stretch of the village path.
  const hill = oakErrand(errandRaw(id, homeX, homeZ), homeX, homeZ, id ?? "", Math.floor(gameClock().t));
  const spot = clearOfFire(clearOfDoors(hill, id ?? ""));
  if (!spot || Math.hypot(homeX - OAK_HILL.x, homeZ - OAK_HILL.z) > OAK_HILL.r) return spot;
  return dryHillErrand(id ?? "", homeX, homeZ, spot);
}

const errandWet = (x: number, z: number) =>
  standingInWater(x, z) && !onStreamBridge(x, z) && !onDrawbridge(x, z) && !onKeepBridge(x, z);

/** Distance along a straight walk before it first enters water, or Infinity if the whole walk is dry. */
function firstWater(hx: number, hz: number, to: Spot): number {
  const len = Math.hypot(to.x - hx, to.z - hz);
  const n = Math.max(1, Math.ceil(len / 0.25));
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    if (errandWet(hx + (to.x - hx) * f, hz + (to.z - hz) * f)) return (k - 1) / n * len;
  }
  return Infinity;
}

const dryErrands = new Map<string, { key: string; spot: Spot }>();

/** NUM-165: the hill paths have no bridge over the stream, so a hill villager's normal errand stays on their own side. */
function dryHillErrand(id: string, hx: number, hz: number, to: Spot): Spot {
  const key = [hx, hz, to.x, to.z].join(",");
  const hit = dryErrands.get(id);
  if (hit && hit.key === key) return { ...hit.spot };
  let out = to;
  const water = firstWater(hx, hz, to);
  if (water !== Infinity) {
    const len = Math.hypot(to.x - hx, to.z - hz);
    const ux = (to.x - hx) / len, uz = (to.z - hz) / len;
    // Spend the errand on the other, open side of home when there is room there; otherwise stop short of the water.
    const away = 2 + (len % 12);
    const back = { x: hx - ux * away, z: hz - uz * away };
    const backWater = firstWater(hx, hz, back);
    const backLen = backWater === Infinity ? away : Math.max(0, backWater - 1.2);
    if (backLen >= 2) out = { x: hx - ux * backLen, z: hz - uz * backLen };
    else {
      const d = Math.max(0, water - 1.2);
      out = { x: hx + ux * d, z: hz + uz * d };
    }
    // Final check on the complete link, including a home already close to water.
    if (firstWater(hx, hz, out) !== Infinity || errandWet(out.x, out.z)) out = { x: hx, z: hz };
  }
  dryErrands.set(id, { key, spot: { ...out } });
  return { ...out };
}

/** Run 148: fire-pit errands stand round the ring (outside the stump seats), never in the flames. */
function clearOfFire(s: Spot | null): Spot | null {
  if (!s) return s;
  const dx = s.x - FIRE_PIT.x;
  const dz = s.z - FIRE_PIT.z;
  const d = Math.hypot(dx, dz);
  if (d >= 3.1) return s;
  const a = d > 0.05 ? Math.atan2(dx, dz) : 1.6;
  return { ...s, x: FIRE_PIT.x + Math.sin(a) * 3.3, z: FIRE_PIT.z + Math.cos(a) * 3.3 };
}

function errandRaw(id: string | undefined, homeX: number, homeZ: number): Spot | null {
  if (!id) return null;
  const { t } = gameClock();
  const hour = Math.floor(t);
  const night = t >= 20.15 || t < 6.05;
  const home = { x: homeX, z: homeZ };
  if (night) return home;
  if (live.bellT > 0.2) return jitter(BELL_AT, id, hour);

  const morning = t < 11.2;
  const eve = t >= 17.2;
  if (eve && townGather() && id !== "hal" && id !== "finn" && id !== "flint") {
    return jitter(FIRE_PIT, id, hour);
  }

  const pick = (...spots: Spot[]) => jitter(spots[hour % spots.length] ?? spots[0]!, id, hour);

  switch (id) {
    case "pax":
      return morning ? pick(WELL_AT, STALL) : pick(STALL, SQUARE, WELL_AT);
    case "nora": {
      const basket = useGame.getState().quests?.["nora-basket"] ?? 0;
      if (basket < 1 && !morning) return pick(DRAIN, STALL, DRAIN);
      return morning ? pick(STALL, STALL, SQUARE) : eve ? pick(STALL, home) : pick(STALL, FOUNTAIN);
    }
    case "ash":
      return morning ? pick(PADDOCK, PADDOCK, SQUARE) : eve ? pick(FIRE_PIT, PADDOCK) : pick(PADDOCK, SQUARE);
    case "holt":
    case "bramble":
      return pick(FARM, HAY, FARM, EAST_PATH);
    case "cobb":
      return morning ? pick(FARM, MILL_AT) : pick(FARM, STALL, MILL_AT);
    case "finn":
      return pick(POND_BANK, DOCK, DOCK, POND_BANK);
    case "flint":
      return pick(FORGE, FORGE, STALL);
    case "fern":
      return pick(NOTICE, NOTICE, SQUARE);
    case "tallow":
      return pick(SQUARE, WELL_AT, FOUNTAIN, STALL, PADDOCK);
    case "oak0":
      return morning ? pick(home, WELL_AT) : pick(WELL_AT, SQUARE, home);
    case "oak1":
      return pick(FIRE_PIT, SQUARE, WEST_PATH, home);
    case "oak2":
      return pick(FOUNTAIN, SQUARE, WELL_AT, STALL);
    case "oak3":
      return pick(FOUNTAIN, WELL_AT, SQUARE, FOUNTAIN);
    case "oak4":
      return pick(MILL_AT, MILL_AT, SQUARE);
    case "oak5":
      return pick(WELL_AT, home, FOUNTAIN);
    case "oak6":
      return live.smashed.creeklog ? pick(BROOK, WOOD, MILL_AT) : pick(WOOD, BROOK, HAY);
    case "dusk":
      return eve ? pick(FIRE_PIT, SQUARE) : pick(SQUARE, WEST_PATH, FIRE_PIT);
    case "rook":
      return pick(FIRE_PIT, FIRE_PIT, SQUARE);
    case "tuck":
      return pick(STALL, home, SQUARE);
    case "pell":
      return morning ? pick(home, STALL) : eve ? pick(FIRE_PIT, home) : pick(SQUARE, home);
    case "hal":
      return morning ? pick(GATE, GATE, ROAD) : eve ? pick(GATE, ROAD) : pick(ROAD, GATE, { x: 4, z: 42 });
    case "vetch":
      return pick(WEST_PATH, { ...vPull(-22, -112) }, SQUARE);
    default:
      if (id.startsWith("oak")) return pick(SQUARE, FOUNTAIN, WELL_AT);
      return null;
  }
}

export function npcNightHome(id: string | undefined, t = gameClock().t) {
  if (!id) return false;
  return t >= 20.15 || t < 6.05;
}
