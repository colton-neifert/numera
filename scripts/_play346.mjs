// Run 346: real-play lava burn on a shallow river point found by lavaAt (the run 340 probe's guessed point was not lava).
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { boot } from "./_qa340.mjs";
const dir = mkdtempSync(join(tmpdir(), "p346-"));
writeFileSync(join(dir, "islandShape.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const I = await import(pathToFileURL(join(dir, "islandShape.mjs")).href);
const V = I.VOLCANO;
let pt = null;
for (let d = 160; d < 420 && !pt; d += 6) for (let a = -3.1; a < 3.1 && !pt; a += 0.02) {
  const x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d; const h = I.lavaAt(x, z);
  if (h && h.flow && !h.deep && I.lavaAt(x + 3, z) && I.lavaAt(x - 3, z) && I.lavaAt(x, z + 3) && I.lavaAt(x, z - 3)) pt = { x, z };
}
console.log("flow point", pt);
const { browser, page } = await boot("low");
await page.evaluate(() => window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }));
await page.evaluate(() => { const L = window.__gameTest.live(); L.cine = null; });
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null; L.hop = null; L.x = x; L.z = z; L.y = window.__controlsTest.getHeight(x, z) + 0.3; L.grounded = false; L.speed = 0; L.ledgeDropT = 0; window.__gameTest.set({ hp: 44, quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }); }, pt);
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(700);
  console.log(JSON.stringify(await page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), y: +L.y.toFixed(1), gr: L.grounded, hp: window.__gameTest.get().hp, hint: L.hint, sink: !!L.lavaSink }; })));
}
await browser.close();
