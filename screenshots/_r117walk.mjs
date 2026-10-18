// Run 117: real walks (W held, steered each 0.4 s) along the cliff trail out of the Side Cave and the south trail
// through the gorge. ROUTE=cliff|south. The south walk clears the hush log first (that's the axe puzzle) unless LOG=keep.
import { boot } from "./_r26lib.mjs";
const ROUTE = process.env.ROUTE || "south";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const routes = {
  cliff: [[-140, -150], [-146, -156], [-156, -166], [-170, -180], [-188, -168], [-206, -152], [-230, -147]],
  south: [[-192, -244], [-196, -266], [-197, -280], [-197, -296], [-208, -302], [-211, -312], [-216, -324], [-236, -348]],
};
const pts = routes[ROUTE];
await L(async ([x, z, keep]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.x = x; l.z = z; l.speed = 0;
  if (!keep) { const ent = performance.getEntriesByType("resource").map((r) => r.name); const H = await import(ent.filter((n) => n.includes("/src/game/world3d/hidden.ts")).pop()); H.clearHushLog(); } }, [pts[0][0], pts[0][1], process.env.LOG === "keep"]);
await page.waitForTimeout(5000);
const pos = () => L(() => { const l = window.__gameTest.live(); return [+l.x.toFixed(1), +l.z.toFixed(1), +l.y.toFixed(1), +l.playT.toFixed(1)]; });
const log = [["start", await pos()]];
await page.keyboard.down("w");
for (let k = 1; k < pts.length; k++) {
  const [tx, tz] = pts[k]; const t0 = (await pos())[3]; let stuck = false;
  for (;;) { await page.waitForTimeout(400);
    const p = await L(([tx, tz]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(tx - l.x), -(tz - l.z)); l.camYaw = l.yaw; return [l.x, l.z, l.playT]; }, [tx, tz]);
    if (Math.hypot(p[0] - tx, p[1] - tz) < 2.2) break;
    if (p[2] - t0 > 12) { stuck = true; break; } }
  log.push([`wp${k}${stuck ? " STUCK" : ""}`, await pos()]);
  if (k === Math.floor(pts.length / 2)) await page.screenshot({ path: `screenshots/run117/walk-${ROUTE}-mid.jpg`, quality: 72 });
  if (stuck) break;
}
await page.keyboard.up("w");
await page.waitForTimeout(2500);
await page.screenshot({ path: `screenshots/run117/walk-${ROUTE}-end.jpg`, quality: 72 });
console.log(ROUTE, JSON.stringify(log));
await browser.close();
