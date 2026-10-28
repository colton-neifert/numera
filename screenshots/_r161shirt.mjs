// Run 161 SHIRT_OFF QA: Clothes page -> take tunic off -> walk up to villagers -> remark + startle -> put it back on.
import { chromium } from "playwright";
const OUT = "screenshots/run161";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.setDefaultTimeout(180000);
const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(3000);
const L = (f, a) => page.evaluate(f, a);
const R = {};
await L(() => window.__gameTest.set({ hasSword: true, hasShield: true, hasWaterSuit: true }));
const openPack = async () => { await page.getByRole("button", { name: "Backpack" }).first().click(); await page.waitForTimeout(2500); await page.getByRole("tab", { name: "Clothes" }).first().click().catch(async () => { await page.getByText("Clothes", { exact: true }).first().click(); }); await page.waitForTimeout(1200); };
const useTunic = async () => { await page.getByRole("button", { name: /Hero.s Tunic/ }).first().dispatchEvent("pointerdown"); await page.waitForTimeout(400); await page.getByRole("button", { name: "Use", exact: true }).dispatchEvent("pointerdown"); await page.waitForTimeout(1500); };
await openPack();
await useTunic();
R.offAfterUse = await L(() => window.__gameTest.store().shirtOff);
await page.screenshot({ path: `${OUT}/shirt-pack.png` });
await page.keyboard.press("Escape"); await page.waitForTimeout(1200);
// Walk-free check: warp beside each of a few villagers in turn and wait for remarks.
const ids = await L(() => Object.entries(window.__gameTest.live().npcPos).filter(([, p]) => Math.hypot(p.x, p.z + 108) < 50).map(([id]) => id).slice(0, 4));
R.villagers = ids;
const banners = [];
for (const id of ids.slice(0, 2)) {
  await L((id) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; l.warpTo = { x: p.x + 2.4, z: p.z + 0.6 }; }, id);
  for (let k = 0; k < 14; k++) {
    await page.waitForTimeout(500);
    const b = await page.evaluate(() => [...document.querySelectorAll("div")].map((d) => d.textContent || "").find((t) => /“.+”/.test(t) && t.length < 120) || "");
    if (b) { banners.push(b); break; }
  }
  if (banners.length === 1) {
    await L((id) => { const l = window.__gameTest.live(); const p = l.npcPos[id]; l.yaw = Math.atan2(l.x - p.x, l.z - p.z); }, id);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/shirt-react.png` });
  }
  await page.waitForTimeout(5200);
}
R.banners = banners;
R.reacts = await L(() => window.__gameTest.live().shirtReacts);
// Suit puts the tunic back on first.
await L(() => window.__gameTest.store().setWear("water"));
R.afterSuit = await L(() => ({ off: window.__gameTest.store().shirtOff, wear: window.__gameTest.store().wearSuit }));
await L(() => window.__gameTest.store().setWear(""));
await L(() => window.__gameTest.store().setShirtOff(true));
await openPack();
await useTunic();
R.backOn = !(await L(() => window.__gameTest.store().shirtOff));
await page.keyboard.press("Escape"); await page.waitForTimeout(800);
// Girl hero cannot strip.
await L(() => { window.__gameTest.set({ heroGender: "girl" }); window.__gameTest.store().setShirtOff(true); });
R.girlBlocked = !(await L(() => window.__gameTest.store().shirtOff));
await L(() => window.__gameTest.set({ heroGender: "boy" }));
R.saved = await L(() => JSON.stringify(localStorage).includes("shirtOff"));
R.errors = errs.slice(0, 4); R.nErr = errs.length;
console.log(JSON.stringify(R, null, 1));
await browser.close();
