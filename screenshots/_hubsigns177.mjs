// Run 177 FIELD_HUB b2: look at each hub exit sign from the field. -> screenshots/run177/fieldhub2/sign-<id>.png
import { chromium } from "playwright";
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const ids = { north: Math.PI / 2, east: 0.05, south: -1.35, west: Math.PI * 0.92, ne: 0.95, nw: 2.3, se: -0.7 };
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "?gfx=high", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 180000 });
await page.waitForTimeout(2000);
for (const [id, a] of Object.entries(ids)) {
  const r = await page.evaluate(([id, a]) => {
    const g = window.__three.scene.getObjectByName("hub-signs"); if (!g) return null;
    const ids = ["north", "east", "south", "west", "ne", "nw", "se"]; const s = g.children[ids.indexOf(id)]; const p = s.position;
    const cx = 0, cz = -8; const dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz);
    const cam = { x: p.x + dx / d * 9 + dz / d * 3, z: p.z + dz / d * 9 - dx / d * 3 };
    const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: cam.x + dx / d * 6, z: cam.z + dz / d * 6 };
    l.shotCam = { x: cam.x, y: p.y + 3.2, z: cam.z, lx: p.x - dx / d * 6, ly: p.y + 1.6, lz: p.z - dz / d * 6 };
    return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) };
  }, [id, a]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `screenshots/run177/fieldhub2/sign-${id}.png` });
  console.log(id, JSON.stringify(r));
}
await browser.close();
