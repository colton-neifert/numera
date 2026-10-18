// Run 123: walk into the Oldroot mouth from 4 m out; it must still open the cave realm (live.realm "oldroot").
import { boot } from "./_r26lib.mjs";
const { browser, page, L, errors } = await boot("low", { width: 640, height: 480 });
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -86, z: -12 }; });
await page.waitForTimeout(6000);
// keep the camera square to the mouth so S walks straight down -z
await L(() => { const l = window.__gameTest.live(); l.x = -86; const f = () => { const l = window.__gameTest.live(); l.camYaw = +(window.__camYaw ?? 0); requestAnimationFrame(f); }; f(); });
await page.waitForTimeout(8000);
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), realm: l.realm }; });
console.log("start", JSON.stringify(await st()));
let got = null;
await page.keyboard.down(process.env.KEY || "s");
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); const s = await st(); if (s.realm === "oldroot") { got = s; break; } }
await page.keyboard.up(process.env.KEY || "s");
console.log(got ? "ENTERED " + JSON.stringify(got) : "NOT ENTERED " + JSON.stringify(await st()), "errors", errors.length);
await browser.close();
