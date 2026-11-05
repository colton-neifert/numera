import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
import { createRequire } from "module";
const OUT = "screenshots/run177/hero-fid";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 220)));
const shots = [
  { name: "full-ref", q: "who=hero&hold=sword&ref=1&cam=custom&p=0.55,1.05,-3.4&t=0,0.95,0&fov=32" },
  { name: "full-body", q: "who=hero&hold=sword&cam=custom&p=0,1.05,-3.2&t=0,0.95,0&fov=30" },
  { name: "face-close", q: "who=hero&hold=none&cam=custom&p=0,1.55,-1.15&t=0,1.48,0&fov=28" },
  { name: "face-ref", q: "who=hero&hold=none&ref=1&refX=-0.85&refScale=1.1&cam=custom&p=0.2,1.5,-1.35&t=0,1.45,0&fov=30" },
  { name: "three-q", q: "who=hero&hold=sword&cam=custom&p=-1.6,1.2,-2.4&t=0,0.95,0&fov=30" },
];
for (const s of shots) {
  await page.goto(`http://127.0.0.1:8080/charlab?${s.q}&t=${Date.now()}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  console.log("shot", s.name);
}
await browser.close();
console.log("done");
