import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
// prefer sharp if present, else we'll composite in python after
const OUT = "screenshots/run177/hero-fid";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 220)));
const shots = [
  { name: "body-full", q: "who=hero&hold=sword&cam=custom&p=0,1.15,-4.8&t=0,1.0,0&fov=30" },
  { name: "body-face", q: "who=hero&hold=sword&cam=custom&p=0.08,1.7,-1.55&t=0,1.6,0&fov=26" },
  { name: "body-three", q: "who=hero&hold=sword&cam=custom&p=-2.5,1.25,-3.6&t=0,1.0,0&fov=30" },
  { name: "body-side", q: "who=hero&hold=sword&cam=custom&p=-4.6,1.15,0.1&t=0,1.0,0&fov=30" },
  { name: "body-ref", q: "who=hero&hold=sword&ref=1&refX=-1.55&refScale=1.7&cam=custom&p=0.65,1.15,-4.8&t=0,1.0,0&fov=30" },
  { name: "body-ingame-try", q: "who=hero&hold=sword&cam=custom&p=-1.7,1.3,-3.1&t=0,1.05,0&fov=32" },
];
for (const s of shots) {
  const url = `http://127.0.0.1:8080/charlab?${s.q}&t=${Date.now()}`;
  console.log("goto", s.name);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(4200);
  // probe sole if available
  const sole = await page.evaluate(() => window.__sole ?? null);
  if (sole) console.log("sole", s.name, sole);
  await page.screenshot({ path: `${OUT}/${s.name}.jpg`, type: "jpeg", quality: 92 });
  console.log("shot", s.name);
}
await browser.close();
writeFileSync(`${OUT}/HEAD_K.txt`, "0.65\n");
console.log("done");
