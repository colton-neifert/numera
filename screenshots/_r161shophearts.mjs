// Run 161 SHOP_HEARTS QA: stall panel shows heart icons (not numbers) for heals. Opens the real panel through
// castleYard's own bazaarPick (same module instance as the game) on the food and potion stalls.
import { chromium } from "playwright";
const OUT = "screenshots/run161";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 1180, height: 820 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(3000);
const R = [];
for (const [shop, idx] of [["potion", [0, 1]], ["food", [0, 2]], ["shields", [2]]]) {
  for (const i of idx) {
    await p.evaluate(async ([shop, i]) => {
      const m = await import("/src/game/world3d/castleYard.tsx");
      const l = window.__gameTest.live();
      l.bazaar = { shop, shopName: "", index: -1, ask: false, yes: true, note: "", name: "", blurb: "", price: 0 };
      m.bazaarPick(i);
    }, [shop, i]);
    await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ name: window.__gameTest.live().bazaar?.name, blurb: window.__gameTest.live().bazaar?.blurb, hp: window.__gameTest.live().bazaar?.hp, icons: [...document.querySelectorAll('[aria-label^="plus "]')].map((e) => e.getAttribute("aria-label")), all: [...document.querySelectorAll("p")].some((e) => /All/.test(e.textContent || "") && e.querySelector("svg")) }));
    R.push({ shop, i, ...r });
    await p.screenshot({ path: `${OUT}/shop-hearts-${shop}-${i}.png` });
  }
}
console.log(JSON.stringify({ R, errs: errs.slice(0, 3) }, null, 1));
await b.close();
