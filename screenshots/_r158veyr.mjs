// Run 158: Veyr portrait sheet (front, 3/4, face close-up, power-ball pose). node screenshots/_r158veyr.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 700, height: 800 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
for (const v of (process.argv[2] ?? "front,threeq,face,cast").split(",")) {
  await page.evaluate(async (v) => {
    document.getElementById("veyr")?.remove();
    const el = document.createElement("div");
    el.id = "veyr";
    el.style.cssText = "position:fixed;inset:0;z-index:99999;background:#000";
    document.body.appendChild(el);
    const m = await import("/src/game/world3d/veyrModel.tsx");
    await m.mountVeyrSheet(el, v);
  }, v);
  await page.waitForTimeout(3500);
  await page.locator("#veyr").screenshot({ path: `screenshots/run158/veyr-${v}.png` });
}
await browser.close();
