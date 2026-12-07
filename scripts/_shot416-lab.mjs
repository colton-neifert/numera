// Run 416: CharLab pose sheet for the field-folk activities.
import { chromium } from "playwright";
const out = process.argv[2] || "/workspace/numera-shots-416/lab";
const cams = (process.argv[3] || "front").split(",");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 700 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
for (const cam of cams) {
  const p = cam === "front" ? "0,1.6,-11" : cam === "side" ? "-11,1.4,-2" : "6,3,-8";
  await page.goto(`http://127.0.0.1:8080/charlab?who=folk&cam=custom&p=${p}&t=0,0.7,0&fov=40&acts=${process.env.ACTS || "sitGround,squat,tend,dig,sweep,carry,cower,down"}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(25000);
  await page.screenshot({ path: `${out}/poses-${cam}.png` });
  console.log("shot", cam);
}
await browser.close();
