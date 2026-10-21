// node screenshots/run147/_run.mjs TAG — the hero RUNNING in game (ArrowUp held), camera beside him.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "run";
const { browser, page, errors, L } = await boot("high", { width: 800, height: 600 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(12000);
await page.mouse.click(400, 300).catch(() => {});
await L(() => {
  const keep = () => {
    const l = window.__gameTest.live();
    const fx = -Math.sin(l.yaw + 1.1), fz = -Math.cos(l.yaw + 1.1);
    l.shotCam = { x: l.x + fx * 4.2, y: l.y + 1.9, z: l.z + fz * 4.2, lx: l.x, ly: l.y + 1.1, lz: l.z };
    l.hint = ""; l.listen = "";
    if (window.__keepShot) requestAnimationFrame(keep);
  };
  window.__keepShot = true; keep();
});
await page.keyboard.down("ArrowUp");
for (const i of [1, 2]) {
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `screenshots/run147/hair-${tag}-run${i}.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 60)));
}
await page.keyboard.up("ArrowUp");
console.log("errors", JSON.stringify(errors.slice(0, 3)));
await browser.close();
