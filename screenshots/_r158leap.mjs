// Run 158 LEAPFROG: play the game to a win with the keyboard (or touch with --touch), logging every jump; shots in run158/leap/.
import { chromium } from "playwright";
import fs from "node:fs";
const touch = process.argv.includes("--touch");
const out = "screenshots/run158/leap";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: touch });
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${process.argv[2] ?? 8080}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(4000);
const spot = await page.evaluate(async () => { const m = await import("/src/game/world3d/leapfrog.tsx"); return m.LEAP_SPOT; });
await page.evaluate((s) => { window.__gameTest.live().warpTo = { x: s.x - 1.2, z: s.z - 0.9 }; }, spot);
await page.waitForTimeout(3000);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { near: l.nearLeap, leap: l.leap && { ph: l.leap.phase, j: l.leap.jump, t: +l.leap.t.toFixed(2) }, fr: window.__frameN ?? 0, blinkN: l.blinkN, noBlink: l.noBlink, oc: Boolean(l.ocarina), x: +l.x.toFixed(1), z: +l.z.toFixed(1), coins: window.__gameTest.get().coins }; });
console.log("at boy", JSON.stringify(await st()));
await page.keyboard.press("KeyF");
await page.waitForTimeout(1600);
console.log("started", JSON.stringify(await st()));
await page.screenshot({ path: `${out}/ready.png` });
if (process.argv.includes("--stop")) {
  await page.waitForTimeout(2500);
  await page.locator("button", { hasText: /^Stop$/ }).click();
  await page.waitForTimeout(1500);
  console.log("STOP", JSON.stringify(await st()), "jumpBtn", await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "JUMP")));
  await page.screenshot({ path: `${out}/stopped.png` });
  await browser.close();
  process.exit(0);
}
let shots = 0, boyShot = 0, winShot = 0;
for (let i = 0; i < 160; i++) {
  const s = await st();
  if (!s.leap) { console.log("ended", JSON.stringify(s)); break; }
  if (s.leap.ph === "ready") {
    const hud = await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "JUMP"));
    if (hud) {
      if (touch) await page.locator("button", { hasText: /^JUMP$/ }).tap(); else await page.keyboard.press("Space");
      console.log("press", i, JSON.stringify(s));
      await page.waitForTimeout(420);
      if (shots < 1) { await page.screenshot({ path: `${out}/vault.png` }); shots++; }
    }
  }
  if (s.leap.ph === "vault" && s.leap.j % 2 === 1 && s.leap.t > 0.35 && !boyShot) { await page.screenshot({ path: `${out}/boy-vault.png` }); boyShot = 1; }
  if (s.leap.ph === "cheer" && !winShot) { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/win.png` }); console.log("WIN", JSON.stringify(s)); winShot = 1; }
  if (i % 4 === 0) console.log("tick", i, JSON.stringify(s));
  await page.waitForTimeout(250);
}
console.log("final", JSON.stringify(await st()));
await browser.close();
