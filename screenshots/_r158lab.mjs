// Run 158: CharLab stills. node screenshots/_r158lab.mjs out.png "query" [port]
import { chromium } from "playwright";
const [out, qs, port = "8080"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
page.setDefaultTimeout(120000);
await page.goto(`http://127.0.0.1:${port}/charlab?${qs}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(9000);
await page.screenshot({ path: out });
await browser.close();
