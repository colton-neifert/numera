import { chromium } from "playwright";
import { mkdirSync } from "fs";
const OUT = "screenshots/run177/hero-fid";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 1100 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 220)));
// Taller viewport + pulled-back cams so head+boots fit (hero ~1.9m @1.1 scale).
const shots = [
  { name: "full-ref", q: "who=hero&hold=sword&ref=1&cam=custom&p=0.85,1.05,-4.2&t=0,0.95,0&fov=32" },
  { name: "full-body", q: "who=hero&hold=sword&cam=custom&p=0,1.05,-4.0&t=0,0.95,0&fov=30" },
  { name: "face-close", q: "who=hero&hold=none&cam=custom&p=0,1.58,-1.55&t=0,1.55,0&fov=30" },
  { name: "face-ref", q: "who=hero&hold=none&ref=1&refX=-0.95&refScale=1.2&cam=custom&p=0.35,1.55,-1.7&t=0,1.5,0&fov=30" },
  { name: "three-q", q: "who=hero&hold=sword&cam=custom&p=-2.1,1.15,-3.0&t=0,0.95,0&fov=30" },
  { name: "side-sword", q: "who=hero&hold=sword&cam=custom&p=-3.2,1.05,0.15&t=0,0.95,0&fov=30" },
  { name: "boots", q: "who=hero&hold=none&cam=custom&p=0.55,0.4,-1.85&t=0,0.3,0&fov=30" },
  { name: "arms-close", q: "who=hero&hold=sword&cam=custom&p=0.35,1.15,-2.0&t=0,1.05,0&fov=30" },
];
for (const s of shots) {
  await page.goto(`http://127.0.0.1:8080/charlab?${s.q}&t=${Date.now()}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  console.log("shot", s.name);
}
await browser.close();
console.log("done");
