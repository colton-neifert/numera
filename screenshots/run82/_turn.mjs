import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
// In-game, Oakstead daylight: orbit the shot camera around the hero.
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
for (const [n, a] of [["front", 0], ["q34", Math.PI * 0.25], ["side", Math.PI / 2], ["back", Math.PI]]) {
  await L((a) => { const l = window.__gameTest.live(); const f = l.yaw; const ang = f + a; l.shotCam = { x: l.x - Math.sin(ang) * 3.0, y: l.y + 1.3, z: l.z - Math.cos(ang) * 3.0, lx: l.x, ly: l.y + 0.95, lz: l.z }; }, a);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `screenshots/run82/${tag}-game-${n}.png`, clip: { x: 287, y: 64, width: 450, height: 640 }, timeout: 120000 });
}
await L(() => { window.__gameTest.live().shotCam = null; window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
await L(() => { let p = window.__viewScene.getObjectByName("heroHead"); while (p) { if (p.type === "Group" && !p.name && p.rotation.y) p.rotation.y = 0; p = p.parent; } });
await L(() => { const l = window.__gameTest.live(); l.viewerAnim = "idle"; l.viewerLookY = 0.95; l.viewerDist = 3.4; l.viewerPitch = 0.06; });
for (const [n, yaw] of [["front", 0], ["q34", Math.PI * 0.25], ["side", Math.PI / 2], ["back", Math.PI]]) {
  await L((y) => { window.__gameTest.live().viewerYaw = y; }, yaw);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `screenshots/run82/${tag}-lab-${n}.png`, clip: { x: 287, y: 20, width: 450, height: 600 }, timeout: 120000 });
}
// Face close-up front and 3/4.
await L(() => { const l = window.__gameTest.live(); l.viewerLookY = 1.5; l.viewerDist = 2.0; });
for (const [n, yaw] of [["neck-front", 0], ["neck-q34", Math.PI * 0.25], ["neck-side", Math.PI / 2]]) {
  await L((y) => { window.__gameTest.live().viewerYaw = y; }, yaw);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `screenshots/run82/${tag}-lab-${n}.png`, clip: { x: 287, y: 20, width: 450, height: 500 }, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
