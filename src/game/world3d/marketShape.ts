// Run 158 b18 THE MARKET: the castle town is its own area (realm "market") far off the map, entered through the
// castle gatehouse (fade). Flat floor; +z (local) points to the castle.
export const MARKET = { x: 5400, z: 5300 };
export const MARKET_FLOOR = 6;
/** Plaza radius inside the ring of houses. */
export const PLAZA_R = 17.4;
export const FOUNTAIN_R = 2.5;
export function inMarketZone(x: number, z: number) {
  return Math.abs(x - MARKET.x) < 70 && Math.abs(z - MARKET.z) < 70;
}
/** Run 330 BIG_CITY: the town wall is a big circle this far out (it was 30 m). Two more rings of houses fill the inside. */
export const CITY_R = 62;
/** Half-width of the paved avenues that run from the gates to the square. */
export const AVENUE_HW = 3.2;
