// Run 158: bomb the south-east cracked doorway, film it, walk in for the prize, reload and check the save flag.
import { chromium } from "playwright";
const port = process.argv[2] ?? "8080";
const D = "/workspace/numera/screenshots/run158/nook";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
page.setDefaultTimeout(180000);
const boot = async () => {
  await page.waitForFunction(() => Boolean(window.__gameTest));
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
  await page.waitForTimeout(4000);
};
const warp = async (x, z) => {
  for (let k = 0; k < 6; k++) {
    await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]);
    await page.waitForTimeout(2000);
    if (await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); return Math.hypot(l.x - x, l.z - z) < 3; }, [x, z])) return true;
  }
  return false;
};
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await boot();
const E = { x: 41.6, z: 29.8 }, I = { x: 34.7, z: 39.5 };
await warp(I.x, I.z);
const cam = { x: 30, y: 2.5, z: 47, lx: E.x, ly: 2.5, lz: E.z };
await page.evaluate((c) => { const l = window.__gameTest.live(); const g = l.y; c.y += g; c.ly += g; window.__cam158 = c; setInterval(() => { l.shotCam = window.__cam158; }, 16); }, cam);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${D}/1-closed.png` });
const c0 = await page.evaluate(() => window.__gameTest.get().coins);
await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); const y = l.y + 0.3; l.bombs.push({ x: x - 0.8 * 0.58, y, z: z + 0.8 * 0.81, vx: 0, vy: 0, vz: 0, fuse: 0.4, boom: false, spin: 0, bounce: 0 }); }, [E.x, E.z]);
await page.waitForTimeout(700);
await page.screenshot({ path: `${D}/2-blast.png` });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${D}/3-open.png` });
await page.evaluate((c) => { const g = window.__gameTest.live().y; c.y += g; c.ly += g; window.__cam158 = c; }, { x: 39.0, y: 5.0, z: 33.2, lx: 44.0, ly: 0.8, lz: 26.5 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${D}/3b-chest.png` });
const flag = await page.evaluate(() => (window.__gameTest.get().openedChests ?? []).filter((s) => s.startsWith("meadow:cw")));
console.log("flags after blast", JSON.stringify(flag), "listen", await page.evaluate(() => window.__gameTest.live().listen));
// Walk in: step along the doorway axis a little at a time (warp straight into the nook).
const ax = await page.evaluate(() => 0);
for (const t of [0.5, 1.2, 1.9, 2.6, 3.2]) {
  await page.evaluate(([x, z, ex, ez, t]) => { const l = window.__gameTest.live(); const dx = ex - x, dz = ez - z, L = Math.hypot(dx, dz); l.warpTo = { x: ex + (dx / L) * t, z: ez + (dz / L) * t }; }, [I.x, I.z, E.x, E.z, t]);
  await page.waitForTimeout(900);
}
await page.waitForTimeout(1500);
const st = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, coins: window.__gameTest.get().coins }; });
console.log("coins", c0, "->", st.coins, "pos", st.x.toFixed(1), st.z.toFixed(1));
await page.evaluate((c) => { const g = window.__gameTest.live().y; c.y += g; c.ly += g; window.__cam158 = c; }, { x: 39.5, y: 2.2, z: 32.6, lx: 44.0, ly: 0.6, lz: 26.5 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${D}/4-inside.png` });
await page.waitForTimeout(3000);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.waitForTimeout(3000);
const persisted = await page.evaluate(() => { try { return JSON.stringify(Object.keys(localStorage).map((k) => [k, (localStorage.getItem(k) || "").includes("meadow:cw-southeast")])); } catch (e) { return String(e); } });
console.log("persisted", persisted);
await browser.close();
