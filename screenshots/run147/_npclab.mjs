import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
for (const who of ["man", "girl", "kid"]) {
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  await p.goto(`http://127.0.0.1:8080/charlab?who=${who}&cam=custom&p=2.6,0.25,-0.4&t=0,0.25,0&fov=30`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.querySelector("canvas"), null, { timeout: 120000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `screenshots/run147/npcfeet-${process.argv[2]}-${who}.jpg`, quality: 85 });
  await p.close();
}
await b.close();
