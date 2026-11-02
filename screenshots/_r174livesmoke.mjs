// Run 174: live smoke on the deployed site (no __scene in prod): boots, wears Skull Mask / Heavy Armor / Iron Boots,
// shoots the hero, then the Fire Temple torch at a known spot. OUT env dir.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run172/live"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 720 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "https://numera.hppth.com/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
const ver = await p.evaluate(() => fetch("/version.txt").then((r) => (r.ok ? r.text() : "n/a")).catch(() => "n/a"));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 120000 });
await p.waitForTimeout(3000);
const L = (f, a) => p.evaluate(f, a);
const yaw0 = await L(() => window.__gameTest.live().yaw);
for (const id of ["skull", "heavy", "iron"]) {
  await L((id) => window.__gameTest.set({ heroOutfit: id, wearSuit: "" }), id);
  await p.waitForTimeout(6000);
  await L((yaw0) => { const l = window.__gameTest.live(); l.yaw = yaw0; const fx = -Math.sin(yaw0), fz = -Math.cos(yaw0); window.__controlsTest.setShot({ x: l.x + fx * 4, y: l.y + 1.7, z: l.z + fz * 4, lx: l.x, ly: l.y + 1.2, lz: l.z }); }, yaw0);
  await p.waitForTimeout(5000);
  await p.screenshot({ path: `${OUT}/live-${id}.png` });
  await L(() => window.__controlsTest.setShot(null));
}
await L(() => { const g = window.__gameTest; g.set({ heroOutfit: "", quests: { leftTown: 1, wayMet: 2, heard_crater: 1 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 90000 });
await p.waitForTimeout(6000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: -42.4, z: 19 }; }); await p.waitForTimeout(1500); }
await L(() => window.__controlsTest.setShot({ x: -44.8, y: 4.0, z: 17.0, lx: -46.44, ly: 3.7, lz: 16 }));
await p.waitForTimeout(5000);
await p.screenshot({ path: `${OUT}/live-fire-torch.png` });
console.log("version", String(ver).trim(), "world", await L(() => window.__gameTest.get().world), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
