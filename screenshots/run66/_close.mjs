import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 700 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
// Undo the turntable's accumulated spin so the yaw labels are real.
await L(() => { let p = window.__viewScene.getObjectByName("heroHead"); while (p) { if (p.type === "Group" && !p.name && p.rotation.y) p.rotation.y = 0; p = p.parent; } });
await L(() => { const l = window.__gameTest.live(); l.viewerAnim = "idle"; l.viewerLookY = 1.78; l.viewerDist = 1.45; });
const views = [["ears-y45", Math.PI * 0.25, 0.1], ["ears-y90", Math.PI / 2, 0.05], ["ears-y180", Math.PI, 0.05]];
for (const [n, yaw, pitch] of process.env.LOWER ? [] : views) {
  await L(([y, p]) => { const l = window.__gameTest.live(); l.viewerYaw = y; l.viewerPitch = p; }, [yaw, pitch]);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `screenshots/run66/close-${tag}-${n}.png`, clip: { x: 262, y: 52, width: 500, height: 398 } });
}
{
  for (const a of ["idle"]) {
    await L((a) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerLookY = 0.62; l.viewerDist = 1.5; }, a);
    for (const [n, yaw, ly] of [["hands-y0", 0, 0.62], ["hands-y90", Math.PI / 2, 0.62], ["hands-y200", Math.PI * 1.1, 0.62], ["boots-y30", Math.PI * 0.17, 0.12]]) {
      await L((ly) => { window.__gameTest.live().viewerLookY = ly; }, ly);
      await L((y) => { const l = window.__gameTest.live(); l.viewerYaw = y; l.viewerPitch = 0.12; }, yaw);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `screenshots/run66/close-${process.argv[2]}-${n}.png`, clip: { x: 212, y: 52, width: 600, height: 398 } });
    }
  }
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
