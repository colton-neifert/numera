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
const P=I.LAVA_POOLS[0]; const surf=I.poolSurfY(P); let pt = {x:P.x,z:P.z};

const { browser, page } = await boot("low");
await page.evaluate(() => { window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests ?? {}), onyxFieldSwoop: 1 } }); window.__gameTest.store().grantGlider(); const L = window.__gameTest.live(); L.cine = null; });
await page.evaluate(({ x, z, y }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.x = x; L.z = z; L.y = y; L.grounded = false; L.speed = 0; L.mp = 1; }, { x: pt.x, z: pt.z, y: surf + 84 });
for (let i = 0; i < 22; i++) { await page.waitForTimeout(1500); console.log(JSON.stringify(await page.evaluate((surf) => { const L = window.__gameTest.live(); return { aboveSurf: +(L.y - surf).toFixed(1), vy: +(L.airVy ?? 0).toFixed(2), gl: L.gliding, up: +(L.updraft ?? 0).toFixed(1), mp: +(L.mp ?? 0).toFixed(2) }; }, surf))); }
await browser.close();
