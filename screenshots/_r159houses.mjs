// Run 159: house/roof shots. OUT=dir node _r159houses.mjs  (gameplay cam + 3/4 view per house)
import { chromium } from "playwright";
const OUT = process.env.OUT || "screenshots/run159/roofs-before";
const IDS = (process.env.IDS || "home,cabin,oak0,oak1,shop,inn,eatery,ash").split(",");
import fs from "fs"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://127.0.0.1:8080/" + (process.env.Q || ""), { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(3000);
const hs = await p.evaluate(async () => { const m = await import("/src/game/world3d/house.tsx"); return m.HOUSES.map((h) => ({ ...h, ...m.houseSize(h), gy: 0 })); });
for (const id of IDS) {
  const h = hs.find((q) => q.id === id); if (!h) { console.log("no", id); continue; }
  await p.evaluate(([x, z]) => { window.__controlsTest.setShot(null); const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = 0; l.camYaw = 0; }, [h.x + 1.5, h.z + h.d / 2 + 7]);
  await p.waitForTimeout(5000);
  if (!process.env.NOGAME) await p.screenshot({ path: `${OUT}/${id}-game.png` });
  const y = await p.evaluate(() => window.__gameTest.live().y);
  await p.evaluate(([x, z, y, w, d]) => { window.__controlsTest.setShot({ x: x + w * 1.1, y: y + (+process.env.UP || 9), z: z + d * 1.5, lx: x, ly: y + 3, lz: z }); }, [h.x, h.z, y, h.w, h.d]);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/${id}-34.png` });
  console.log("shot", id, h.kind, h.x.toFixed(1), h.z.toFixed(1));
}
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
