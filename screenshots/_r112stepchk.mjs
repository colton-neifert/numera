import { boot } from "./_r26lib.mjs";
import { hookSfx, sfxLog } from "./_r94lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
await hookSfx(L);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 0; l.z = 96 - 33; l.yaw = Math.PI; });
await page.waitForTimeout(3000); await sfxLog(L, true);
await page.keyboard.down("w");
const p0 = await L(() => window.__gameTest.live().playT);
for (let i = 0; i < 200; i++) { await page.waitForTimeout(500); if ((await L(() => window.__gameTest.live().playT)) - p0 > 1.6) break; }
await page.keyboard.up("w");
const log = (await sfxLog(L)).filter((e) => e.k === "step");
console.log("drawbridge steps", log.length, [...new Set(log.map((e) => e.a))].join(" | "), "at z", await L(() => window.__gameTest.live().z.toFixed(1)), "down", await L(async () => (await import("/src/game/world3d/field.ts")).moatGate.down));
await browser.close();
