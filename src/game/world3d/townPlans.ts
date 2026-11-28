// Run 327 TOWN_PLANS: Market + Oddwick + village/haunt houses each pick one of four floor plans (pure data, no three.js).
export type TownPlan = "shop" | "tower" | "divided" | "cottage";
const PLAN_OF: Record<string, TownPlan> = {
  mkt0: "shop", mkt3: "shop", mkt6: "shop", mkt9: "shop", village2: "shop",
  mkt1: "tower", mkt5: "tower", mkt7: "tower", mkt11: "tower", magic0: "tower", magic1: "tower", magic2: "tower",
  mkt2: "divided", mkt4: "divided", mkt8: "divided", mkt10: "divided", village0: "divided", village1: "divided",
  haunt0: "divided", haunt1: "divided", haunt2: "divided",
};
export const townPlanOf = (id: string): TownPlan => PLAN_OF[id] ?? "cottage";
export const TOWN_PLAN_IDS = Object.keys(PLAN_OF);
/** Local (pre-flip) collision boxes [cx, cz, hx, hz]; the door is at x 0, z +4.9 and the cottage interior is 5.15 x 4.85 half-size. */
export const PLAN_BOXES: Record<TownPlan, [number, number, number, number][]> = {
  cottage: [],
  shop: [[-3.4, 1.6, 1.5, 0.38], [-1.95, 2.45, 0.14, 0.95], [-4.8, 3.4, 0.3, 1.1]],
  tower: [[-3.5, 2.6, 0.62, 0.62]],
  divided: [[-2.8, 2.0, 0.12, 1.6], [-4.3, 2.5, 0.55, 1.0]],
};
export function townPlanBoxes(id: string, hx0: number, hz0: number, flip: 1 | -1): [number, number, number, number][] {
  return PLAN_BOXES[townPlanOf(id)].map(([x, z, hx, hz]) => [hx0 + x * flip, hz0 + z, hx, hz]);
}
/** Where E leaves a town-kit room: just inside the +z wall at the door (interior half-depth matches interiorHalf's cottage branch). */
export function townExitSpot(h: { x: number; z: number; d?: number }) {
  const hz = Math.max(4.85, (h.d ?? 9.6) * 0.44);
  return { x: h.x, z: h.z + hz - 0.25 };
}
