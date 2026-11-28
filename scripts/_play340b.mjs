import { boot } from "./_qa340.mjs";
const { browser, page } = await boot("low");
const x = -768.37, z = 798.07;
await page.evaluate(({ x, z }) => {
  window.__gameTest.store().grantGlider(); window.__gameTest.set({ hp: 44 });
  const L = window.__gameTest.live(); L.cine = null; L.house = null; L.realm = "surface";
  window.__hold = setInterval(() => { const L = window.__gameTest.live(); L.x = x; L.z = z; L.y = window.__controlsTest.getHeight(x, z) + 0.2; L.cine = null; }, 30);
}, { x, z });
for (let i = 0; i < 8; i++) { await page.waitForTimeout(1000); console.log(await page.evaluate(() => { const L = window.__gameTest.live(); return JSON.stringify({ hp: window.__gameTest.get().hp, y: L.y, hint: L.hint, lavaSink: L.lavaSink }); })); }
await browser.close();
