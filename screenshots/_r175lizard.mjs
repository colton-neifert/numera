import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: 1.5 });
const P = process.env.P || "2.7,1.5,-3.5";
await p.goto(`http://127.0.0.1:8080/charlab?who=foe&foe=greenfangsword&pose=idle&cam=custom&p=${P}&t=${process.env.T || "0,1.2,0"}&fov=34`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(16000);
await p.screenshot({ path: process.env.OUT || "/tmp/r175/liz.png" });
await b.close();
