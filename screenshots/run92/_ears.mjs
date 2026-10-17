import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "after";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
await L(() => { let p = window.__viewScene.getObjectByName("heroHead"); while (p) { if (p.type === "Group" && !p.name && p.rotation.y) p.rotation.y = 0; p = p.parent; } });
const items = (process.env.ITEMS || "none").split(",");
for (const it of items) {
  await L((it) => { const l = window.__gameTest.live(); l.hat = ["bloom", "flute"].includes(it) ? null : it; l.flowerHat = it === "bloom"; l.ocarina = it === "flute"; l.viewerAnim = "idle"; l.viewerLookY = +(process.env.LOOKY || 1.6); l.viewerDist = +(process.env.DIST || 2.2); l.viewerPitch = +(process.env.PITCH || 0.08); }, it);
  for (const [n, yaw] of [["front", 0], ["q34", Math.PI / 4], ["side", Math.PI / 2], ["backq34", Math.PI * 0.75], ["back", Math.PI]]) {
    await L((y) => { window.__gameTest.live().viewerYaw = y; }, yaw);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `screenshots/run92/${tag}-ear-${n}.png`, clip: process.env.FULL ? undefined : { x: 312, y: 30, width: 400, height: 460 }, timeout: 120000 });
  }
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
