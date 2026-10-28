// Run 158 b15: mill close-ups. OUT=dir node screenshots/_r158mill.mjs
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run158/bld15-after"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(3000);
const h = await p.evaluate(async () => { const m = await import("/src/game/world3d/house.tsx"); return m.HOUSES.find((q) => q.id === "mill"); });
await p.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; }, [h.x - 3, h.z + 9]);
await p.waitForTimeout(6000);
const y = await p.evaluate(() => window.__gameTest.live().y);
const views = { front: [-5, 3, 11], east: [11, 3.5, 4], high: [9, 9, 10] };
for (const [k, [dx, dy, dz]] of Object.entries(views)) {
  await p.evaluate(([x, y, z, lx, ly, lz]) => window.__controlsTest.setShot({ x, y, z, lx, ly, lz }), [h.x + dx, y + dy, h.z + dz, h.x + 0.6, y + 2.4, h.z]);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/mill-${k}.png` });
}
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
