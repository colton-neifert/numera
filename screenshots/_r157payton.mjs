// Run 157: spoiler-free pictures for Payton (home wood bananas + flowers, cook fire, backpack food page).
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } }); // iPad Air landscape
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157/payton";
const at = (x, z) => L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; }, [x, z]);
const camAbs = (x, dy, z, lx, ly, lz) => L(([x, dy, z, lx, ly, lz]) => { const l = window.__gameTest.live(); l.shotCam = { x, y: l.y + dy, z, lx, ly: l.y + ly, lz }; }, [x, dy, z, lx, ly, lz]);
const press = async () => { await page.keyboard.down("f"); await page.waitForTimeout(120); await page.keyboard.up("f"); await page.waitForTimeout(400); };
const FX = -27.8, FZ = -156.5;
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: -25.8, z: -151 }; }); await page.waitForTimeout(1500); }
await L(() => window.__gameTest.set({ hp: 999, fish: 2, apples: 2, mushrooms: 1, pantry: {} }));
// 1. Banana plant: the hero beside it, picking.
await at(FX - 6.5 + 1.3, FZ + 11.5 - 0.9);
await page.waitForTimeout(600);
await camAbs(FX - 1.6, 2.2, FZ + 7.2, FX - 5.8, 1.5, FZ + 11.0);
await page.waitForTimeout(2200);
await page.screenshot({ path: `${D}/1-banana-plant.png` });
await press();
// 2. Sweet flowers.
await at(FX + 2.5 + 1.1, FZ + 11.5 - 0.6);
await page.waitForTimeout(600);
await camAbs(FX + 4.8, 1.9, FZ + 6.0, FX + 2.8, 0.5, FZ + 11.2);
await page.waitForTimeout(2200);
await page.screenshot({ path: `${D}/2-sweet-flowers.png` });
await press();
// 3. Cook fire panel.
await at(FX + 11.5 - 1.5, FZ - 0.5 + 0.4);
await page.waitForTimeout(800);
await press();
await camAbs(FX + 6.8, 2.4, FZ + 2.5, FX + 11.0, 0.6, FZ - 0.4);
await page.waitForTimeout(2200);
await page.screenshot({ path: `${D}/3-cook-fire.png` });
for (const n of ["Cook Fish", "Cook Apple", "Cook Heart Mushroom", "Cook Banana", "Cook Sweet Flower"]) {
  await page.getByRole("button", { name: n }).first().click().catch(() => {});
  await page.waitForTimeout(250);
}
await page.getByRole("button", { name: "Done" }).first().click();
await L(() => { window.__gameTest.live().shotCam = null; });
await page.waitForTimeout(600);
// 4. Backpack food page.
await page.getByRole("button", { name: "Backpack" }).first().click();
await page.waitForTimeout(2200);
await page.getByRole("button", { name: "Mushroom Skewer", exact: true }).first().dispatchEvent("pointerdown").catch(() => {});
await page.waitForTimeout(1000);
await page.getByRole("button", { name: "Skip", exact: true }).first().click({ timeout: 1500 }).catch(() => {});
await page.waitForTimeout(500);
await page.screenshot({ path: `${D}/4-backpack-food.png` });
console.log(JSON.stringify(await L(() => window.__gameTest.store().pantry)));
await browser.close();
