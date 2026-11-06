import { chromium } from "playwright";
import { mkdirSync } from "fs";
const OUT = "screenshots/run177/hero-fid";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 220)));
const shots = [
  { name: "body-full", q: "who=hero&hold=sword&cam=custom&p=0,1.2,-5.2&t=0,1.05,0&fov=30" },
  { name: "body-face", q: "who=hero&hold=none&cam=custom&p=0.08,1.92,-1.6&t=0,1.82,0&fov=26" },
  { name: "body-three", q: "who=hero&hold=sword&cam=custom&p=-2.6,1.3,-3.8&t=0,1.05,0&fov=30" },
  { name: "body-ref", q: "who=hero&hold=sword&ref=1&refX=-1.55&refScale=1.75&cam=custom&p=0.7,1.2,-5.2&t=0,1.05,0&fov=30" },
];
for (const s of shots) {
  await page.goto(`http://127.0.0.1:8080/charlab?${s.q}&t=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(3800);
  await page.screenshot({ path: `${OUT}/${s.name}.jpg`, type: "jpeg", quality: 90 });
  console.log("shot", s.name);
}
await browser.close();
console.log("done");
