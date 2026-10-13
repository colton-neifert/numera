// node screenshots/_secprobe.mjs — tunic skirt and hair lag on stops, turns and landings, then settle
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
let fails = 0;
const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i)); };
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
import fs from "node:fs";
const G = () => ev(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 90000) await page.waitForTimeout(40); };
const shot = async (file, side) => { const url = await ev((side) => { const l = window.__gameTest.live(); const C = window.__cam.constructor; const cam = new C(30, 960 / 600, 0.05, 200); const a = l.yaw + side; cam.position.set(l.x - Math.sin(a) * 3.6, l.y + 1.0, l.z - Math.cos(a) * 3.6); cam.lookAt(l.x, l.y + 0.85, l.z); cam.updateMatrixWorld(); window.__gl.render(window.__scene, cam); return window.__gl.domElement.toDataURL("image/png"); }, side); fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64")); };
const L = () => ev(() => { const l = window.__gameTest.live(); return { hem: +l.hemLag.toFixed(3), hair: +l.hairLag.toFixed(3), sp: +l.speed.toFixed(1) }; });
while ((await G()) < 1) await page.waitForTimeout(300);
await waitG(0.5);
const rest = await L();
await shot("screenshots/npcs/r19-sec-rest.png", Math.PI / 2);
await page.keyboard.down("w"); await waitG(0.8);
await page.keyboard.up("w");
let peakStop = { hem: 0, hair: 0 }; let shotDone = false;
for (let i = 0; i < 8; i++) { const s = await L(); peakStop.hem = Math.max(peakStop.hem, s.hem); peakStop.hair = Math.max(peakStop.hair, s.hair); if (!shotDone && s.hem > 0.05) { await shot("screenshots/npcs/r19-sec-stop.png", Math.PI / 2); shotDone = true; } await waitG(0.03); }
await waitG(2.0); const settled = await L();
// Turn while running.
await page.keyboard.down("w"); await waitG(0.4); await page.keyboard.down("a");
let peakTurn = 0; for (let i = 0; i < 6; i++) { const s = await L(); peakTurn = Math.max(peakTurn, s.hem); if (i === 3) await shot("screenshots/npcs/r19-sec-turn.png", Math.PI); await waitG(0.05); }
await page.keyboard.up("a"); await page.keyboard.up("w");
await waitG(2.0); const settled2 = await L();
// Jump and land.
await ev(() => { const l = window.__gameTest.live(); l.y += 2.2; l.grounded = false; });
let peakLand = 0, air = 0; for (let i = 0; i < 20; i++) { const s = await L(); peakLand = Math.max(peakLand, s.hem); const gr = await ev(() => window.__gameTest.live().grounded); if (!gr) air++; if (s.hem > 0.04 && air && peakLand <= s.hem) { await shot("screenshots/npcs/r19-sec-land.png", Math.PI / 2); } await waitG(0.04); }
await waitG(2.0); const settled3 = await L();
console.log(JSON.stringify({ rest, peakStop, settled, peakTurn, settled2, peakLand, settled3 }));
rec("skirt swings on a stop", peakStop.hem > 0.04, peakStop);
rec("hair lags on a stop", peakStop.hair > 0.02, peakStop);
rec("skirt swings out on a turn", peakTurn > 0.06, { peakTurn });
rec("skirt reacts to a landing", peakLand > 0.04, { peakLand, airSamples: air });
rec("everything settles", settled.hem < 0.02 && settled2.hem < 0.02 && settled3.hem < 0.02 && settled3.hair < 0.01, { settled, settled2, settled3 });
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
