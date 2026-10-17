// Run 98: open the axe chest by real input (same flow as the other agent's _r94chest.mjs), log the hero's arm
// angles every rendered frame and grab a side-view frame sheet. Usage: node _chest.mjs before|after
import { boot } from "../_r26lib.mjs";
import { press, place, faceYaw, burst } from "../_r94lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const CH = { id: "maxe", x: -19.4, z: 8.2 };
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 700 });
await L((id) => window.__controlsTest.qaForgetChest(id), CH.id);
if (process.env.HOLD) await L((h) => { window.__gameTest.live().holding = h; }, process.env.HOLD);
await place(L, CH.x, CH.z + 1.05, faceYaw(CH.x, CH.z + 1.05, CH.x, CH.z));
await page.waitForTimeout(6000);
await place(L, CH.x, CH.z + 1.05, faceYaw(CH.x, CH.z + 1.05, CH.x, CH.z));
await page.waitForTimeout(1500);
await press(page, "KeyF");
await page.waitForTimeout(1500);
const gy = await L(async () => { const m = await import(performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes("/src/game/world3d/lush/grid.ts")).pop()); return m.sampleH(-19.4, 8.2); });
// Side camera: east of the hero, level with the chest.
const C = [CH.x + 3.2, gy + 1.5, CH.z + 1.0], T = [CH.x, gy + 0.8, CH.z + 0.6];
await L(() => {
  window.__armLog = [];
  const s = window.__three.scene;
  const tick = () => {
    const l = window.__gameTest.live();
    const a = s.getObjectByName("heroArmR"), b = s.getObjectByName("heroArmL"), f = s.getObjectByName("heroForeR");
    const held = [];
    s.getObjectByName("heroHandR")?.parent?.traverseVisible?.((o) => { if (o.isMesh && o.geometry?.type === "BoxGeometry" && o.parent?.parent?.name === "" ) held.push(1); });
    if (l.chestOpen || l.getItem) window.__armLog.push({ t: l.chestOpen ? +l.chestOpen.t.toFixed(2) : -1, get: l.getItem, hold: l.holding, rA: a ? +a.rotation.x.toFixed(2) : null, lA: b ? +b.rotation.x.toFixed(2) : null, rF: f ? +f.rotation.x.toFixed(2) : null });
    if (window.__armLog.length < 400) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await L(() => window.__gameTest.quiz(true));
const side = await burst(L, C, T, 12, 120);
side.forEach((u, i) => fs.writeFileSync(`screenshots/run98/${TAG}-chest-f${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
await page.waitForTimeout(3000);
const log = await L(() => window.__armLog);
fs.writeFileSync(`screenshots/run98/${TAG}-chest-armlog.json`, JSON.stringify(log));
console.log(log.filter((_, i) => i % 3 === 0).map((e) => `${e.t}|${e.get}|${e.hold}|R${e.rA}/L${e.lA}/F${e.rF}`).join("  "));
console.log("errors", errors.slice(0, 5));
await browser.close();
