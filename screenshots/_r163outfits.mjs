// Run 163 OUTFITS_V2: front + back of each of the ten outfits on the real hero (gear on the rig). OUT env, IDS env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run163/outfits"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const ids = (process.env.IDS || "iron,fire,jungle,skull,heavy,cliff,snow,royal,sky,desert").split(",");
for (const id of ids) {
  for (const side of ["front", "back"]) {
    await L(([id, side]) => {
      const g = window.__gameTest; g.set({ heroOutfit: id, wearSuit: "" }); const l = g.live();
      const k = side === "front" ? 1 : -1;
      const fx = -Math.sin(l.yaw) * k, fz = -Math.cos(l.yaw) * k;
      l.shotCam = { x: l.x + fx * 4.0 + (side === "front" ? 0.7 : -0.7) * Math.cos(l.yaw), y: l.y + 1.45, z: l.z + fz * 4.0, lx: l.x, ly: l.y + 1.0, lz: l.z };
    }, [id, side]);
    await p.waitForTimeout(+(process.env.WAIT || 1300));
    await p.screenshot({ path: `${OUT}/${id}-${side}.png`, clip: { x: 310, y: 20, width: 340, height: 560 } });
  }
}
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
