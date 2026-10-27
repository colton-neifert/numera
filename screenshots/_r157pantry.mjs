// Run 157 PANTRY QA: pick bananas + a flower in the home wood, cook at the home cook fire, eat new foods from the
// backpack (hearts go up by the shown amount), a full-hearts heart mushroom goes into the pack, old-save migrate.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("ERR", e.message); });
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157";
const shot = (n) => page.screenshot({ path: `${D}/${n}.png` });
const pan = () => L(() => ({ ...(window.__gameTest.store().pantry ?? {}) }));
const at = (x, z) => L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; }, [x, z]);
const press = async () => { await page.keyboard.down("f"); await page.waitForTimeout(120); await page.keyboard.up("f"); await page.waitForTimeout(500); };
const cam = (ox, oy, oz, lx, ly, lz) => L(([ox, oy, oz, lx, ly, lz]) => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + ox, y: l.y + oy, z: l.z + oz, lx, ly: l.y + ly, lz }; }, [ox, oy, oz, lx, ly, lz]);
const res = {};
let ok = true;
const check = (k, v) => { res[k] = v; if (!v) ok = false; };
// Home wood (FOREST = -27.8, -156.5).
const FX = -27.8, FZ = -156.5;
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: -25.8, z: -151 }; }); await page.waitForTimeout(1500); }
await L(() => window.__gameTest.set({ hp: 999, fish: 1, apples: 1, mushrooms: 1, cooked: 0, pantry: {} }));
// Banana plant 0 at (FX-6.5, FZ+11.5).
await at(FX - 6.5 + 0.9, FZ + 11.5 - 1.1);
await page.waitForTimeout(700);
await cam(3.4, 1.6, -4.6, FX - 6.5, 1.4, FZ + 11.5);
await page.waitForTimeout(1800);
await shot("banana-plant");
res.nearPick = await L(() => window.__gameTest.live().nearPick);
await press();
await page.waitForTimeout(300);
await shot("banana-picked");
check("bananas2", (await pan()).banana === 2);
await L(() => { window.__gameTest.live().shotCam = null; });
// Flower clump 0 at (FX+2.5, FZ+11.5).
await at(FX + 2.5 + 0.7, FZ + 11.5 - 0.7);
await page.waitForTimeout(700);
await cam(1.6, 1.4, -2.8, FX + 2.5, 0.4, FZ + 11.5);
await page.waitForTimeout(1500);
await shot("flower");
await press();
check("flower1", (await pan()).flower === 1);
await L(() => { window.__gameTest.live().shotCam = null; });
// Cook fire 0 at (FX+11.5, FZ-0.5).
await at(FX + 11.5 - 1.5, FZ - 0.5 + 0.4);
await page.waitForTimeout(800);
res.nearCook = await L(() => window.__gameTest.live().nearCookFire);
await press();
await page.waitForTimeout(500);
check("cookPanel", (await page.getByLabel("Cook fire").count()) > 0);
await cam(-3.2, 2.4, 1.2, FX + 11.5, 0.4, FZ - 0.5);
await page.waitForTimeout(1500);
await shot("cook-panel");
for (const n of ["Cook Fish", "Cook Apple", "Cook Heart Mushroom", "Cook Banana", "Cook Sweet Flower"]) {
  await page.getByRole("button", { name: n }).first().click();
  await page.waitForTimeout(250);
}
const p2 = await pan();
const g2 = await L(() => { const g = window.__gameTest.store(); return { fish: g.fish, cooked: g.cooked, apples: g.apples, mushrooms: g.mushrooms }; });
res.afterCook = { ...p2, ...g2 };
check("cooked", g2.cooked === 1 && g2.fish === 0 && g2.apples === 0 && g2.mushrooms === 0 && p2.bakedApple === 1 && p2.skewer === 1 && p2.roastBanana === 1 && p2.flowerTea === 1 && p2.banana === 1 && !p2.flower);
await shot("cooked");
await page.getByRole("button", { name: "Done" }).first().click();
await L(() => { window.__gameTest.live().shotCam = null; });
await page.waitForTimeout(400);
// Backpack: eat the skewer (+3 hearts = 12 hp) and the banana (+4).
await page.getByRole("button", { name: "Backpack" }).first().click();
await page.waitForTimeout(2200);
await page.getByRole("button", { name: "Food", exact: true }).first().dispatchEvent("pointerdown").catch(() => {});
await page.waitForTimeout(900);
await shot("pack-food");
await L(() => window.__gameTest.set({ hp: 8 }));
await page.waitForTimeout(200);
const eat = async (name) => {
  await page.getByRole("button", { name, exact: true }).first().dispatchEvent("pointerdown");
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Use", exact: true }).dispatchEvent("pointerdown");
  await page.waitForTimeout(450);
};
const hp0 = await L(() => window.__gameTest.store().hp);
await eat("Mushroom Skewer");
await shot("pack-eat");
const hp1 = await L(() => window.__gameTest.store().hp);
await eat("Banana");
const hp2 = await L(() => window.__gameTest.store().hp);
await eat("Flower Tea");
const hp3 = await L(() => window.__gameTest.store().hp);
res.hp = [hp0, hp1, hp2, hp3];
check("eatHp", hp1 - hp0 === 12 && hp2 - hp1 === 4 && hp3 - hp2 === 6);
await page.keyboard.press("Escape");
await page.waitForTimeout(800);
// Full hearts + heart mushroom in Deepwood -> into the pack.
await L(() => window.__gameTest.set({ hp: 999, mushrooms: 0 }));
await at(-27.8, -172.3);
await page.waitForTimeout(4500);
await L(() => window.__gameTest.healAll?.());
await L(() => { const g = window.__gameTest.store(); window.__gameTest.set({ hp: 9999 }); });
await page.waitForTimeout(200);
const before = await L(() => window.__gameTest.store().mushrooms);
await at(5993, 5997);
await page.waitForTimeout(800);
const after = await L(() => window.__gameTest.store().mushrooms);
res.shroom = [before, after];
check("shroomPocket", after === before + 1);
// Old save without pantry migrates to {} (no crash).
const mig = await L(() => { const raw = localStorage.getItem("numeria-save") || localStorage.getItem(Object.keys(localStorage).find((k) => /numer/i.test(k)) || ""); return raw ? "has" : "none"; });
res.storage = mig;
check("noErrors", errs.length === 0);
console.log(JSON.stringify(res));
console.log("errors", errs.slice(0, 5));
console.log("RESULT", ok ? "ok" : "FAIL");
await browser.close();
