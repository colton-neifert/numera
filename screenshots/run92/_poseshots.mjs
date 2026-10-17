import { boot } from "../run55/_lib.mjs";
// CharLab side and front views of poses, to see which way the hands go relative to the face.
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.getByRole("button", { name: /Spin 360/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
const unspin = () => L(() => { let p = window.__viewScene.getObjectByName("heroHead"); while (p) { if (p.type === "Group" && !p.name && p.rotation.y) p.rotation.y = 0; p = p.parent; } });
const anims = (process.env.ANIMS || "idle,talk,ride,block").split(",");
const views = (process.env.VIEWS || "front:0,side:1.5708,back:3.1416").split(",").map((s) => s.split(":"));
for (const a of anims) {
  for (const [n, yaw] of views) {
    await L(([a, y]) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerYaw = y; l.viewerDist = +(process.env.DIST || 3.4); l.viewerLookY = +(process.env.LOOKY || 1.1); l.viewerPitch = 0.05; }, [a, +yaw]);
    await page.waitForTimeout(2200);
    await unspin();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/run92/${tag}-${a}-${n}.png`, clip: { x: 262, y: 20, width: 500, height: 600 }, timeout: 120000 });
  }
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
