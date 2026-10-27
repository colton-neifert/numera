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
const _spots = [[38.8,6.6],[48.4,134.4],[-48.6,-75.8],[-72.6,129.8],[136.8,73]];
const press = async () => { await page.keyboard.down("f"); await page.waitForTimeout(120); await page.keyboard.up("f"); await page.waitForTimeout(400); };
await L(() => window.__gameTest.set({ hp: 8, fish: 2, apples: 2, mushrooms: 1, pantry: { heartfruit: 1, banana: 2, flower: 1, flowerTea: 1, skewer: 1 } }));
await page.getByRole("button", { name: "Backpack" }).first().click();
await page.waitForTimeout(2200);
await page.getByRole("button", { name: /Food/ }).first().click().catch(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: `${D}/backpack-food.png` });
await page.getByRole("button", { name: "Heartfruit", exact: true }).first().dispatchEvent("pointerdown").catch((e) => console.log("nobtn", e.message));
await page.waitForTimeout(600);
await page.screenshot({ path: `${D}/backpack-sel.png` });
await page.getByRole("button", { name: "Use", exact: true }).first().dispatchEvent("pointerdown").catch(() => {});
await page.getByRole("button", { name: "Use", exact: true }).first().click({ timeout: 800 }).catch(() => {});
await page.waitForTimeout(350);
await page.screenshot({ path: `${D}/popup.png` });
await browser.close();
