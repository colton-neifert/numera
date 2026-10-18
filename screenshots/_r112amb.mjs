// Run 112: ambience follows its source. Stops in order (game camera, settle 1.5 game-s each): the green, Oakstead
// square, the campfire, the east stream, inside the castle, a temple, back on the green. Logs the ambient layer
// targets (window.__amb) and the sfx calls per stop; anything that stays up after you leave its source is a leak.
import { boot } from "./_r26lib.mjs";
import { hookSfx, sfxLog } from "./_r94lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
await hookSfx(L);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
const settle = async (s = 1.5) => { const p0 = await L(() => window.__gameTest.live().playT); for (let w = 0; w < 200; w++) { await page.waitForTimeout(500); if ((await L(() => window.__gameTest.live().playT)) - p0 > s) break; } };
const out = [];
const rec = async (name) => { await settle(); const a = await L(() => window.__amb); const s = await sfxLog(L, true); const by = {}; for (const e of s) by[e.k] = (by[e.k] || 0) + 1; out.push({ name, amb: a, sfx: by }); console.log(name, JSON.stringify(a), JSON.stringify(by)); };
const VX = await L(async () => { const f = await import("/src/game/world3d/field.ts"); return [f.VX, f.VZ]; });
for (const [name, x, z] of [["green", 60, -30], ["oak-square", 2, -126], ["campfire", VX[0] + 1.6, VX[1] + 8], ["stream", 79, 47], ["green-again", 60, -30]]) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.speed = 0; }, [x, z]); await rec(name);
}
for (const w of ["keep", "marsh"]) {
  await L((w) => window.__gameTest.enter(w), w);
  await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp, w, { timeout: 90000 }).catch(() => {});
  await rec("in-" + w);
}
await L(() => window.__gameTest.enter("meadow"));
await page.waitForFunction(() => window.__gameTest.get().world === "meadow" && !window.__gameTest.live().roomWarp, null, { timeout: 90000 }).catch(() => {});
await L(() => { const l = window.__gameTest.live(); l.x = 60; l.z = -30; }); await rec("green-after-temple");
fs.writeFileSync("screenshots/run112/amb.json", JSON.stringify(out, null, 1));
await browser.close();
