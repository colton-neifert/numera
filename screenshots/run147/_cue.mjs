import { boot } from "../run55/_lib.mjs";
const { browser, page, L } = await boot("low", { width: 800, height: 600 }, false);
await page.waitForTimeout(10000);
await L(() => { window.__gameTest.live().storyCue = "echo-open"; });
for (let i = 0; i < 4; i++) { await page.waitForTimeout(5000); await page.screenshot({ path: `screenshots/run147/cue-${i}.jpg`, quality: 80 }); await page.keyboard.press("Enter"); }
await browser.close();
