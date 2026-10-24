import { boot } from "../run55/_lib.mjs";
const TAG = process.argv[2] || "fs";
const { browser, page, L } = await boot("low", { width: 800, height: 600 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(12000);
await page.mouse.click(400, 300).catch(() => {});
await page.screenshot({ path: `screenshots/run147/cam-${TAG}-stand.png` });
await page.keyboard.down("ArrowLeft"); await page.waitForTimeout(500); await page.screenshot({ path: `screenshots/run147/cam-${TAG}-walk.png` }); await page.keyboard.up("ArrowLeft");
await browser.close();
