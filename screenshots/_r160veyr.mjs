// Run 160: villain review renders. node screenshots/_r160veyr.mjs <outPrefix> <views> [module] [w] [h]
import { chromium } from "playwright";
const [out = "screenshots/run160/new", views = "front,threeq,side,back,face,cast", mod = "/src/game/world3d/veyrModel.tsx", w = "700", h = "800"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on("pageerror", (e) => console.log("ERR", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:8080/__reel`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
for (const v of views.split(",")) {
  await page.evaluate(async ([v, mod]) => {
    document.body.innerHTML = "";
    const el = document.createElement("div");
    el.id = "veyr";
    el.style.cssText = "position:fixed;inset:0;z-index:99999;background:#000";
    document.body.appendChild(el);
    const m = await import(mod);
    await m.mountVeyrSheet(el, v);
  }, [v, mod]);
  await page.waitForTimeout(3000);
  await page.locator("#veyr").screenshot({ path: `${out}-${v}.png` });
  console.log("shot", v);
}
await browser.close();
