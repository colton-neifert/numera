// Run 158: swing trail + charge glow frames. node _r158swing.mjs outPrefix
import { chromium } from "playwright";
const out = process.argv[2] || "screenshots/run158/combat14/x";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 800, height: 560 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene);
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.evaluate(() => { const s = window.__gameTest.store(); s.grantSword?.(); s.grantShield?.(); window.__gameTest.set({ hasShield: true, hasSword: true }); const l = window.__gameTest.live(); l.warpTo = { x: 6, z: -30 }; l.yaw = 0; l.camYaw = 0; });
await p.waitForTimeout(5000);
const shotsAt = async (tag, times) => { const t0 = Date.now(); for (const ms of times) { const w = ms - (Date.now() - t0); if (w > 0) await p.waitForTimeout(w); await p.screenshot({ path: `${out}-${tag}-${ms}.png` }); } };
// tap swing; freeze the game mid-swing (paused + trail hold) for the shot
for (const at of [0.35, 0.6]) {
  await p.evaluate((at) => { window.__freezeAt = at; const tick = () => { const l = window.__gameTest.live(); if (l.swinging && l.swingU >= window.__freezeAt) { l.paused = true; window.__trailHold = true; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, at);
  await p.keyboard.down("KeyV"); await p.waitForTimeout(40); await p.keyboard.up("KeyV");
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}-swing-${at}.png` });
  await p.evaluate(() => { window.__gameTest.live().paused = false; window.__trailHold = false; });
  await p.waitForTimeout(900);
}
await p.waitForTimeout(900);
// hold to charge
await p.keyboard.down("KeyV");
await shotsAt("charge", [700, 1600, 2600]);
const st = await p.evaluate(() => { const l = window.__gameTest.live(); return { charging: l.charging, lvl: l.chargeLvl, u: l.chargeU }; });
await p.keyboard.up("KeyV");
await shotsAt("spin", [80, 200, 360]);
console.log(JSON.stringify(st), "errs", errs.length, errs.slice(0, 2).join("|"));
await b.close();
