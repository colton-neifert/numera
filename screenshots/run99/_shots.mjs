import { boot } from "../run55/_lib.mjs";
// In game at Oakstead daylight: front, close front (chest), close hips, back (shield), 3/4, and a walking side frame.
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.hasShield = true; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const shots0 = [["front", 0, 2.2, 1.0], ["close-chest", 0, 1.1, 1.3], ["close-hips", 0.25, 1.1, 0.8], ["back", Math.PI, 2.0, 1.1], ["q34", Math.PI * 0.25, 2.2, 1.0], ["backq34", Math.PI * 0.75, 2.0, 1.1]];
const shots = shots0.filter((s) => !only || only.includes(s[0]));
for (const [n, a, d, ly] of shots) {
  await L(([a, d, ly]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * d, y: l.y + ly + 0.15, z: l.z - Math.cos(ang) * d, lx: l.x, ly: l.y + ly, lz: l.z }; }, [a, d, ly]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `screenshots/run99/${tag}-${n}.png`, clip: { x: 212, y: 84, width: 600, height: 600 }, timeout: 120000 });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
