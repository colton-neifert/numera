// Run 114: what is the arena floor made of? Shoot it on low and high graphics (BiomeDress, which lays the 38 m
// sand disc, only draws on high), from the start spot and looking down near the middle.
import { boot } from "./_r26lib.mjs";
const q = process.argv[2] || "high";
const { browser, page, L } = await boot(q, { width: 640, height: 480 });
await L(() => window.__gameTest.enter("arena"));
await page.waitForFunction(() => window.__gameTest.get().world === "arena" && !window.__gameTest.live().roomWarp, null, { timeout: 90000 }).catch(() => {});
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 6; l.z = 20; l.yaw = Math.PI; window.__gameTest.live().foes?.forEach?.((f) => { f.hp = 0; }); });
await page.waitForTimeout(7000);
const h = await L(async () => { const f = await import("/src/game/world3d/field.ts"); return [f.heightAt(0, 0).toFixed(2), f.heightAt(6, 20).toFixed(2), window.__gameTest.live().quality]; });
console.log(q, "heightAt(0,0), (6,20), quality", h);
await page.screenshot({ path: `screenshots/${process.env.DIR || "run114"}/arena-${q}${process.env.SUF || ""}.jpg`, quality: 70 });
await browser.close();
