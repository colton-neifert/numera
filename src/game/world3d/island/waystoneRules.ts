/**
 * Run 330 WAYSTONES (Payton: "teleportation places for each checkpoint"). Pure data + rules, no imports, so field.ts can
 * keep the ground flat under each stone and the node tests can load it. Touch a stone to wake it (saved as
 * quests["way:<id>"] = 1, additive, so old saves just have none woken); standing at any woken stone lets you travel
 * to any other woken stone. Run 338: you can also travel from the map screen — tap a woken stone pin
 * to warp there (the map is the travel UI, so you do not have to be standing at a stone).
 */
export type Waystone = { id: string; name: string; x: number; z: number; yaw: number };

export const WAYSTONES: readonly Waystone[] = [
  // Run 471 OAK_HILL: the stone moved with the town (oakHill.ts OAK_WAYSTONE), at the foot of the village hill.
  // NUM-172: moved onto the dry ground west of the carved river so the stone circle and arrival spot are both dry.
  { id: "oakstead", name: "Oakstead", x: 16, z: -290.5, yaw: 0 },
  { id: "ringhold", name: "Ringhold Gate", x: 500, z: -60, yaw: Math.PI },
  { id: "windcliff", name: "Wind Cliff", x: 470, z: 520, yaw: Math.PI * 0.95 },
  { id: "frost", name: "Frost Lookout", x: -164, z: 899, yaw: 0.2 },
  { id: "ember", name: "Ember Peak", x: -680, z: 820, yaw: Math.atan2(-220, 50) },
  { id: "pinewood", name: "Pinewood", x: -1000, z: -100, yaw: 0.6 },
  { id: "marsh", name: "Rainy Marsh", x: -820, z: -820, yaw: 2.4 },
  { id: "dunes", name: "Sunny Dunes", x: 900, z: -420, yaw: -2.6 },
  { id: "beach", name: "South Beach", x: -40, z: -1335, yaw: Math.PI },
  // Run 336 ISLAND_SIZE: checkpoints across the new lands (the island is now too big to cross on foot).
  { id: "westgate", name: "Westgate Hills", x: -1900, z: -250, yaw: Math.PI / 2 },
  { id: "mirrormere", name: "Mirrormere", x: -2700, z: -450, yaw: Math.PI / 2 },
  { id: "farwest", name: "Far West Shore", x: -4000, z: -300, yaw: Math.PI / 2 },
  { id: "sunreach", name: "Sunreach", x: 2400, z: -1250, yaw: -Math.PI / 2 },
  { id: "savanna", name: "Far Savanna", x: 3400, z: -1900, yaw: -Math.PI / 2 },
  { id: "frostreach", name: "Frostreach", x: -150, z: 2450, yaw: Math.PI },
  { id: "whitehollow", name: "White Hollow", x: -700, z: 3100, yaw: Math.PI },
  // Run 539 WAYSTONE_CHECKPOINTS: the two big regions that had no discoverable stone of their own.
  { id: "hushwood", name: "Hush Wood", x: -295, z: -220, yaw: 0 },
  { id: "canyon", name: "Redrock Canyon", x: 978, z: 477, yaw: 0.35 },
  // NUM-162: New world towns, named islands, and Eastern Mainland woods (spoiler-free names).
  { id: "alderhaven", name: "Alderhaven", x: 2680, z: -512, yaw: Math.PI },
  { id: "duskspire", name: "Duskspire Isle", x: 1858, z: -220, yaw: -Math.PI / 2 },
  { id: "lantern", name: "Lantern Cay", x: 1480, z: -1560, yaw: 0 },
  { id: "ferncrest", name: "Ferncrest Isle", x: 1860, z: 920, yaw: 0 },
  { id: "cinderwake", name: "Cinderwake Atoll", x: -2150, z: -2050, yaw: 0 },
  { id: "driftwood", name: "Driftwood Isle", x: 3760, z: 1680, yaw: Math.PI },
  { id: "silverleaf", name: "Silverleaf Woods", x: 2950, z: 620, yaw: Math.PI },
  // NUM-185: the big new town east of the long east road (name is a placeholder until Kal names it).
  { id: "newtown", name: "New Town", x: 300, z: 430, yaw: Math.PI },
];

export const WAY_TOUCH_R = 3.2;
export const WAY_NEAR_R = 6;
/** The spot you arrive at: a few metres in front of the stone, so you do not land inside it. */
export const WAY_ARRIVE = 4.5;

export const wayKey = (id: string) => `way:${id}`;

export function wokenIds(quests: Record<string, number> | undefined | null): string[] {
  const q = quests ?? {};
  return WAYSTONES.filter((w) => (q[wayKey(w.id)] ?? 0) > 0).map((w) => w.id);
}

/** The stone within r of (x, z), nearest first, or null. */
export function stoneNear(x: number, z: number, r: number): Waystone | null {
  let best: Waystone | null = null;
  let bd = r;
  for (const w of WAYSTONES) {
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}

export function arriveAt(w: Waystone): { x: number; z: number; yaw: number } {
  return { x: w.x + Math.sin(w.yaw) * WAY_ARRIVE, z: w.z + Math.cos(w.yaw) * WAY_ARRIVE, yaw: w.yaw };
}

/** Places you can travel to from `fromId`: every other woken stone. Travel only works from a woken stone. */
export function destinations(fromId: string | null, quests: Record<string, number> | undefined | null): Waystone[] {
  const woke = wokenIds(quests);
  if (!fromId || !woke.includes(fromId)) return [];
  return WAYSTONES.filter((w) => w.id !== fromId && woke.includes(w.id));
}

/** Stones you can travel to from the map: every woken stone, even if you are not standing at one. */
export function mapDestinations(quests: Record<string, number> | undefined | null): Waystone[] {
  const woke = wokenIds(quests);
  return WAYSTONES.filter((w) => woke.includes(w.id));
}

/** NUM-205: Solid collision for all 25 standing waystone monoliths (derived from WAYSTONES). Leaves the walkable plinth and WAY_TOUCH_R (3.2 m) open. */
export const WAY_SOLID_R = 1.24;
export function collideWaystones(nx: number, nz: number, py?: number, groundY?: (x: number, z: number) => number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  for (const w of WAYSTONES) {
    const dx = x - w.x;
    const dz = z - w.z;
    if (Math.abs(dx) > WAY_SOLID_R || Math.abs(dz) > WAY_SOLID_R) continue;
    if (py !== undefined && groundY && py >= groundY(w.x, w.z) + 4.4) continue;
    const d2 = dx * dx + dz * dz;
    if (d2 < WAY_SOLID_R * WAY_SOLID_R) {
      const d = Math.sqrt(d2);
      x = w.x + (d > 1e-4 ? (dx / d) * WAY_SOLID_R : WAY_SOLID_R);
      z = w.z + (d > 1e-4 ? (dz / d) * WAY_SOLID_R : 0);
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}
