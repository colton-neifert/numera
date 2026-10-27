// Run 157 HEARTFRUIT + heart icons: check each of the 5 bushes (private placement shots), pick one, show the
// backpack food page with heart-icon values, and the eat popup.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157/fruit";
const spots = [[38.8,6.6],[48.4,134.4],[-48.6,-75.8],[-85.2,136.2],[143.6,79]];
const press = async () => { await page.keyboard.down("f"); await page.waitForTimeout(120); await page.keyboard.up("f"); await page.waitForTimeout(400); };
for (let i = 0; i < 5; i++) {
  const s = spots[i];
  if (!s) continue;
  const [x, z] = s;
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x + 2.5, z + 2.5]); await page.waitForTimeout(1800); }
  await page.waitForTimeout(1500);
  const st = await L(() => { const l = window.__gameTest.live(); return [l.x.toFixed(1), l.z.toFixed(1), l.y.toFixed(1), l.realm]; });
  await L(([x, z]) => { const l = window.__gameTest.live(); l.shotCam = { x: x + 2.2, y: l.y + 1.6, z: z + 2.2, lx: x, ly: l.y + 0.6, lz: z }; }, [x, z]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${D}/spot-${i}.png` });
  // wide view for hidden-ness
  await L(([x, z]) => { const l = window.__gameTest.live(); l.shotCam = { x: x + 9, y: l.y + 4, z: z + 9, lx: x, ly: l.y, lz: z }; }, [x, z]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${D}/wide-${i}.png` });
  await L(() => { window.__gameTest.live().shotCam = null; });
  console.log(i, JSON.stringify(st));
}
// Close-up for Payton + pick it.
{
  const [x, z] = spots[0];
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x + 1.2, z + 0.6]); await page.waitForTimeout(1800); }
  await page.waitForTimeout(1000);
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x + 1.0; l.z = z + 0.4; }, [x, z]);
  await page.waitForTimeout(500);
  await L(([x, z]) => { const l = window.__gameTest.live(); l.shotCam = { x: x + 0.9, y: l.y + 1.3, z: z + 1.1, lx: x, ly: l.y + 0.85, lz: z }; }, [x, z]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${D}/closeup.png` });
  await L(() => { window.__gameTest.live().shotCam = null; });
  await page.waitForTimeout(300);
  console.log("near", await L(() => window.__gameTest.live().nearPick));
  await press();
  console.log("pantry", JSON.stringify(await L(() => window.__gameTest.store().pantry)));
}
await L(() => window.__gameTest.set({ hp: 8, fish: 2, apples: 2, mushrooms: 1, pantry: { heartfruit: 1, banana: 2, flower: 1, flowerTea: 1, skewer: 1 } }));
await page.getByRole("button", { name: "Backpack" }).first().click();
await page.waitForTimeout(2200);
await page.getByRole("button", { name: /Food/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: `${D}/backpack-food.png` });
await page.getByRole("button", { name: "Heartfruit", exact: true }).first().dispatchEvent("pointerdown").catch((e) => console.log("nobtn", e.message));
await page.waitForTimeout(600);
await page.screenshot({ path: `${D}/backpack-sel.png` });
for (const n of ["Eat", "Use", "Eat it"]) await page.getByRole("button", { name: n, exact: true }).first().click({ timeout: 800 }).catch(() => {});
await page.waitForTimeout(450);
await page.screenshot({ path: `${D}/popup.png` });
await browser.close();
