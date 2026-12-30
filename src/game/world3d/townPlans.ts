// Run 327 TOWN_PLANS: Market + Oddwick + village/haunt houses each pick one of four floor plans (pure data, no three.js).
export type TownPlan = "shop" | "tower" | "divided" | "cottage";
const PLAN_OF: Record<string, TownPlan> = {
  mkt0: "shop", mkt3: "shop", mkt6: "shop", mkt9: "shop", village2: "shop",
  mkt1: "tower", mkt5: "tower", mkt7: "tower", mkt11: "tower", magic0: "tower", magic1: "tower", magic2: "tower",
  mkt2: "divided", mkt4: "divided", mkt8: "divided", mkt10: "divided", village0: "divided", village1: "divided",
  haunt0: "divided", haunt1: "divided", haunt2: "divided",
};
/**
 * Run 551 OAK_LOFTS (NUM-92, Kal: real walkable upstairs): Oakstead's cottages get the tower plan's loft too:
 * a right-side hallway leading to an enclosed stair up to a railed gallery deck (TOWER_GALLERY), with the same
 * collision as the far-town houses.
 */
export const OAK_LOFT_IDS = ["oak0", "oak1", "home", "cabin", "farm"] as const;
const OAK_LOFT = new Set<string>(OAK_LOFT_IDS);
export const townPlanOf = (id: string): TownPlan => PLAN_OF[id] ?? (OAK_LOFT.has(id) ? "tower" : "cottage");
export const TOWN_PLAN_IDS = Object.keys(PLAN_OF);
/**
 * Collision boxes [cx, cz, hx, hz]; the door is at x 0, z +4.85 and the cottage interior is 5.15 x 4.85 half-size.
 * - shop / divided are local (pre-flip) and mirrored by roomFlip(id).
 * - tower is always unflipped (world-space relative to hut.x, hut.z) so walking in through the +z door and turning
 *   right (+x) ALWAYS enters the hallway, walks ~5 steps east, then turns left (-z) onto the enclosed stairs.
 */
export const PLAN_BOXES: Record<TownPlan, [number, number, number, number][]> = {
  cottage: [],
  shop: [[-3.4, 1.6, 1.5, 0.38], [-1.95, 2.45, 0.14, 0.95], [-4.8, 3.4, 0.3, 1.1]],
  // tower (unflipped world-space):
  //   [0] hallway north partition wall (x 1.50..3.70, z 2.80)
  //   [1] full-height left stair wall hiding the staircase from the main room (x 3.70, z -0.20..2.80)
  //   [2] solid loft base under the upstairs gallery deck (ground walkers only, see townPlanBoxes)
  tower: [[2.60, 2.80, 1.10, 0.09], [3.70, 1.30, 0.09, 1.50], [3.85, -1.425, 1.30, 1.225]],
  divided: [[-2.8, 2.0, 0.12, 1.6], [-4.3, 2.5, 0.55, 1.0]],
};
/**
 * Tower hallway, enclosed stair, and gallery deck (always unflipped world-space relative to hut.x, hut.z):
 * - Walk in at (0, +4.5) facing -z, turn right (+x) into hallway (x 1.50..5.15, z 2.89..4.85),
 * - Step forward ~5 steps east to x ~4.45, turn left (-z) onto the stair (x 3.80..5.15, z 2.80 -> -0.20),
 * - Solid wall on the left side of the stair (x 3.70, y 0..5.2) hides the staircase from the main room,
 * - Top of stair opens onto the gallery deck (x 2.55..5.15, z -2.65..-0.20, H = 2.0 m).
 */
/** NUM-174: shared height of a tower room and its full-height partition walls. */
export const TOWER_ROOM_H = 6.2;
export const TOWER_GALLERY = {
  H: 2.0,
  hx0: 1.50,
  hz0: 2.80,
  wallX: 3.70,
  sx0: 3.80,
  sx1: 5.15,
  sz0: -0.20,
  sz1: 2.80,
  dx0: 2.55,
  dx1: 5.15,
  dz0: -2.65,
  dz1: -0.20,
};
/** Rails round the deck (west, north, and the south edge beside the stair mouth): only solid for a walker who is up on the deck. */
export const TOWER_DECK_RAILS: [number, number, number, number][] = [
  [2.60, -1.425, 0.06, 1.225],
  [3.85, -2.60, 1.30, 0.06],
  [3.15, -0.25, 0.60, 0.06],
];
/** Height of the stair / gallery floor above the room floor at an unflipped local spot (lx = x - hx0, lz = z - hz0). */
export function towerLiftLocal(lx: number, lz: number, up: boolean): number {
  const g = TOWER_GALLERY;
  if (lx >= g.sx0 && lx <= g.sx1 && lz >= g.sz0 - 0.02 && lz <= g.sz1) return g.H * Math.min(1, (g.sz1 - lz) / (g.sz1 - g.sz0));
  if (up && lx >= g.dx0 && lx <= g.dx1 && lz >= g.dz0 && lz <= g.sz0) return g.H;
  return 0;
}
export function townPlanBoxes(id: string, hx0: number, hz0: number, flip: 1 | -1, up = false): [number, number, number, number][] {
  const plan = townPlanOf(id);
  let list = PLAN_BOXES[plan];
  if (plan === "tower" && up) list = [...list.slice(0, 2), ...TOWER_DECK_RAILS];
  const f = plan === "tower" ? 1 : flip;
  return list.map(([x, z, hx, hz]) => [hx0 + x * f, hz0 + z, hx, hz]);
}
/** Tower stair/gallery lift for a world position inside house `id` (hut at hx0,hz0); relY = walker's height over the room floor. */
export function townStairLift(id: string, hx0: number, hz0: number, _flip: 1 | -1, x: number, z: number, relY: number): number {
  if (townPlanOf(id) !== "tower") return 0;
  return towerLiftLocal(x - hx0, z - hz0, relY > TOWER_GALLERY.H - 0.7);
}
/** Where E leaves a town-kit room: just inside the +z wall at the door (interior half-depth matches interiorHalf's cottage branch). */
export function townExitSpot(h: { x: number; z: number; d?: number }) {
  // NUM-231: the room is never deeper than the cottage shell, so the exit spot stays inside the +z wall.
  const hz = 4.85;
  return { x: h.x, z: h.z + hz - 0.25 };
}
