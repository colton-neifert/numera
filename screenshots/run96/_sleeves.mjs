import { boot } from "../run55/_lib.mjs";
// In game: the snug hero sleeve (HERO_SLEEVE_GEO) in the swing, climb and shield-up poses, close up from
// front 3/4, side and back 3/4. Pose flags are pinned (getters) so the physics can't clear them.
const tag = process.argv[2] || "check";
const only = (process.env.POSES || "swing,climb,block").split(",");
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
const pin = (k, f) => L(([k, f]) => { const l = window.__gameTest.live(); const fn = new Function("return " + f); Object.defineProperty(l, k, { configurable: true, get: fn, set: () => {} }); }, [k, f]);
const unpin = (k, v) => L(([k, v]) => { const l = window.__gameTest.live(); Object.defineProperty(l, k, { configurable: true, writable: true, value: v }); }, [k, v]);
const cam = (a, d, ly) => L(([a, d, ly]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * d, y: l.y + ly + 0.15, z: l.z - Math.cos(ang) * d, lx: l.x, ly: l.y + ly, lz: l.z }; }, [a, d, ly]);
const poses = {
  swing: [["hasSword", "true"], ["swordDrawn", "true"], ["holding", "'sword'"], ["swinging", "true"]],
  climb: [["climbing", "'wall'"], ["climbV", "0.5"], ["climbPhase", "performance.now() * 0.004"]],
  block: [["hasShield", "true"], ["holding", "'shield'"], ["shieldUp", "true"]],
};
for (const p of only) {
  for (const [k, f] of poses[p]) await pin(k, f);
  await page.waitForTimeout(2500);
  for (const [n, a] of [["q34", Math.PI * 0.25], ["side", Math.PI * 0.5], ["lside", -Math.PI * 0.5], ["backq34", Math.PI * 0.8]]) {
    await cam(a, 1.7, 1.15); await page.waitForTimeout(1200);
    await page.screenshot({ path: `screenshots/run96/${tag}-sleeve-${p}-${n}.png`, clip: { x: 262, y: 84, width: 500, height: 560 }, timeout: 120000 });
  }
  for (const [k] of poses[p]) await unpin(k, k === "climbing" || k === "holding" ? null : k === "climbV" || k === "climbPhase" ? 0 : false);
  await page.waitForTimeout(800);
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
