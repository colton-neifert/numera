import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `screenshots/run156/pack-${n}.png` });
await L(() => window.__gameTest.set({ hasSword: true, hasShield: true, hasBombs: true, bombs: 5, apples: 3, fish: 2, cooked: 1, mushrooms: 2, hasWaterSuit: true, hp: 20 }));
await page.waitForTimeout(500);
await page.getByRole("button", { name: "Backpack" }).first().click();
await page.waitForTimeout(2500);
await shot("gear");
// Swipe the box to the next page (clothes), then again (food).
const box = page.getByLabel("Backpack pages. Swipe to turn the box.");
const bb = await box.boundingBox();
const swipe = async () => { await page.mouse.move(bb.x + bb.width * 0.8, bb.y + bb.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + bb.width * 0.2, bb.y + bb.height / 2, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(900); };
await swipe();
await page.mouse.move(bb.x + bb.width * 0.8, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(150); await page.mouse.move(bb.x + bb.width * 0.4, bb.y + bb.height / 2); await page.waitForTimeout(80);
await shot("turning");
await page.mouse.move(bb.x + bb.width * 0.2, bb.y + bb.height / 2); await page.mouse.up(); await page.waitForTimeout(900);
await shot("food");
// Spin the hero.
const hero = page.getByLabel("Your hero. Swipe to spin him around.");
const hb = await hero.boundingBox();
await page.mouse.move(hb.x + hb.width * 0.3, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width * 0.9, hb.y + hb.height / 2, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(300);
await shot("spin");
// Eat an apple.
await page.getByRole("button", { name: "Apple" }).first().dispatchEvent("pointerdown");
await page.waitForTimeout(300);
await page.getByRole("button", { name: "Use", exact: true }).dispatchEvent("pointerdown");
await page.waitForTimeout(450);
await shot("eat");
console.log("hp", await L(() => window.__gameTest.store().hp), "apples", await L(() => window.__gameTest.store().apples));
await browser.close();
