import { chromium } from "playwright";
const TAG = process.argv[2] || "b";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 300, height: 450 } });
await p.goto(`http://127.0.0.1:8080/charlab?who=hero&cam=custom&p=0,1.2,-5.2&t=0,1.12,0&fov=30&hold=none`, { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => document.querySelector("canvas"), null, { timeout: 120000 });
await p.waitForTimeout(9000);
for (const [n, P] of [["front", [0, 1.2, -5.2]], ["side", [5.2, 1.2, 0]], ["back", [0, 1.2, 5.2]]]) {
  await p.evaluate((pp) => { const u = new URL(location.href); u.searchParams.set("p", pp.join(",")); history.replaceState(null, "", u); }, P);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `screenshots/run147/body-${TAG}-${n}.jpg`, quality: 88 });
}
await b.close();
