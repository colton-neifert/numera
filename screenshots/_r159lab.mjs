// Run 159: charlab shots. OUT=dir node _r159lab.mjs "name|query" ...
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run159/tmp"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 700, height: 700 } });
p.setDefaultTimeout(120000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
for (const arg of process.argv.slice(2)) {
  const [name, q] = arg.split("|");
  await p.goto(`${process.env.URL || "http://127.0.0.1:8080/"}charlab?${q}`, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("canvas");
  await p.waitForTimeout(+(process.env.WAIT || 7000));
  await p.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
}
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
