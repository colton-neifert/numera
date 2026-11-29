// Run 338: map-screen travel. Wake 4 stones, open the pack, select the map, tap the Ember pin.
import { chromium } from "playwright";
const out = "screenshots/run352b";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto(`http://127.0.0.1:8080/?quality=low&enemies=0&r=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90000 });
for (let i = 0; i < 80; i++) { if (await page.evaluate(() => Boolean(window.__gameTest))) break; await page.waitForTimeout(500); }
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest?.getHeight, null, { timeout: 300000 });
await page.evaluate(() => { const S = window.__gameTest.store(); S.setQuest("onyxFieldSwoop", 1); for (const id of ["oakstead", "ember", "frost", "ringhold", "windcliff"]) S.setQuest("way:" + id, 1); window.__gameTest.live().cine = null; });
await page.waitForTimeout(3000);
await page.evaluate(() => { window.__gameTest.live().openPack = true; });
await page.waitForTimeout(3000);
await page.getByRole("button", { name: /Weapons/i }).first().click({ force: true }).catch((e) => console.log("tab fail", String(e).slice(0, 80)));
await page.waitForTimeout(1500);
const labels = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.getAttribute("aria-label") || b.getAttribute("title") || b.textContent || "").trim().slice(0, 30)).filter(Boolean));
console.log("labels", JSON.stringify(labels));
const mapBtn = page.locator('button[aria-label*="Meadow" i], button[title*="Meadow" i], button[aria-label*="map" i]').first();
console.log("map btn", await mapBtn.count());
await mapBtn.click({ force: true, timeout: 15000 }).catch((e) => console.log("click fail", String(e).slice(0, 80)));
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/map-travel.jpg`, type: "jpeg", quality: 85 });
const pins = await page.locator('button[title^="Travel to"]').count();
console.log("pins", pins);
const hero0 = await page.evaluate(() => { const L = window.__gameTest.live(); return [L.x, L.z]; });
await page.locator('button[title="Travel to Ember Peak"]').first().dispatchEvent("pointerdown").catch((e) => console.log("pin fail", String(e).slice(0, 100)));
await page.waitForTimeout(4000);
const hero1 = await page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), z: +L.z.toFixed(1), warp: L.warpTo, hint: L.hint, pack: L.openPack }; });
console.log("hero before", hero0, "after", JSON.stringify(hero1));
await page.screenshot({ path: `${out}/map-after.jpg`, type: "jpeg", quality: 85 });
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
