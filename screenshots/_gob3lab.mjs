// Run 177 GOBLIN v3 / SNAKE v3 lab shots: node screenshots/_gob3lab.mjs <sp> <outprefix>
import { chromium } from "playwright";
const [sp, OUT] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 512, height: 512 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(process.env.LAB || "http://127.0.0.1:8131/"); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
for (const [n, yaw, camY] of [["front", 0, 0.18], ["q34", 0.75, 0.18], ["side", 1.57, 0.18], ["high", 0.75, 1.0]]) {
  await p.evaluate(([sp, yaw, camY]) => window.shot({ sp, yaw, camY }), [sp, yaw, camY]);
  await p.locator("canvas").screenshot({ path: `${OUT}-${n}.png` });
}
console.log("done", errs.join("|"));
await b.close();
