// Run 327 TOWN_PLANS: Market + Oddwick + village/haunt houses each pick one of four floor plans (pure data, no three.js).
export type TownPlan = "shop" | "tower" | "divided" | "cottage";
const PLAN_OF: Record<string, TownPlan> = {
  mkt0: "shop", mkt3: "shop", mkt6: "shop", mkt9: "shop", village2: "shop",
  mkt1: "tower", mkt5: "tower", mkt7: "tower", mkt11: "tower", magic0: "tower", magic1: "tower", magic2: "tower",
  mkt2: "divided", mkt4: "divided", mkt8: "divided", mkt10: "divided", village0: "divided", village1: "divided",
  haunt0: "divided", haunt1: "divided", haunt2: "divided",
};
/**
 * Run 551 OAK_LOFTS (NUM-92, Kal: real walkable upstairs): Oakstead's cottages get the tower plan's loft too: a solid
 * interior stair up to a railed gallery deck (TOWER_GALLERY), with the same collision as the far-town houses.
 */
export const OAK_LOFT_IDS = ["oak0", "oak1", "home", "cabin", "farm"] as const;
const OAK_LOFT = new Set<string>(OAK_LOFT_IDS);
export const townPlanOf = (id: string): TownPlan => PLAN_OF[id] ?? (OAK_LOFT.has(id) ? "tower" : "cottage");
export const TOWN_PLAN_IDS = Object.keys(PLAN_OF);
/** Local (pre-flip) collision boxes [cx, cz, hx, hz]; the door is at x 0, z +4.9 and the cottage interior is 5.15 x 4.85 half-size. */
export const PLAN_BOXES: Record<TownPlan, [number, number, number, number][]> = {
  cottage: [],
  shop: [[-3.4, 1.6, 1.5, 0.38], [-1.95, 2.45, 0.14, 0.95], [-4.8, 3.4, 0.3, 1.1]],
  // tower: stair stringers (always) + the solid loft base under the gallery (ground walkers only, see townPlanBoxes)
  tower: [[-3.55, 2.7, 0.06, 1.2], [-2.45, 2.7, 0.06, 1.2], [-3.8, 0.35, 1.3, 1.15]],
  divided: [[-2.8, 2.0, 0.12, 1.6], [-4.3, 2.5, 0.55, 1.0]],
};
/** Tower gallery (local pre-flip): a straight stair x -3.5..-2.5 rising 2.0 m as z goes 4.4 -> 1.5, onto a deck x -5.1..-2.5, z -0.8..1.5 (clear of the west-wall props at z about -1.5). */
export const TOWER_GALLERY = { H: 2.0, sx0: -3.5, sx1: -2.5, sz0: 1.5, sz1: 4.4, dx0: -5.1, dx1: -2.5, dz0: -0.8, dz1: 1.5 };
/** Rails round the deck (east, north, and the south edge beside the stair mouth): only solid for a walker who is up on the deck. */
export const TOWER_DECK_RAILS: [number, number, number, number][] = [[-2.55, 0.35, 0.06, 1.15], [-3.8, -0.75, 1.3, 0.06], [-4.3, 1.45, 0.8, 0.06]];
/** Height of the stair / gallery floor above the room floor at a local spot; `up` = the walker is already on the deck level. */
export function towerLiftLocal(lx: number, lz: number, up: boolean): number {
  const g = TOWER_GALLERY;
  if (lx >= g.sx0 && lx <= g.sx1 && lz > g.sz0 && lz <= g.sz1) return g.H * Math.min(1, (g.sz1 - lz) / (g.sz1 - g.sz0));
  if (up && lx >= g.dx0 && lx <= g.dx1 && lz >= g.dz0 && lz <= g.sz0) return g.H;
  return 0;
}
export function townPlanBoxes(id: string, hx0: number, hz0: number, flip: 1 | -1, up = false): [number, number, number, number][] {
  const plan = townPlanOf(id);
  let list = PLAN_BOXES[plan];
  if (plan === "tower" && up) list = [...list.slice(0, 2), ...TOWER_DECK_RAILS];
  return list.map(([x, z, hx, hz]) => [hx0 + x * flip, hz0 + z, hx, hz]);
}
/** Tower stair/gallery lift for a world position inside house `id` (hut at hx0,hz0); relY = walker's height over the room floor. */
export function townStairLift(id: string, hx0: number, hz0: number, flip: 1 | -1, x: number, z: number, relY: number): number {
  if (townPlanOf(id) !== "tower") return 0;
  return towerLiftLocal((x - hx0) * flip, z - hz0, relY > TOWER_GALLERY.H - 0.7);
}
/** Where E leaves a town-kit room: just inside the +z wall at the door (interior half-depth matches interiorHalf's cottage branch). */
export function townExitSpot(h: { x: number; z: number; d?: number }) {
  const hz = Math.max(4.85, (h.d ?? 9.6) * 0.44);
  return { x: h.x, z: h.z + hz - 0.25 };
}
