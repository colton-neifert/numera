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
const views = [["y0", 0, 0.05], ["y45", Math.PI * 0.25, 0.1], ["y90", Math.PI / 2, 0.05], ["y135", Math.PI * 0.75, 0.1], ["y180", Math.PI, 0.05], ["y270", Math.PI * 1.5, 0.05], ["top", 0.0, 1.35], ["top90", Math.PI / 2, 1.1]];
for (const [n, yaw, pitch] of views) {
  await L(([y, p]) => { const l = window.__gameTest.live(); l.viewerYaw = y; l.viewerPitch = p; }, [yaw, pitch]);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `screenshots/run61/ears-${tag}-${n}.png`, clip: { x: 262, y: 52, width: 500, height: 398 } });
}
if (process.argv[3] === "pose") {
  for (const a of ["ride", "block"]) {
    await L((a) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerLookY = 1.25; l.viewerDist = 3.2; }, a);
    for (const [n, yaw] of [["y0", 0], ["y45", Math.PI * 0.25], ["y90", Math.PI / 2], ["y270", Math.PI * 1.5]]) {
      await L((y) => { const l = window.__gameTest.live(); l.viewerYaw = y; l.viewerPitch = 0.12; }, yaw);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `screenshots/run61/fixed-${a}-${n}.png` });
    }
  }
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
