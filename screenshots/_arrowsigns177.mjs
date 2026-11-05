// Run 177 FIELD_HUB: close + wide look at every arrow signpost from the field side.
import { chromium } from "playwright";
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8140/";
const OUT = process.env.OUT || "/workspace/numera/screenshots/run177/arrowsigns";
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(BASE + "?gfx=high", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 120000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 240000 });
await page.waitForTimeout(2000);
const ids = await page.evaluate(() => window.__three.scene.getObjectByName("hub-signs").children.map((c) => c.name.replace("hub-sign-", "")));
console.log("signs", ids.join(","));
const res = {};
for (const id of ids) {
  if (only && !only.includes(id)) continue;
  for (const mode of ["close", "wide"]) {
    const r = await page.evaluate(([id, mode]) => {
      const s = window.__three.scene.getObjectByName("hub-sign-" + id); const p = s.position; const th = s.rotation.y;
      const fx = Math.sin(th), fz = Math.cos(th); // lettered face normal
      const tx = Math.cos(th), tz = -Math.sin(th); // local +X
      const d = mode === "close" ? 3.2 : 9;
      const cam = { x: p.x + fx * d, z: p.z + fz * d };
      const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: p.x + fx * (d + 3), z: p.z + fz * (d + 3) };
      l.shotCam = { x: cam.x, y: p.y + (mode === "close" ? 1.5 : 2.6), z: cam.z, lx: p.x, ly: p.y + (mode === "close" ? 1.0 : 1.4), lz: p.z };
      return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), yaw: +th.toFixed(2), face: [+fx.toFixed(2), +fz.toFixed(2)], plusX: [+tx.toFixed(2), +tz.toFixed(2)] };
    }, [id, mode]);
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${OUT}/${id}-${mode}.png` });
    res[id] = r;
  }
  console.log(id, JSON.stringify(res[id]));
}
await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = null; });
await browser.close();
