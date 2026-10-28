// Run 158 b17: wooden shield burn + steel shield QA. OUT=dir node screenshots/_r158shield17.mjs
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run158/shield17"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(3000);
await p.evaluate(() => { const g = window.__gameTest; g.set({ hasShield: true, hasSword: true, coins: 400 }); g.live().hasShield = true; });
await p.waitForTimeout(800);
const cam = async (name, side = 1) => {
  await p.evaluate((side) => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw);
    window.__controlsTest.setShot({ x: l.x + fx * 2.2 + fz * 0.9 * side, y: l.y + 1.4, z: l.z + fz * 2.2 - fx * 0.9 * side, lx: l.x, ly: l.y + 0.8, lz: l.z }); }, side);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/${name}.png` });
};
await p.keyboard.down("KeyR");
await p.waitForTimeout(600);
// real ember shot from in front: try both facing conventions
const res = await p.evaluate(async () => {
  const l = window.__gameTest.live(); const out = [];
  for (const sg of [1, -1]) {
    const fx = -Math.sin(l.yaw) * sg, fz = -Math.cos(l.yaw) * sg;
    l.foeShots.push({ x: l.x + fx * 4, y: l.y + 0.8, z: l.z + fz * 4, vx: -fx * 9.4, vz: -fz * 9.4, age: 0, fire: true });
    await new Promise((r) => setTimeout(r, 900));
    out.push({ sg, fire: l.shieldFire, up: l.shieldUp });
    if (l.shieldFire > 0) break;
  }
  return out;
});
console.log("ember shot", JSON.stringify(res));
await p.evaluate(() => { window.__gameTest.live().shieldFire = 1.2; });
await cam("burn-a");
// let go -> flames out
await p.keyboard.up("KeyR");
await p.waitForTimeout(1500);
console.log("after lowering", JSON.stringify(await p.evaluate(() => { const l = window.__gameTest.live(); return { fire: l.shieldFire, char: l.shieldChar, has: window.__gameTest.live().hasShield }; })));
// hold through: burns away
await p.keyboard.down("KeyR");
await p.evaluate(() => { window.__gameTest.live().shieldFire = 0.001; });
const t0 = Date.now();
await p.waitForFunction(() => !window.__gameTest.live().hasShield, null, { timeout: 30000 }).catch(() => {});
console.log("burned away", JSON.stringify(await p.evaluate(() => ({ has: window.__gameTest.live().hasShield, banner: window.__gameTest.live().banner }))), "ms", Date.now() - t0);
await p.keyboard.up("KeyR");
await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/burned-away.png` });
// steel shield: owned -> carried in hand and on the back; ember shots no longer light it
await p.evaluate(() => { window.__gameTest.set({ hasShield: true, quests: { metalShield: 1 } }); window.__gameTest.live().hasShield = true; });
await p.waitForTimeout(800);
await p.keyboard.down("KeyR");
await p.waitForTimeout(600);
const res2 = await p.evaluate(async () => {
  const l = window.__gameTest.live(); const out = [];
  for (const sg of [1, -1]) {
    const fx = -Math.sin(l.yaw) * sg, fz = -Math.cos(l.yaw) * sg;
    l.foeShots.push({ x: l.x + fx * 4, y: l.y + 0.8, z: l.z + fz * 4, vx: -fx * 9.4, vz: -fz * 9.4, age: 0, fire: true });
    await new Promise((r) => setTimeout(r, 900));
    out.push({ sg, fire: l.shieldFire, hp: window.__gameTest.get().hp });
  }
  return out;
});
console.log("steel vs ember", JSON.stringify(res2));
await cam("steel-held");
await p.keyboard.up("KeyR");
await p.waitForTimeout(800);
await p.evaluate(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw);
  window.__controlsTest.setShot({ x: l.x - fx * 2.0 + 0.6, y: l.y + 1.5, z: l.z - fz * 2.0, lx: l.x, ly: l.y + 0.9, lz: l.z }); });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/steel-back.png` });
await b.close();
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
