// Run 158 b36: the ten outfits on the real hero + the backpack equip list. OUT env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/b36"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 60000 });
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const ids = ["iron", "fire", "jungle", "skull", "heavy", "cliff", "snow", "royal", "sky", "desert"];
for (const id of process.env.PACK ? [] : ids) {
  await L((id) => { const g = window.__gameTest; g.set({ heroOutfit: id }); const l = g.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); l.shotCam = { x: l.x + fx * 3.4, y: l.y + 1.3, z: l.z + fz * 3.4, lx: l.x, ly: l.y + 0.85, lz: l.z }; }, id);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/o-${id}.png`, clip: { x: 330, y: 40, width: 300, height: 540 } });
}
await L(() => { window.__gameTest.live().shotCam = null; window.__gameTest.set({ heroOutfit: "snow" }); });
await p.waitForTimeout(800);
await L(() => { window.__gameTest.live().openPack = true; }); await p.waitForTimeout(1500);
await p.getByText("Skip").first().click({ timeout: 3000 }).catch(() => {});
await p.getByRole("button", { name: "Clothes" }).first().click({ timeout: 5000 }).catch(() => console.log("no clothes tab"));
await p.waitForTimeout(600);
await p.locator("svg").filter({ has: p.locator("polygon[fill='#e8eef6']") }).first().click({ timeout: 5000 }).catch(() => console.log("no snow entry click"));
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/pack.png` });
console.log("OUTFIT", await L(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /save|numera/i.test(k)) || "null") || "null")?.heroOutfit ?? "?"));
await b.close();
