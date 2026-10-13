// node screenshots/_faceprobe.mjs — hero face: varied blinks, eyes on nearby NPCs, surprise on a splash, smile on a pickup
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
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 90000) await page.waitForTimeout(50); };
// Close-up of the face from a throwaway camera in front of the hero (dev hooks __gl/__scene/__cam).
const faceShot = async (file, side = 0) => { const url = await ev((side) => { const l = window.__gameTest.live(); const C = window.__cam.constructor; const cam = new C(28, 960 / 600, 0.05, 200); const fx = -Math.sin(l.yaw + side), fz = -Math.cos(l.yaw + side); const hy = l.y + 1.3; cam.position.set(l.x + fx * 2.6, hy + 0.1, l.z + fz * 2.6); cam.lookAt(l.x, hy, l.z); cam.updateMatrixWorld(); window.__gl.render(window.__scene, cam); return window.__gl.domElement.toDataURL("image/png"); }, side); fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64")); };
while ((await G()) < 1) await page.waitForTimeout(300);
// Blinks over 6 game seconds.
const b0 = await ev(() => window.__gameTest.live().blinkN); const ts = [];
const tA = await G(); let last = b0; while ((await G()) - tA < 6) { const b = await ev(() => window.__gameTest.live().blinkN); if (b !== last) { ts.push(+(await G()).toFixed(2)); last = b; } await page.waitForTimeout(40); }
const gaps = ts.slice(1).map((t, i) => +(t - ts[i]).toFixed(2));
rec("hero blinks, at varied intervals", ts.length >= 2 && (gaps.length < 2 || Math.max(...gaps) - Math.min(...gaps) > 0.3), { n: ts.length, gaps });
// Gaze: an NPC ahead-left.
const npc = await ev(() => { const l = window.__gameTest.live(); let best = null; for (const [id, p] of Object.entries(l.npcPos)) { const d = Math.hypot(p.x - l.x, p.z - l.z); if (!best || d < best.d) best = { id, x: p.x, z: p.z, d }; } return best; });
let gz = null;
if (npc) {
  // Stand 3 m from the NPC with it 35° to the hero's left; re-place a few times (villagers wander).
  for (let k = 0; k < 4; k++) {
    await ev(([id]) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; const yaw = 0.3; const a = yaw + 0.6; l.x = p.x + Math.sin(a) * 3; l.z = p.z + Math.cos(a) * 3; l.y = 8; l.yaw = yaw; l.speed = 0; }, [npc.id]);
    await waitG(0.9);
    gz = await ev(() => { const l = window.__gameTest.live(); return { at: l.gazeAt, x: +l.gazeX.toFixed(2) }; });
    if (gz.at) break;
  }
  await faceShot("screenshots/npcs/r19-face-glance.png");
  await page.screenshot({ path: "screenshots/npcs/r19-face-glance-wide.png" });
}
rec("eyes pick up a nearby NPC", Boolean(gz && gz.at), gz);
rec("eyes shift sideways toward it", Boolean(gz && Math.abs(gz.x) > 0.2), gz);
// Surprise on a splash (swim entry counter), then a smile on a pickup (coins up).
await ev(() => { const l = window.__gameTest.live(); l.swimEnterN = (l.swimEnterN || 0) + 1; });
await waitG(0.15); const f1 = await ev(() => ({ ...window.__gameTest.live().faceFx }));
await faceShot("screenshots/npcs/r19-face-surprise.png");
await waitG(1.2);
await ev(() => window.__gameTest.set({ coins: (window.__gameTest.store().coins || 0) + 3 }));
await waitG(0.15); const f2 = await ev(() => ({ ...window.__gameTest.live().faceFx }));
await faceShot("screenshots/npcs/r19-face-smile.png");
await waitG(1.6); const f3 = await ev(() => ({ ...window.__gameTest.live().faceFx }));
await faceShot("screenshots/npcs/r19-face-neutral.png");
rec("surprise after a splash", f1.kind === "surprise" && f1.t > 0, f1);
rec("smile after a pickup", f2.kind === "smile" && f2.t > 0, f2);
rec("expression wears off", f3.t === 0, f3);
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
