import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 520, height: 520 } });
const tag = process.argv[2] || "a";
for (const foe of (process.env.FOES || "grayfang").split(",")) for (const pose of (process.env.POSES || "walk,chase,gallop,swipe,idle").split(",")) {
  await page.goto(`http://127.0.0.1:8080/charlab?who=foe&foe=${foe}&pose=${pose}&cam=${process.env.CAM || "side"}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `screenshots/run152/wolf-${tag}-${foe}-${pose}.jpg`, quality: 80 });
}
await browser.close();
