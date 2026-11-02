// Run 175: every prologue beat on the intro screen. OUT env dir, TAG env prefix, VP env "w,h".
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/intro"; fs.mkdirSync(OUT, { recursive: true });
const [w, h] = (process.env.VP || "1024,768").split(",").map(Number);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: w, height: h } });
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(6000);
await p.evaluate(() => window.__titlePhase?.("story"));
const t0 = Date.now();
for (let i = 0; i < 6; i++) {
  const at = 3500 + i * 11800;
  while (Date.now() - t0 < at) await p.waitForTimeout(200);
  await p.screenshot({ path: `${OUT}/${process.env.TAG || "x"}-beat${i}.png` });
  console.log("beat", i, (await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 80))));
}
await b.close();
