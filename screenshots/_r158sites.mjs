// Run 158 PLACEHOLDER_NPCS: stills of the far-travel sites (village, animals, fang, beast, wagon). node screenshots/_r158sites.mjs outDir [port]
import { chromium } from "playwright";
import fs from "node:fs";
const out = process.argv[2], port = process.argv[3] ?? "8080";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
const shots = [["village", 0, 1, 13, 5, 1], ["animals", 0, 0, -6, 2.6, 0.5], ["fang", 0, 1, 11, 5, 0.6], ["beast", 6, 2, 16, 7, 3], ["wagon", 0, 0, 6, 2.6, 1]];
for (const [kind, ox, oz, R, H, LU] of shots) {
  await page.evaluate(async ([kind, ox, oz, R, H, LU]) => {
    const g = await import("/src/game/world3d/greatRegions.tsx");
    const l = window.__gameTest.live();
    let s = g.SITES.find((q) => q.kind === kind);
    if (kind === "wagon") { const ids = ["village", "magic", "desert", "merchant"]; const i = Math.abs(Math.floor(l.day * 4)) % 4; const q = g.SITES.find((t) => t.kind === ids[i]); s = { x: q.x + 7, z: q.z + 2 }; }
    const tx = s.x + ox, tz = s.z + oz;
    l.warpTo = { x: tx + 3, z: tz + R + 4 };
    await new Promise((r) => setTimeout(r, 4000));
    const f = await import("/src/game/world3d/field.ts");
    const y = f.heightAt(tx, tz);
    window.__shot = { x: tx + R * 0.5, y: y + H, z: tz + R, lx: tx, ly: y + LU, lz: tz };
    clearInterval(window.__shotI); window.__shotI = setInterval(() => { l.shotCam = window.__shot; l.x = tx + 3; l.z = tz + R + 4; }, 16);
  }, [kind, ox, oz, R, H, LU]);
  await page.waitForTimeout(12000);
  await page.screenshot({ path: `${out}/${kind}.png` });
}
await browser.close();
